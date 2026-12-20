/**
 * Download helpers for the player.
 *
 * - Plain media files are saved through the same-origin /api/video proxy with
 *   `download=1`, which makes the server answer with Content-Disposition: attachment.
 * - HLS (.m3u8) VOD streams are downloaded in the browser: the playlist is fetched
 *   through /api/hls (which rewrites every segment/key URL), the segments are fetched
 *   in parallel, AES-128 segments are decrypted with WebCrypto, and the result is
 *   written to disk in order. Live streams (no #EXT-X-ENDLIST) cannot be downloaded.
 */

import {
  ALL_FORMATS,
  AudioSampleSink,
  BlobSource,
  canEncodeAudio,
  canEncodeVideo,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  StreamTarget,
  UrlSource,
  VideoSampleSink
} from 'mediabunny';
import type { StreamTargetChunk } from 'mediabunny';

export interface DownloadProgress {
  done: number;
  total: number;
  /** Human-readable stage text while the converter is preparing or encoding. */
  message?: string;
}

export class DownloadCancelled extends Error {
  constructor() {
    super('Download cancelled');
    this.name = 'DownloadCancelled';
  }
}

/** Thrown when an MKV cannot be converted in this browser, before anything was written. */
export class ConversionUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConversionUnavailable';
  }
}

/** True when downloads can stream straight to disk (Chrome/Edge) instead of buffering in memory. */
export const supportsFilePicker = () => typeof (window as any).showSaveFilePicker === 'function';

const SEGMENT_CONCURRENCY = 6;
const SEGMENT_RETRIES = 4;
/** Without the File System Access API the whole file is held in memory; refuse past this. */
const MAX_IN_MEMORY_BYTES = 1.5 * 1024 * 1024 * 1024;

const toBase64Url = (value: string) =>
  btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');

const hlsProxyUrl = (url: string) => `/api/hls?u=${toBase64Url(url)}`;

/** Make a string safe to use as a file name. */
export function sanitizeFilename(name: string, fallback = 'download'): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 120)
    .trim();
  return cleaned || fallback;
}

const CONTENT_TYPE_EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/x-matroska': 'mkv',
  'application/x-matroska': 'mkv',
  'video/quicktime': 'mov',
  'video/x-msvideo': 'avi',
  'video/mp2t': 'ts',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/flac': 'flac',
  'audio/wav': 'wav'
};

/** Pick a file extension from the URL, falling back to the content type, then mp4. */
export function guessExtension(url: string, contentType?: string): string {
  try {
    const match = new URL(url, window.location.origin).pathname.match(/\.([a-z0-9]{2,4})$/i);
    if (match && !/^m3u8?$/i.test(match[1])) return match[1].toLowerCase();
  } catch {
    /* ignore */
  }
  const ct = (contentType || '').split(';')[0].trim().toLowerCase();
  return CONTENT_TYPE_EXT[ct] || 'mp4';
}

/** Same-origin URL that makes the browser save a plain media file. */
export function fileDownloadUrl(url: string, filename: string): string {
  return `/api/video?url=${encodeURIComponent(url)}&download=1&filename=${encodeURIComponent(filename)}`;
}

/** Start a browser download for a URL that answers with Content-Disposition: attachment. */
export function triggerBrowserDownload(href: string, filename: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* ------------------------------------------------------------------ */
/* HLS                                                                  */
/* ------------------------------------------------------------------ */

interface Segment {
  uri: string;
  sequence: number;
  key: KeyInfo | null;
}

interface KeyInfo {
  uri: string;
  iv: Uint8Array | null; // null = derive from the segment's media sequence number
}

interface MediaPlaylist {
  segments: Segment[];
  initUri: string | null;
}

const parseAttributes = (line: string): Record<string, string> => {
  const attrs: Record<string, string> = {};
  const body = line.slice(line.indexOf(':') + 1);
  const re = /([A-Z0-9-]+)=("([^"]*)"|[^,]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    attrs[m[1]] = m[3] !== undefined ? m[3] : m[2];
  }
  return attrs;
};

const absolute = (value: string, base: string) => new URL(value, base).toString();

const hexToBytes = (hex: string): Uint8Array => {
  const clean = hex.replace(/^0x/i, '').padStart(32, '0');
  const out = new Uint8Array(16);
  for (let i = 0; i < 16; i += 1) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
};

const sequenceToIv = (sequence: number): Uint8Array => {
  const iv = new Uint8Array(16);
  new DataView(iv.buffer).setUint32(12, sequence >>> 0, false);
  return iv;
};

