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

import { makeRemuxer } from 'libav-wasm';

export interface DownloadProgress {
  done: number;
  total: number;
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

const REMUX_BUFFER = 2_500_000;

type Remuxer = Awaited<ReturnType<typeof makeRemuxer>>;
type RemuxHeader = Awaited<ReturnType<Remuxer['init']>>;

/** Finds a route (CDN direct, then the proxy) that answers ranged reads, and the file's byte length. */
async function findRangeSource(
  src: string,
  signal: AbortSignal
): Promise<{ urlFor: () => string; length: number } | null> {
  const routes: Array<() => string> = [];
  if (/^https:\/\//i.test(src)) routes.push(() => src);
  routes.push(() => `/api/video?url=${encodeURIComponent(src)}`);

  for (const urlFor of routes) {
    try {
      const res = await fetch(urlFor(), { signal, headers: { Range: 'bytes=0-1' } });
      await res.body?.cancel();
      if (res.status !== 206) continue;
      const range = parseContentRange(res.headers.get('content-range'));
      // Only accept a genuine response for the exact probe range. Some CDNs return
      // 206 with a missing or inconsistent Content-Range header.
      if (range && range.start === 0 && range.end === 1 && range.total && range.total > 1) {
        return { urlFor, length: range.total };
      }
    } catch {
      if (signal.aborted) throw new DownloadCancelled();
    }
  }
  return null;
}

const withTimeout = <T>(promise: Promise<T>, ms: number, message: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    })
  ]).finally(() => clearTimeout(timer));
};

/* ---- timestamp normalisation for the saved MP4 ------------------------------------------ */

interface BoxInfo {
  type: string;
  start: number;
  header: number;
  size: number;
}

function* readBoxes(view: DataView, start: number, end: number): Generator<BoxInfo> {
  let at = start;
  while (at + 8 <= end) {
    let size = view.getUint32(at, false);
    let header = 8;
    if (size === 1) {
      if (at + 16 > end) return;
      size = Number(view.getBigUint64(at + 8, false));
      header = 16;
    } else if (size === 0) {
      size = end - at;
    }
    if (size < header || at + size > end) return;
    const type = String.fromCharCode(
      view.getUint8(at + 4), view.getUint8(at + 5), view.getUint8(at + 6), view.getUint8(at + 7)
    );
    yield { type, start: at, header, size };
    at += size;
  }
}

const childBoxes = (view: DataView, parent: BoxInfo, type: string): BoxInfo[] =>
  Array.from(readBoxes(view, parent.start + parent.header, parent.start + parent.size)).filter(b => b.type === type);

/**
 * libav-wasm writes every fragment 10 s late so a streaming player never sees a negative time, and
 * relies on the player's timestampOffset to undo it. A saved file has no such player, so it would
 * start 10 s in. This subtracts the same amount from every fragment's decode time (tfdt), based on
 * the first fragment, so the saved MP4 starts at 0 with audio and video still in sync.
 */
function hasTopLevelMp4Box(data: Uint8Array, type: string): boolean {
  if (!data.byteLength) return false;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return Array.from(readBoxes(view, 0, data.byteLength)).some(box => box.type === type);
}

function makeTimestampNormalizer(init: Uint8Array): (fragment: Uint8Array) => void {
  const timescales = new Map<number, number>();
  const initView = new DataView(init.buffer, init.byteOffset, init.byteLength);
  for (const moov of readBoxes(initView, 0, init.byteLength)) {
    if (moov.type !== 'moov') continue;
    for (const trak of childBoxes(initView, moov, 'trak')) {
      const tkhd = childBoxes(initView, trak, 'tkhd')[0];
      const mdia = childBoxes(initView, trak, 'mdia')[0];
      const mdhd = mdia && childBoxes(initView, mdia, 'mdhd')[0];
      if (!tkhd || !mdhd) continue;
      const trackId = initView.getUint32(tkhd.start + tkhd.header + (initView.getUint8(tkhd.start + tkhd.header) === 1 ? 20 : 12), false);
      const timescale = initView.getUint32(mdhd.start + mdhd.header + (initView.getUint8(mdhd.start + mdhd.header) === 1 ? 20 : 12), false);
      if (timescale > 0) timescales.set(trackId, timescale);
    }
  }

  let shiftSeconds: number | null = null;

  return (fragment: Uint8Array) => {
    const view = new DataView(fragment.buffer, fragment.byteOffset, fragment.byteLength);
    for (const moof of readBoxes(view, 0, fragment.byteLength)) {
      if (moof.type !== 'moof') continue;
      const tracks: Array<{ timescale: number; tfdt: BoxInfo }> = [];
      for (const traf of childBoxes(view, moof, 'traf')) {
        const tfhd = childBoxes(view, traf, 'tfhd')[0];
        const tfdt = childBoxes(view, traf, 'tfdt')[0];
        if (!tfhd || !tfdt) continue;
        const timescale = timescales.get(view.getUint32(tfhd.start + tfhd.header + 4, false));
        if (timescale) tracks.push({ timescale, tfdt });
      }

      const read = (t: BoxInfo) => {
        const base = t.start + t.header;
        return view.getUint8(base) === 1 ? Number(view.getBigUint64(base + 4, false)) : view.getUint32(base + 4, false);
      };

      if (shiftSeconds === null && tracks.length) {
        // The earliest track in the first fragment becomes time zero.
        shiftSeconds = Math.min(...tracks.map(t => read(t.tfdt) / t.timescale));
      }
      if (!shiftSeconds) continue;

      for (const { timescale, tfdt } of tracks) {
        const base = tfdt.start + tfdt.header;
        const next = Math.max(0, read(tfdt) - Math.round(shiftSeconds * timescale));
        if (view.getUint8(base) === 1) view.setBigUint64(base + 4, BigInt(next), false);
        else view.setUint32(base + 4, Math.min(next, 0xffffffff), false);
      }
    }
  };
}