async function fetchText(url: string, signal: AbortSignal): Promise<string> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Could not load playlist (${res.status}).`);
  return res.text();
}

/** Parse a media playlist. Throws for live or unsupported streams. */
function parseMediaPlaylist(text: string, baseUrl: string): MediaPlaylist {
  if (!/#EXT-X-ENDLIST/.test(text)) {
    throw new Error("Live streams can't be downloaded.");
  }

  const lines = text.split(/\r?\n/);
  let mediaSequence = 0;
  let key: KeyInfo | null = null;
  let initUri: string | null = null;
  const segments: Segment[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      mediaSequence = parseInt(line.split(':')[1], 10) || 0;
    } else if (line.startsWith('#EXT-X-KEY:')) {
      const attrs = parseAttributes(line);
      const method = (attrs.METHOD || 'NONE').toUpperCase();
      if (method === 'NONE') {
        key = null;
      } else if (method === 'AES-128') {
        if (!attrs.URI) throw new Error('Encrypted stream is missing its key URL.');
        key = {
          uri: absolute(attrs.URI, baseUrl),
          iv: attrs.IV ? hexToBytes(attrs.IV) : null
        };
      } else {
        throw new Error('This stream uses DRM or an encryption type that cannot be downloaded.');
      }
    } else if (line.startsWith('#EXT-X-MAP:')) {
      const attrs = parseAttributes(line);
      if (attrs.BYTERANGE) throw new Error('This stream layout is not supported for download.');
      if (attrs.URI) initUri = absolute(attrs.URI, baseUrl);
    } else if (line.startsWith('#EXT-X-BYTERANGE:')) {
      throw new Error('This stream layout is not supported for download.');
    } else if (!line.startsWith('#')) {
      segments.push({
        uri: absolute(line, baseUrl),
        sequence: mediaSequence + segments.length,
        key
      });
    }
  }

  if (segments.length === 0) throw new Error('The playlist has no media segments.');
  return { segments, initUri };
}

/** Load a playlist, following a master playlist to its highest-bandwidth variant. */
async function loadMediaPlaylist(
  url: string,
  signal: AbortSignal
): Promise<MediaPlaylist & { separateAudio: boolean }> {
  let currentUrl = hlsProxyUrl(url);
  let text = await fetchText(currentUrl, signal);
  let separateAudio = false;

  if (/#EXT-X-STREAM-INF/.test(text)) {
    const lines = text.split(/\r?\n/).map(l => l.trim());
    let best: { bandwidth: number; uri: string; audio?: string } | null = null;
    for (let i = 0; i < lines.length; i += 1) {
      if (!lines[i].startsWith('#EXT-X-STREAM-INF:')) continue;
      const attrs = parseAttributes(lines[i]);
      const bandwidth = parseInt(attrs.BANDWIDTH || '0', 10) || 0;
      const uri = lines.slice(i + 1).find(l => l && !l.startsWith('#'));
      if (uri && (!best || bandwidth > best.bandwidth)) best = { bandwidth, uri, audio: attrs.AUDIO };
    }
    if (!best) throw new Error('No playable variant found in the playlist.');
    if (best.audio) {
      separateAudio = lines.some(l => {
        if (!l.startsWith('#EXT-X-MEDIA:')) return false;
        const a = parseAttributes(l);
        return a.TYPE === 'AUDIO' && a['GROUP-ID'] === best!.audio && !!a.URI;
      });
    }
    currentUrl = absolute(best.uri, window.location.origin + '/');
    text = await fetchText(currentUrl, signal);
  }

  return { ...parseMediaPlaylist(text, window.location.origin + '/'), separateAudio };
}

/** Proxied responses must stay under the ~6 MB serverless payload limit, so big bodies come in pieces. */
const PROXY_CHUNK = 3 * 1024 * 1024;

const parseContentRange = (value: string | null): { start: number; end: number; total: number | null } | null => {
  const m = /^bytes (\d+)-(\d+)\/(\d+|\*)$/i.exec((value || '').trim());
  if (!m) return null;
  return { start: Number(m[1]), end: Number(m[2]), total: m[3] === '*' ? null : Number(m[3]) };
};

async function fetchRangedBytes(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const first = await fetch(url, { signal, headers: { Range: `bytes=0-${PROXY_CHUNK - 1}` } });
  if (first.status === 200) return new Uint8Array(await first.arrayBuffer()); // range ignored: whole body
  if (first.status !== 206) throw new Error(`Request failed (${first.status}).`);

  const firstData = new Uint8Array(await first.arrayBuffer());
  const range = parseContentRange(first.headers.get('content-range'));
  if (!range || range.total === null || range.total <= firstData.byteLength) return firstData;

  const parts: Uint8Array[] = [firstData];
  let offset = firstData.byteLength;
  while (offset < range.total) {
    const end = Math.min(offset + PROXY_CHUNK, range.total) - 1;
    const res = await fetch(url, { signal, headers: { Range: `bytes=${offset}-${end}` } });
    if (res.status !== 206) throw new Error(`Request failed (${res.status}).`);
    const data = new Uint8Array(await res.arrayBuffer());
    if (!data.byteLength) throw new Error('Empty response from the stream source.');
    parts.push(data);
    offset += data.byteLength;
  }
  const out = new Uint8Array(offset);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
}

async function fetchBytes(url: string, signal: AbortSignal): Promise<Uint8Array> {
  let lastError: unknown;
  for (let attempt = 0; attempt < SEGMENT_RETRIES; attempt += 1) {
    if (signal.aborted) throw new DownloadCancelled();
    try {
      // Even attempts use ranges (safe for large segments); odd attempts try a plain request
      // in case an upstream mishandles Range.
      if (attempt % 2 === 0) return await fetchRangedBytes(url, signal);
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`Request failed (${res.status}).`);
      return new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (signal.aborted) throw new DownloadCancelled();
      lastError = err;
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Segment download failed.');
}

interface Sink {
  write(chunk: Uint8Array): Promise<void>;
  close(): Promise<void>;
  abort(): Promise<void>;
}

/** Streams to disk when the File System Access API exists, otherwise buffers in memory. */
async function openSink(filename: string, mime: string): Promise<Sink> {
  const picker = (window as any).showSaveFilePicker as
    | ((options: unknown) => Promise<any>)
    | undefined;
  // The save dialog needs a recent click. If fetching the playlist took too long the
  // activation has expired, so fall back to buffering and a normal browser download.
  const activation = (navigator as any).userActivation as { isActive: boolean } | undefined;
  const canPrompt = !!picker && (!activation || activation.isActive);

  if (picker && canPrompt) {
    const ext = filename.includes('.') ? '.' + filename.split('.').pop() : '';
    let handle: any;
    try {
      try {
        handle = await picker({
          suggestedName: filename,
          types: ext ? [{ description: 'Video', accept: { [mime]: [ext] } }] : undefined
        });
      } catch (err) {
        // An unusual MIME type or extension makes the picker throw a TypeError; retry without filters.
        if ((err as { name?: string })?.name !== 'TypeError') throw err;
        handle = await picker({ suggestedName: filename });
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') throw new DownloadCancelled();
      throw err;
    }
    const writable = await handle.createWritable();
    return {
      write: chunk => writable.write(chunk),
      close: () => writable.close(),
      abort: () => writable.abort().catch(() => undefined)
    };
  }

  const parts: BlobPart[] = [];
  let size = 0;
  return {
    async write(chunk) {
      size += chunk.byteLength;
      if (size > MAX_IN_MEMORY_BYTES) {
        throw new Error('This file is too large to save in this browser. Try Chrome or Edge on a computer.');
      }
      parts.push(chunk as BlobPart);
    },
    async close() {
      const blob = new Blob(parts, { type: mime });
      const href = URL.createObjectURL(blob);
      triggerBrowserDownload(href, filename);
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
    },
    async abort() {
      parts.length = 0;
    }
  };
}

/**
 * Download an HLS VOD stream into a single .ts (or .mp4 for fMP4 streams) file.
 * Must be called directly from a user gesture so the save dialog is allowed to open.
 */
export async function downloadHls(
  url: string,
  baseName: string,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal
): Promise<string | null> {
  // The playlist is parsed first so the file extension (.ts vs .mp4) is known before
  // the save dialog opens.
  const playlist = await loadMediaPlaylist(url, signal);
  const isFmp4 = !!playlist.initUri;
  const filename = `${sanitizeFilename(baseName)}.${isFmp4 ? 'mp4' : 'ts'}`;
  const mime = isFmp4 ? 'video/mp4' : 'video/mp2t';

  const sink = await openSink(filename, mime);
  const total = playlist.segments.length;
  let done = 0;
  onProgress({ done, total });

  const keyCache = new Map<string, Promise<CryptoKey>>();
  const getKey = (uri: string) => {
    let cached = keyCache.get(uri);
    if (!cached) {
      cached = fetchBytes(uri, signal).then(raw =>
        crypto.subtle.importKey('raw', raw as BufferSource, { name: 'AES-CBC' }, false, ['decrypt'])
      );
      keyCache.set(uri, cached);
    }
    return cached;
  };

  const loadSegment = async (segment: Segment): Promise<Uint8Array> => {
    const data = await fetchBytes(segment.uri, signal);
    if (!segment.key) return data;
    const key = await getKey(segment.key.uri);
    const iv = segment.key.iv ?? sequenceToIv(segment.sequence);
    const plain = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: iv as BufferSource }, key, data as BufferSource);
    return new Uint8Array(plain);
  };

  try {
    if (playlist.initUri) {
      await sink.write(await fetchBytes(playlist.initUri, signal));
    }

    // Fetch up to SEGMENT_CONCURRENCY segments ahead, but always write in order.
    const inFlight = new Map<number, Promise<Uint8Array>>();
    let nextToStart = 0;
    const startMore = (nextToWrite: number) => {
      while (nextToStart < total && nextToStart < nextToWrite + SEGMENT_CONCURRENCY) {
        const index = nextToStart;
        const promise = loadSegment(playlist.segments[index]);
        promise.catch(() => undefined); // surfaced when awaited in order below
        inFlight.set(index, promise);
        nextToStart += 1;
      }
    };

    for (let index = 0; index < total; index += 1) {
      startMore(index);
      const chunk = await inFlight.get(index)!;
      inFlight.delete(index);
      await sink.write(chunk);
      done += 1;
      onProgress({ done, total });
    }

    await sink.close();
    return playlist.separateAudio
      ? 'Saved, but this stream keeps its audio in a separate track that could not be included.'
      : null;
  } catch (err) {
    await sink.abort();
    if (signal.aborted) throw new DownloadCancelled();
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* Plain files (mp4, mkv, ...)                                          */
/* ------------------------------------------------------------------ */

const DIRECT_CHUNK = 8 * 1024 * 1024;
const FILE_CONCURRENCY = 3;

// Netlify's buffered function responses are limited to 6 MB. The API adapter
// Base64-encodes binary responses, so keep every upstream video range well
// below that limit and reassemble larger Mediabunny reads in the browser.
const CONVERSION_PROXY_RANGE_SIZE = 2 * 1024 * 1024;
const CONVERSION_PROXY_RANGE_CONCURRENCY = 2;

async function fetchProxyRangeChunks(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const rangeHeader = request.headers.get('range');
  const match = /^bytes=(\\d+)-(\\d+)$/i.exec(rangeHeader || '');

  if (!match) return fetch(request);

  const start = Number(match[1]);
  const end = Number(match[2]);
  const requestedLength = end - start + 1;

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 0 ||
    end < start ||
    requestedLength <= CONVERSION_PROXY_RANGE_SIZE
  ) {
    return fetch(request);
  }

  const chunks: Array<{ start: number; end: number; data: Uint8Array; headers: Headers; total: number | null }> = [];

  for (
    let batchStart = start;
    batchStart <= end;
    batchStart += CONVERSION_PROXY_RANGE_SIZE * CONVERSION_PROXY_RANGE_CONCURRENCY
  ) {
    const batch = Array.from({ length: CONVERSION_PROXY_RANGE_CONCURRENCY }, (_, index) => {
      const chunkStart = batchStart + index * CONVERSION_PROXY_RANGE_SIZE;
      if (chunkStart > end) return null;
      return {
        start: chunkStart,
        end: Math.min(end, chunkStart + CONVERSION_PROXY_RANGE_SIZE - 1)
      };
    }).filter((value): value is { start: number; end: number } => value !== null);

    const responses = await Promise.all(batch.map(async range => {
      const headers = new Headers(request.headers);
      headers.set('range', `bytes=${range.start}-${range.end}`);
      const chunkRequest = new Request(request, { headers });
      const response = await fetch(chunkRequest);

      if (response.status !== 206) {
        await response.body?.cancel().catch(() => undefined);
        throw new Error(`Video proxy range request failed (${response.status}).`);
      }

      const contentRange = parseContentRange(response.headers.get('content-range'));
      if (
        !contentRange ||
        contentRange.start !== range.start ||
        contentRange.end !== range.end
      ) {
        await response.body?.cancel().catch(() => undefined);
        throw new Error('The video source returned an invalid byte range.');
      }

      const data = new Uint8Array(await response.arrayBuffer());
      if (data.byteLength !== range.end - range.start + 1) {
        throw new Error('The video source returned an incomplete byte range.');
      }

      return {
        ...range,
        data,
        headers: response.headers,
        total: contentRange.total
      };
    }));

    chunks.push(...responses);
  }

  let total: number | null = null;
  for (const chunk of chunks) {
    if (chunk.total !== null) {
      if (total !== null && total !== chunk.total) {
        throw new Error('The video source changed size while it was being read.');
      }
      total = chunk.total;
    }
  }

  const combined = new Uint8Array(requestedLength);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk.data, offset);
    offset += chunk.data.byteLength;
  }

  const responseHeaders = new Headers(chunks[0]?.headers);
  responseHeaders.set('content-range', `bytes ${start}-${end}/${total ?? '*'}`);
  responseHeaders.set('content-length', String(combined.byteLength));

  return new Response(combined, {
    status: 206,
    statusText: 'Partial Content',
    headers: responseHeaders
  });
}

interface FileSource {
  chunk: number;
  urlFor: () => string;
}

/** Returns the first chunk plus the file's total size, or null if this route can't do ranged reads. */
async function probeSource(
  source: FileSource,
  signal: AbortSignal
): Promise<{ first: Uint8Array; total: number; contentType: string } | null> {
  try {
    const res = await fetch(source.urlFor(), {
      signal,
      headers: { Range: `bytes=0-${source.chunk - 1}` }
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.status === 206) {
      const range = parseContentRange(res.headers.get('content-range'));
      if (!range || range.total === null) return null;
      return { first: new Uint8Array(await res.arrayBuffer()), total: range.total, contentType };
    }
    if (res.status === 200) {
      // Server ignored Range. Only usable if the whole file is tiny.
      const length = Number(res.headers.get('content-length') || 0);
      if (length > 0 && length <= source.chunk) {
        const first = new Uint8Array(await res.arrayBuffer());
        return { first, total: first.byteLength, contentType };
      }
      await res.body?.cancel();
    }
    return null;
  } catch (err) {
    if (signal.aborted) throw new DownloadCancelled();
    return null;
  }
}

async function fetchChunk(source: FileSource, start: number, end: number, signal: AbortSignal): Promise<Uint8Array> {
  let lastError: unknown;
  for (let attempt = 0; attempt < SEGMENT_RETRIES; attempt += 1) {
    if (signal.aborted) throw new DownloadCancelled();
    try {
      const res = await fetch(source.urlFor(), { signal, headers: { Range: `bytes=${start}-${end}` } });
      if (res.status !== 206) throw new Error(`Request failed (${res.status}).`);
      const data = new Uint8Array(await res.arrayBuffer());
      if (data.byteLength !== end - start + 1) throw new Error('Incomplete chunk received.');
      return data;
    } catch (err) {
      if (signal.aborted) throw new DownloadCancelled();
      lastError = err;
      await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Download failed.');
}

/**
 * Download a plain media file in ranged pieces. Tries the file host directly (fast, no server
 * cost) and falls back to the same-origin /api/video proxy. Each proxied piece is small enough
 * for serverless response limits. Resolves to false when neither route supports ranged reads,
 * so the caller can fall back to a plain browser download.
 */
export async function downloadFile(
  src: string,
  baseName: string,
  contentTypeHint: string | undefined,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal
): Promise<boolean> {
  const sources: FileSource[] = [];
  if (/^https:\/\//i.test(src)) sources.push({ chunk: DIRECT_CHUNK, urlFor: () => src });
  sources.push({ chunk: PROXY_CHUNK, urlFor: () => `/api/video?url=${encodeURIComponent(src)}` });

  let chosen: FileSource | null = null;
  let probe: Awaited<ReturnType<typeof probeSource>> = null;
  for (const candidate of sources) {
    probe = await probeSource(candidate, signal);
    if (probe) {
      chosen = candidate;
      break;
    }
  }
  if (!chosen || !probe) return false;

  const { first, total, contentType } = probe;
  const filename = `${sanitizeFilename(baseName)}.${guessExtension(src, contentType || contentTypeHint)}`;
  const mime = (contentType || contentTypeHint || 'video/mp4').split(';')[0].trim() || 'video/mp4';
  const sink = await openSink(filename, mime);

  try {
    let written = first.byteLength;
    await sink.write(first);
    onProgress({ done: written, total });

    const chunkSize = chosen.chunk;
    const starts: number[] = [];
    for (let at = written; at < total; at += chunkSize) starts.push(at);

    const inFlight = new Map<number, Promise<Uint8Array>>();
    let nextToStart = 0;
    for (let i = 0; i < starts.length; i += 1) {
      while (nextToStart < starts.length && nextToStart < i + FILE_CONCURRENCY) {
        const idx = nextToStart;
        const start = starts[idx];
        const end = Math.min(start + chunkSize, total) - 1;
        const promise = fetchChunk(chosen, start, end, signal);
        promise.catch(() => undefined);
        inFlight.set(idx, promise);
        nextToStart += 1;
      }
      const data = await inFlight.get(i)!;
      inFlight.delete(i);
      await sink.write(data);
      written += data.byteLength;
      onProgress({ done: written, total });
    }

    await sink.close();
    return true;
  } catch (err) {
    await sink.abort();
    if (signal.aborted) throw new DownloadCancelled();
    throw err;
  }
}

/* ------------------------------------------------------------------ */
/* MKV -> MP4 conversion while downloading                              */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* MKV -> compatible MP4 transcoding                                  */
/* ------------------------------------------------------------------ */

export interface PreparedMp4Download {
  file: File;
  filename: string;
  dispose: () => void;
}

interface StagedMp4File {
  handle: FileSystemFileHandle;
  writable: FileSystemWritableFileStream;
  target: StreamTarget;
  dispose: () => void;
}

/**
 * Create a private temporary output file. The user-visible save destination is
 * deliberately not opened here: the file is not offered for download until the
 * transcode has finished and the resulting MP4 has been reopened and validated.
 */
async function createStagedMp4File(): Promise<StagedMp4File> {
  const storage = navigator.storage as StorageManager & {
    getDirectory?: () => Promise<FileSystemDirectoryHandle>;
  };

  if (typeof storage?.getDirectory !== 'function') {
    throw new ConversionUnavailable(
      'this browser does not support private temporary files. Update Chrome or Edge and try again'
    );
  }

  const root = await storage.getDirectory();
  const randomId =
    typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const name = `streamfinder-convert-${randomId}.mp4`;

  let handle: FileSystemFileHandle | null = null;
  let writable: FileSystemWritableFileStream | null = null;

  try {
    handle = await root.getFileHandle(name, { create: true });
    writable = await handle.createWritable();

    const targetStream = new WritableStream<StreamTargetChunk>({
      write: chunk => writable!.write(chunk),
      close: () => writable!.close(),
      abort: reason => writable!.abort(reason)
    });

    let disposed = false;
    return {
      handle,
      writable,
      target: new StreamTarget(targetStream),
      dispose: () => {
        if (disposed) return;
        disposed = true;
        void root.removeEntry(name).catch(() => undefined);
      }
    };
  } catch (err) {
    if (writable) await writable.abort().catch(() => undefined);
    if (handle) await root.removeEntry(name).catch(() => undefined);
    throw err;
  }
}

async function validatePreparedMp4(file: File, sourceHadAudio: boolean): Promise<void> {
  if (file.size < 1024) {
    throw new ConversionUnavailable('the completed output was unexpectedly empty');
  }

  const verificationInput = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file)
  });

  try {
    if (!(await verificationInput.canRead())) {
      throw new ConversionUnavailable('the completed file could not be read as a media file');
    }

    const mimeType = await verificationInput.getMimeType();
    if (!mimeType.toLowerCase().startsWith('video/mp4')) {
      throw new ConversionUnavailable('the output container is not a standard MP4');
    }

    const videoTrack = await verificationInput.getPrimaryVideoTrack();
    if (!videoTrack || (await videoTrack.getCodec()) !== 'avc') {
      throw new ConversionUnavailable('the output does not contain H.264 video');
    }

    const duration = await videoTrack.getDurationFromMetadata();
    const firstTimestamp = await videoTrack.getFirstTimestamp();
    if (
      duration === null ||
      !Number.isFinite(duration) ||
      duration <= firstTimestamp
    ) {
      throw new ConversionUnavailable('the output video has an invalid or missing duration');
    }

    // Reopen the file and actually decode frames from the beginning, middle,
    // and near the end. Container/codec metadata alone cannot prove the stream
    // contains valid decodable video samples.
    const videoSink = new VideoSampleSink(videoTrack);
    const sampleTimes = Array.from(new Set([
      firstTimestamp,
      firstTimestamp + (duration - firstTimestamp) * 0.5,
      firstTimestamp + (duration - firstTimestamp) * 0.95
    ]));

    for (const timestamp of sampleTimes) {
      const sample = await videoSink.getSample(timestamp);
      if (!sample) {
        throw new ConversionUnavailable('the completed MP4 could not decode video frames throughout the file');
      }
      sample.close();
    }

    const audioTrack = await verificationInput.getPrimaryAudioTrack();
    if (sourceHadAudio) {
      if (!audioTrack || (await audioTrack.getCodec()) !== 'aac') {
        throw new ConversionUnavailable('the output does not contain the expected AAC audio track');
      }

      const audioSink = new AudioSampleSink(audioTrack);
      const audioTimestamp = await audioTrack.getFirstTimestamp();
      const audioSample = await audioSink.getSample(audioTimestamp + 0.05);
      if (!audioSample) {
        throw new ConversionUnavailable('the completed MP4 does not contain decodable AAC audio');
      }
      audioSample.close();
    }
  } finally {
    verificationInput.dispose();
  }
}

/**
 * Transcode an MKV to a conventional MP4 using browser encoders:
 *   - Video is always re-encoded to H.264/AVC.
 *   - The primary audio track is re-encoded to stereo AAC at 48 kHz.
 *   - The output is staged in OPFS and is not offered to the user until
 *     Conversion.execute() resolves and a second Input can validate the file.
 *
 * Browsers must be able to decode the source codecs and encode H.264/AAC.
 * Unsupported codecs fail safely; no incorrectly named .mp4 is created.
 */
export async function downloadMkvAsMp4(
  src: string,
  baseName: string,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal
): Promise<PreparedMp4Download> {
  let input: Input | null = null;
  let conversion: Conversion | null = null;
  let output: Output | null = null;
  let staged: StagedMp4File | null = null;
  let stopOutputProgress: (() => void) | null = null;
  let completed = false;

  const onAbort = () => {
    if (conversion) {
      void conversion.cancel().catch(() => undefined);
    } else {
      input?.dispose();
    }
  };

  signal.addEventListener('abort', onAbort, { once: true });

  try {
    if (signal.aborted) throw new DownloadCancelled();

    // Route all byte-range reads through the same-origin proxy so provider CDN
    // CORS settings do not prevent the converter from reading the MKV.
    input = new Input({
      formats: ALL_FORMATS,
      source: new UrlSource(
        `/api/video?url=${encodeURIComponent(src)}`,
        {
          maxCacheSize: 64 * 1024 * 1024,
          parallelism: 2,
          // Mediabunny can request large ranges. Split those into small proxied
          // reads so Netlify never has to buffer and Base64-encode a huge body.
          fetchFn: (request, requestInit) => fetchProxyRangeChunks(request, requestInit),
          // Avoid endless retries when an upstream video URL is dead.
          getRetryDelay: previousAttempts =>
            previousAttempts >= 3 ? null : Math.min(1 * 2 ** previousAttempts, 8)
        }
      )
    });

    onProgress({ done: 0, total: 0, message: 'Opening stream and reading media information…' });
    if (!(await input.canRead())) {
      throw new ConversionUnavailable('the source is not a supported media file');
    }

    onProgress({ done: 0, total: 0, message: 'Checking the video track…' });
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) {
      throw new ConversionUnavailable('the source does not contain a video track');
    }

    const sourceVideoCodec = await videoTrack.getCodec();
    if (!sourceVideoCodec || !(await videoTrack.canDecode())) {
      throw new ConversionUnavailable('this browser cannot decode the source video codec or profile');
    }

    const sourceAudioTrack = await input.getPrimaryAudioTrack();
    if (sourceAudioTrack && !(await sourceAudioTrack.canDecode())) {
      throw new ConversionUnavailable('this browser cannot decode the source audio codec or profile');
    }

    // Mediabunny's percentage callback calculates the duration of every output
    // track before encoding. If an MKV has no duration metadata, it may need to
    // scan the entire file first. Only enable time-based progress when duration
    // is already available from metadata.
    onProgress({ done: 0, total: 0, message: 'Reading media duration metadata…' });
    const videoDurationMetadata = await videoTrack.getDurationFromMetadata();
    const audioDurationMetadata = sourceAudioTrack
      ? await sourceAudioTrack.getDurationFromMetadata()
      : null;
    const canTrackTimeProgress =
      Number.isFinite(videoDurationMetadata) &&
      (videoDurationMetadata ?? 0) > 0 &&
      (!sourceAudioTrack ||
        (Number.isFinite(audioDurationMetadata) && (audioDurationMetadata ?? 0) > 0));

    onProgress({ done: 0, total: 0, message: 'Checking device encoders…' });
    const width = await videoTrack.getDisplayWidth();
    const height = await videoTrack.getDisplayHeight();
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      throw new ConversionUnavailable('the source video dimensions could not be detected');
    }

    const videoBitrate = Math.min(
      24_000_000,
      Math.max(3_000_000, Math.round((width * height / (1920 * 1080)) * 8_000_000))
    );

    if (!(await canEncodeVideo('avc', { width, height, bitrate: videoBitrate }))) {
      throw new ConversionUnavailable('this browser cannot encode H.264 at the source resolution');
    }

    if (
      sourceAudioTrack &&
      !(await canEncodeAudio('aac', {
        numberOfChannels: 2,
        sampleRate: 48_000,
        bitrate: 192_000
      }))
    ) {
      throw new ConversionUnavailable('this browser cannot encode AAC audio');
    }

    if (signal.aborted) throw new DownloadCancelled();

    onProgress({ done: 0, total: 0, message: 'Preparing temporary MP4 file…' });
    staged = await createStagedMp4File();
    output = new Output({
      format: new Mp4OutputFormat(),
      target: staged.target
    });

    let outputBytesWritten = 0;
    let lastBytesReported = 0;
    let conversionPercent = 0;
    stopOutputProgress = output.target.on('write', ({ end }) => {
      outputBytesWritten = Math.max(outputBytesWritten, end);
      // StreamTarget can emit hundreds of small writes. Update the UI in 2 MiB steps.
      if (outputBytesWritten - lastBytesReported < 2 * 1024 * 1024) return;
      lastBytesReported = outputBytesWritten;

      const megabytes = (outputBytesWritten / (1024 * 1024)).toFixed(1);
      onProgress({
        done: canTrackTimeProgress ? conversionPercent : outputBytesWritten,
        total: canTrackTimeProgress ? 100 : 0,
        message: `Encoding video · ${megabytes} MB generated`
      });
    });

    try {
      conversion = await Conversion.init({
        input,
        output,
        tracks: 'primary',
        video: {
          codec: 'avc',
          bitrate: videoBitrate,
          forceTranscode: true,
          hardwareAcceleration: 'no-preference'
        },
        audio: sourceAudioTrack
          ? {
              codec: 'aac',
              bitrate: 192_000,
              numberOfChannels: 2,
              sampleRate: 48_000,
              forceTranscode: true
            }
          : { discard: true }
      });
    } catch (err) {
      throw new ConversionUnavailable(
        err instanceof Error ? err.message : 'the MP4 conversion could not be prepared'
      );
    }

    if (!conversion.isValid) {
      throw new ConversionUnavailable(
        'the browser cannot convert all required video and audio tracks'
      );
    }

    if (canTrackTimeProgress) {
      conversion.onProgress = progress => {
        if (signal.aborted) return;
        // Keep this below 100 until execute() resolves and the output is validated.
        conversionPercent = Math.min(99, Math.floor(progress * 99));
        const megabytes = (outputBytesWritten / (1024 * 1024)).toFixed(1);
        onProgress({
          done: conversionPercent,
          total: 100,
          message: `Encoding video · ${megabytes} MB generated`
        });
      };
    } else {
      // Leaving onProgress unset prevents Mediabunny from doing an expensive
      // full-file duration scan before encoding MKVs without duration metadata.
      onProgress({
        done: 0,
        total: 0,
        message: 'Encoding video · waiting for the first output data…'
      });
    }

    if (signal.aborted) throw new DownloadCancelled();

    // This promise resolves only after encoding and MP4 finalization are complete.
    // A progress callback of 1 is not treated as completion.
    try {
      await conversion.execute();
    } catch (err) {
      if (signal.aborted) throw new DownloadCancelled();
      throw new ConversionUnavailable(
        err instanceof Error ? `transcoding failed: ${err.message}` : 'transcoding failed'
      );
    }

    if (signal.aborted) throw new DownloadCancelled();

    onProgress({
      done: canTrackTimeProgress ? 99 : outputBytesWritten,
      total: canTrackTimeProgress ? 100 : 0,
      message: 'Encoding finished · validating the MP4…'
    });
    const rawFile = await staged.handle.getFile();
    const filename = `${sanitizeFilename(baseName)}.mp4`;
    const verifiedFile = new File([rawFile], filename, { type: 'video/mp4' });

    try {
      await validatePreparedMp4(verifiedFile, !!sourceAudioTrack);
    } catch (err) {
      if (err instanceof ConversionUnavailable) throw err;
      throw new ConversionUnavailable(
        err instanceof Error ? `output validation failed: ${err.message}` : 'output validation failed'
      );
    }

    if (signal.aborted) throw new DownloadCancelled();

    completed = true;
    onProgress({ done: 100, total: 100 });

    const prepared: PreparedMp4Download = {
      file: verifiedFile,
      filename,
      dispose: staged.dispose
    };

    return prepared;
  } catch (err) {
    if (signal.aborted || err instanceof DownloadCancelled) {
      throw new DownloadCancelled();
    }
    if (err instanceof ConversionUnavailable) throw err;
    throw new ConversionUnavailable(
      err instanceof Error ? err.message : 'the browser could not complete this conversion'
    );
  } finally {
    signal.removeEventListener('abort', onAbort);
    stopOutputProgress?.();
    input?.dispose();

    if (!completed) {
      try {
        await conversion?.cancel();
      } catch {
        /* the conversion may already have canceled its output */
      }
      try {
        await output?.cancel();
      } catch {
        /* output may already be canceled or finalized */
      }
      if (staged) {
        await staged.writable.abort().catch(() => undefined);
        staged.dispose();
      }
    }
  }
}

/**
 * Save a previously converted MP4. The Save As picker is opened only after
 * conversion and validation have completed. This function is called directly
 * from the user's Save MP4 button, preserving browser user activation.
 */
export async function savePreparedMp4(
  prepared: PreparedMp4Download,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal
): Promise<void> {
  const picker = (window as any).showSaveFilePicker as
    | ((options: unknown) => Promise<any>)
    | undefined;

  if (!picker) {
    if (signal.aborted) throw new DownloadCancelled();

    const href = URL.createObjectURL(prepared.file);
    triggerBrowserDownload(href, prepared.filename);
    onProgress({ done: prepared.file.size, total: prepared.file.size });

    // Keep the staged file and URL alive while the browser reads the download.
    setTimeout(() => URL.revokeObjectURL(href), 60 * 60 * 1000);
    setTimeout(() => prepared.dispose(), 60 * 60 * 1000);
    return;
  }

  let handle: any;
  try {
    try {
      handle = await picker({
        suggestedName: prepared.filename,
        types: [{ description: 'MP4 video', accept: { 'video/mp4': ['.mp4'] } }]
      });
    } catch (err) {
      if ((err as { name?: string })?.name === 'TypeError') {
        handle = await picker({ suggestedName: prepared.filename });
      } else {
        throw err;
      }
    }
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') throw new DownloadCancelled();
    throw err;
  }

  const writable = await handle.createWritable();
  const reader = prepared.file.stream().getReader();
  let written = 0;

  try {
    for (;;) {
      if (signal.aborted) throw new DownloadCancelled();

      const result = await reader.read();
      if (result.done) break;

      await writable.write(result.value);
      written += result.value.byteLength;
      onProgress({ done: written, total: prepared.file.size });
    }

    if (signal.aborted) throw new DownloadCancelled();
    await writable.close();
    prepared.dispose();
  } catch (err) {
    await reader.cancel().catch(() => undefined);
    await writable.abort(err).catch(() => undefined);
    if (signal.aborted || err instanceof DownloadCancelled) throw new DownloadCancelled();
    throw err;
  } finally {
    reader.releaseLock();
  }
}