/**
 * Buffer a converted file and start the browser download only after close().
 * Unlike openSink(), this never creates a visible/incomplete download while the
 * remuxer is still working. The size cap prevents unbounded memory use.
 */
async function openDeferredDownloadSink(filename: string, mime: string): Promise<Sink> {
  // Start the save picker while the Download button's user activation is still fresh.
  // File System Access writes are staged by the browser and committed only on close(),
  // so the destination never contains a partially converted MP4.
  const picker = (window as any).showSaveFilePicker as
    | ((options: unknown) => Promise<any>)
    | undefined;
  // Attempt the picker immediately from the Download button's click path.
  // The browser is the authority on whether the gesture is still valid; checking
  // userActivation here can incorrectly skip the picker in some Chromium contexts.
  if (picker) {
    const ext = filename.includes('.') ? '.' + filename.split('.').pop() : '';
    let handle: any;
    try {
      try {
        handle = await picker({
          suggestedName: filename,
          types: ext ? [{ description: 'MP4 video', accept: { [mime]: [ext] } }] : undefined
        });
      } catch (err) {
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

  // Browsers without the File System Access API must buffer until validation passes.
  const parts: BlobPart[] = [];
  let size = 0;
  return {
    async write(chunk) {
      size += chunk.byteLength;
      if (size > MAX_IN_MEMORY_BYTES) {
        throw new Error('The converted file is too large to prepare in this browser. Try a smaller source.');
      }
      parts.push(chunk.slice().buffer);
    },
    async close() {
      const blob = new Blob(parts, { type: mime });
      const href = URL.createObjectURL(blob);
      triggerBrowserDownload(href, filename);
      setTimeout(() => URL.revokeObjectURL(href), 60_000);
      parts.length = 0;
    },
    async abort() {
      parts.length = 0;
      size = 0;
    }
  };
}

/**
 * Convert an MKV (or other container) to MP4 while downloading it, using the same in-browser
 * libav remuxer the player uses. Video is copied untouched; audio the browser cannot take in an
 * MP4 is re-encoded to AAC. The result is a fragmented MP4, which plays in VLC, mpv and browsers.
 *
 * Throws ConversionUnavailable (before writing anything) if this file can't be converted here,
 * so the caller can offer the original file instead.
 */
export async function downloadMkvAsMp4(
  src: string,
  baseName: string,
  onProgress: (progress: DownloadProgress) => void,
  signal: AbortSignal
): Promise<void> {
  // Open the save destination immediately from the Download click. The browser
  // stages File System Access writes and only commits the completed file on close().
  const filename = `${sanitizeFilename(baseName)}.mp4`;
  const sink = await openDeferredDownloadSink(filename, 'video/mp4');

  let workerUrl: string | null = null;
  let remuxer: Remuxer | null = null;
  let furthest = 0;
  let written = false;

  try {
    const source = await findRangeSource(src, signal);
    if (!source) {
      throw new ConversionUnavailable('this server does not support ranged reads');
    }
    const { urlFor, length } = source;

    const workerScript = new URL('/libav/worker.js', window.location.origin).toString();
    workerUrl = URL.createObjectURL(
      new Blob([`importScripts(${JSON.stringify(workerScript)});`], { type: 'application/javascript' })
    );

    let header: RemuxHeader;
    try {
      remuxer = await withTimeout(
        makeRemuxer({
          publicPath: new URL('/libav/', window.location.origin).toString(),
          workerUrl,
          bufferSize: REMUX_BUFFER,
          length,
          read: async (offset: number, size: number) => {
            if (offset >= length) return new Uint8Array(0).buffer;
            const end = Math.min(offset + Math.min(size, PROXY_CHUNK), length) - 1;
            let lastError: unknown;
            const proxyUrl = `/api/video?url=${encodeURIComponent(src)}`;
            const readUrls = [urlFor()];
            // A CDN may pass the initial range probe but intermittently fail later
            // ranges. Retry those reads through the same-origin proxy before failing.
            if (!readUrls.includes(proxyUrl)) readUrls.push(proxyUrl);

            for (let attempt = 0; attempt < SEGMENT_RETRIES; attempt += 1) {
              if (signal.aborted) throw new DownloadCancelled();

              for (const readUrl of readUrls) {
                try {
                  const res = await fetch(readUrl, { signal, headers: { Range: `bytes=${offset}-${end}` } });
                  if (res.status !== 206) throw new Error(`Range request failed (${res.status}).`);

                  // Do not feed a CDN's partial, shifted, or incorrectly cached response
                  // into libav. A few sources return 206 even when the requested range is
                  // not the range described by their headers.
                  const range = parseContentRange(res.headers.get('content-range'));
                  const expectedBytes = end - offset + 1;
                  if (
                    !range ||
                    range.start !== offset ||
                    range.end !== end ||
                    range.total !== length
                  ) {
                    throw new Error('The source returned an invalid byte range.');
                  }

                  const buf = await res.arrayBuffer();
                  if (buf.byteLength !== expectedBytes) {
                    throw new Error('The source returned an incomplete byte range.');
                  }
                  furthest = Math.max(furthest, offset + buf.byteLength);
                  return buf;
                } catch (err) {
                  if (signal.aborted) throw new DownloadCancelled();
                  lastError = err;
                }
              }

              await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
            }
            throw lastError instanceof Error ? lastError : new Error('Read failed.');
          }
        }),
        30000,
        'the converter did not load'
      );
      header = await withTimeout(remuxer.init(), 60000, 'the file could not be opened');
    } catch (err) {
      if (signal.aborted) throw new DownloadCancelled();
      throw new ConversionUnavailable(err instanceof Error ? err.message : 'the converter failed to start');
    }

    const headerBytes = new Uint8Array(header.data);
    // A converter can initialize successfully yet still emit a broken or empty MP4
    // header for an input it cannot remux. Never save that output with an .mp4 suffix.
    if (!hasTopLevelMp4Box(headerBytes, 'ftyp') || !hasTopLevelMp4Box(headerBytes, 'moov')) {
      throw new ConversionUnavailable('the converter did not produce a valid MP4 header');
    }

    const normalize = makeTimestampNormalizer(headerBytes);
    let sawMediaFragment = false;
    let sawMediaData = false;
    await sink.write(headerBytes);
    written = true;
    onProgress({ done: 0, total: length });

    for (;;) {
      if (signal.aborted) throw new DownloadCancelled();
      const chunk = await remuxer.read();
      if (signal.aborted || chunk.cancelled) throw new DownloadCancelled();
      if (chunk.data.byteLength) {
        const bytes = new Uint8Array(chunk.data);
        sawMediaFragment ||= hasTopLevelMp4Box(bytes, 'moof');
        sawMediaData ||= hasTopLevelMp4Box(bytes, 'mdat');
        normalize(bytes);
        await sink.write(bytes);
      }
      onProgress({ done: Math.min(furthest, length), total: length });
      if (chunk.finished) break;
    }

    // A valid fragmented MP4 needs both fragment metadata and media payload.
    // This catches premature EOF and remuxer failures that previously produced
    // a file named .mp4 even though it could not be played.
    if (!sawMediaFragment || !sawMediaData) {
      throw new Error('Conversion ended before a complete MP4 video stream was produced. Try another source.');
    }

    await sink.close();
  } catch (err) {
    await sink.abort();
    if (signal.aborted) throw new DownloadCancelled();
    // Only "nothing written yet" failures are recoverable by saving the original file instead.
    if (written && err instanceof ConversionUnavailable) throw new Error(err.message);
    throw err;
  } finally {
    try {
      await remuxer?.destroy();
    } catch {
      /* worker already gone */
    }
    if (workerUrl) URL.revokeObjectURL(workerUrl);
  }
}
