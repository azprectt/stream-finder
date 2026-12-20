import React, { useEffect, useMemo, useRef, useState } from 'react';
import HLS from 'hls.js';
import { MkvPlayer, isMkvStream } from './MkvPlayer';
import {
  ConversionUnavailable,
  DownloadCancelled,
  downloadFile,
  downloadHls,
  downloadMkvAsMp4,
  fileDownloadUrl,
  guessExtension,
  sanitizeFilename,
  savePreparedMp4,
  triggerBrowserDownload
} from './download';
import type { PreparedMp4Download } from './download';

interface VideoPlayerProps {
  url?: string;
  title?: string;
  isLive?: boolean;
  isIframe?: boolean;
  isPPV?: boolean;
}

export type PlayerMode = 'iframe' | 'video';

/** What /api/resolve reports about a URL after following its redirects. */
export interface ResolveInfo {
  finalUrl: string;
  status: number;
  contentType: string;
  isAttachment: boolean;
}

export interface Playback {
  mode: PlayerMode;
  src: string;
  /** true: give src straight to <video>/hls.js. false: use the /api/video proxy (plain files only). */
  direct: boolean;
  hls: boolean;
  contentType?: string;
}

const MEDIA_EXT = /\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|flac|mp3|m4a|aac|ogg|oga|opus|wav|ogv|mpeg|mpg|m2ts|mts|3gp|3g2|f4v|wmv|asf)(?:[?#]|$)/i;
const HLS_TYPES = new Set([
  'application/vnd.apple.mpegurl',
  'application/x-mpegurl',
  'application/mpegurl',
  'application/m3u8',
  'application/x-m3u8',
  'audio/mpegurl',
  'audio/x-mpegurl',
  'audio/vnd.apple.mpegurl',
  'video/vnd.apple.mpegurl'
]);

const isHlsContentType = (contentType?: string) =>
  HLS_TYPES.has((contentType || '').split(';')[0].trim().toLowerCase());

const isHlsPath = (value: string) => {
  try {
    return /\.(?:m3u8?|m3u)(?:$)/i.test(new URL(value, window.location.origin).pathname);
  } catch {
    return /\.(?:m3u8?|m3u)(?:[?#]|$)/i.test(value);
  }
};
const PENGU_HOST = /^https?:\/\/([^/?#]*\.)?pengu\.uk(?:[/:?#]|$)/i;

/** Hide third-party CDN hostnames inside the same-origin HLS proxy URL. */
const hlsProxyUrl = (url: string) =>
  `/api/hls?u=${btoa(url).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')}`;

export const isHlsUrl = (url: string) => isHlsPath(url);

/**
 * First guess at how to play a URL. Based only on the URL and the explicit isIframe flag.
 * Titles are never used ("HDTV", "Alive", "Delivery" etc. must not change the player).
 */
export function getPlayerMode(url?: string, isIframeFlag?: boolean): PlayerMode {
  if (!url) return 'video';
  if (MEDIA_EXT.test(url)) return 'video';
  if (isIframeFlag) return 'iframe';
  if (!/^https?:\/\//i.test(url)) return 'iframe';
  if (url.includes('pengu.uk')) return 'iframe';
  return 'video';
}

export function getIframeSrc(url?: string): string | null {
  return url && /^https?:\/\//i.test(url) ? url : null; // bare channel names are no longer supported
}

/** Pengu play links can be web pages (iframe) or redirect to a media file (must NOT be iframed). */
export function needsResolve(url: string | undefined, isIframeFlag?: boolean): boolean {
  return !!url && getPlayerMode(url, isIframeFlag) === 'iframe' && PENGU_HOST.test(url);
}

/** Turn what the server found at the end of the redirects into a player choice. */
export function classifyResolved(originalUrl: string, info: ResolveInfo): Playback {
  const iframe: Playback = { mode: 'iframe', src: originalUrl, direct: false, hls: false };
  const ct = (info.contentType || '').split(';')[0].trim().toLowerCase();

  if (info.status >= 400) return iframe; // let the embed show its own error page

  if (isHlsUrl(info.finalUrl) || isHlsContentType(ct)) {
    return { mode: 'video', src: info.finalUrl, direct: true, hls: true, contentType: ct };
  }

  // A normal web page: embed it. (An HTML attachment is still a download, so not this branch.)
  if ((ct.startsWith('text/html') || ct === 'application/xhtml+xml') && !info.isAttachment) {
    return iframe;
  }

  const isMediaType =
    ct.startsWith('video/') ||
    ct.startsWith('audio/') ||
    ct === 'application/octet-stream' ||
    ct === 'binary/octet-stream' ||
    ct === 'application/x-matroska';

  if (info.isAttachment || isMediaType || MEDIA_EXT.test(info.finalUrl)) {
    return {
      mode: 'video',
      src: info.finalUrl,
      direct: info.finalUrl.startsWith('https://'), // http:// would be blocked as mixed content
      hls: false,
      contentType: ct
    };
  }

  return iframe;
}

const MAX_NETWORK_RETRIES = 3;
const MAX_MEDIA_RECOVERIES = 2;

export function VideoPlayer({
  url,
  title,
  isLive = false,
  isIframe: isIframeFlag,
  isPPV = false
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [resolved, setResolved] = useState<{ url: string; playback: Playback } | null>(null);

  const mustResolve = needsResolve(url, isIframeFlag);

  const playback = useMemo<Playback | null>(() => {
    if (!url) return null;
    if (mustResolve) return resolved?.url === url ? resolved.playback : null; // null = still checking
    if (getPlayerMode(url, isIframeFlag) === 'iframe') {
      const iframeSrc = getIframeSrc(url);
      return iframeSrc ? { mode: 'iframe', src: iframeSrc, direct: false, hls: false } : null;
    }
    return { mode: 'video', src: url, direct: false, hls: isHlsUrl(url) };
  }, [url, isIframeFlag, mustResolve, resolved]);

  const mode = playback?.mode;
  const src = playback?.src;
  const direct = playback?.direct ?? false;
  const hlsMode = playback?.hls ?? false;
  const contentType = playback?.contentType;

  // Download: HLS VOD is stitched together in the browser; plain files are fetched in ranged pieces.
  const [dlProgress, setDlProgress] = useState<{ done: number; total: number; message?: string } | null>(null);
  const [dlMessage, setDlMessage] = useState<string | null>(null);
  const [dlVerb, setDlVerb] = useState('Downloading');
  const [preparedMp4, setPreparedMp4] = useState<PreparedMp4Download | null>(null);
  const preparedMp4Ref = useRef<PreparedMp4Download | null>(null);
  const dlAbort = useRef<AbortController | null>(null);
  const skipConvert = useRef<Set<string>>(new Set()); // MKVs that could not be converted in this browser
  const isMkv = mode === 'video' && !hlsMode && isMkvStream(src, contentType);
  const willConvert = isMkv && !!src && !skipConvert.current.has(src);
  const isEmbed = mode === 'iframe';
  const canDownload = !isLive && mode === 'video' && !!src && /^https?:\/\//i.test(src);

  // Reset download state and cancel any running download when the stream changes or the player closes
  useEffect(() => {
    setDlMessage(null);
    setDlProgress(null);
    const previousPrepared = preparedMp4Ref.current;
    preparedMp4Ref.current = null;
    setPreparedMp4(null);
    previousPrepared?.dispose();

    return () => {
      dlAbort.current?.abort();
      const pendingPrepared = preparedMp4Ref.current;
      preparedMp4Ref.current = null;
      pendingPrepared?.dispose();
    };
  }, [url]);

  const startDownload = async () => {
    if (dlProgress || dlAbort.current || preparedMp4Ref.current) return;
    setDlMessage(null);

    if (isEmbed || !src) {
      setDlMessage("This source is an embedded player, so it can't be downloaded. Pick a source with a direct video link.");
      return;
    }

    const baseName = sanitizeFilename(title || 'video');
    const controller = new AbortController();
    dlAbort.current = controller;
    setDlProgress({ done: 0, total: 0 });

    try {
      const saveOriginal = async () => {
        setDlVerb('Downloading');
        const ok = await downloadFile(src, baseName, contentType, setDlProgress, controller.signal);
        if (!ok) {
          const filename = `${baseName}.${guessExtension(src, contentType)}`;
          triggerBrowserDownload(fileDownloadUrl(src, filename), filename);
          setDlMessage('Your browser is saving this file directly. Check your downloads.');
        }
      };

      if (hlsMode) {
        setDlVerb('Downloading');
        const warning = await downloadHls(src, baseName, setDlProgress, controller.signal);
        if (warning) setDlMessage(warning);
      } else if (willConvert) {
        setDlVerb('Converting to H.264 MP4');
        try {
          const prepared = await downloadMkvAsMp4(src, baseName, setDlProgress, controller.signal);
          if (controller.signal.aborted) {
            prepared.dispose();
            throw new DownloadCancelled();
          }
          preparedMp4Ref.current = prepared;
          setPreparedMp4(prepared);
          setDlMessage('MP4 conversion finished and passed validation. Click Save MP4 to start the download.');
        } catch (err) {
          if (!(err instanceof ConversionUnavailable)) throw err;
          skipConvert.current.add(src);
          setDlMessage(`Couldn't create a compatible H.264/AAC MP4 (${err.message}). Click Download again to save the original MKV.`);
        }
      } else {
        await saveOriginal();
      }
    } catch (err) {
      if (!(err instanceof DownloadCancelled)) {
        setDlMessage(err instanceof Error ? err.message : 'Download failed.');
      }
    } finally {
      if (dlAbort.current === controller) dlAbort.current = null;
      setDlProgress(null);
    }
  };

  const saveConvertedMp4 = async () => {
    const prepared = preparedMp4Ref.current;
    if (!prepared || dlProgress || dlAbort.current) return;

    const controller = new AbortController();
    dlAbort.current = controller;
    setDlVerb('Saving MP4');
    setDlMessage(null);
    setDlProgress({ done: 0, total: prepared.file.size });

    try {
      await savePreparedMp4(prepared, setDlProgress, controller.signal);
      if (preparedMp4Ref.current === prepared) {
        preparedMp4Ref.current = null;
        setPreparedMp4(null);
      }
      setDlMessage('MP4 saved successfully.');
    } catch (err) {
      if (err instanceof DownloadCancelled) {
        setDlMessage('Save cancelled. Your converted MP4 is still ready to save.');
      } else {
        setDlMessage(err instanceof Error ? err.message : 'Could not save the converted MP4.');
      }
    } finally {
      if (dlAbort.current === controller) dlAbort.current = null;
      setDlProgress(null);
    }
  };

  // Ask the server what a Pengu URL serves before deciding between iframe and <video>
  useEffect(() => {
    if (!url || !mustResolve) return;
    const controller = new AbortController();

    fetch(`/api/resolve?url=${encodeURIComponent(url)}`, { signal: controller.signal })
      .then(r => (r.ok ? (r.json() as Promise<ResolveInfo>) : Promise.reject(new Error(`resolve ${r.status}`))))
      .then(info => setResolved({ url, playback: classifyResolved(url, info) }))
      .catch(err => {
        if (err?.name === 'AbortError') return;
        console.warn('Could not resolve stream, falling back to iframe:', err);
        setResolved({ url, playback: { mode: 'iframe', src: url, direct: false, hls: false } });
      });

    return () => controller.abort();
  }, [url, mustResolve]);

  // Clear any previous error when the stream changes
  useEffect(() => {
    setError(null);
  }, [url, isIframeFlag]);

  // <video> / HLS playback
  useEffect(() => {
    if (mode !== 'video' || !src) return;
    const video = videoRef.current;
    if (!video) return;

    let hls: HLS | null = null;
    let networkRetries = 0;
    let mediaRecoveries = 0;

    const tryPlay = () => {
      video.play().catch((err: unknown) => {
        const name = (err as { name?: string })?.name;
        // Autoplay blocked or interrupted by a new load: not a real failure, controls are visible.
        if (name === 'NotAllowedError' || name === 'AbortError') return;
        console.error('Playback failed:', err);
        setError('Playback failed. The stream may be offline or unsupported.');
      });
    };

    const onVideoError = () => {
      if (contentType && !video.canPlayType(contentType)) {
        setError(`Your browser can't play this file type (${contentType}).`);
      } else {
        setError('This stream could not be loaded.');
      }
    };
    video.addEventListener('error', onVideoError);

    const failHls = (message: string) => {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      setError(message);
    };

    if (hlsMode) {
      if (HLS.isSupported()) {
        hls = new HLS({
          enableWorker: true,
          enableSoftwareAES: true,
          lowLatencyMode: false,
          capLevelToPlayerSize: true,
          startFragPrefetch: true,
          backBufferLength: 90
        });
        hls.on(HLS.Events.MANIFEST_PARSED, tryPlay);
        hls.on(HLS.Events.ERROR, (_event, data) => {
          if (!data.fatal || !hls) return; // hls.js recovers from non-fatal errors itself
          switch (data.type) {
            case HLS.ErrorTypes.NETWORK_ERROR:
              if (networkRetries < MAX_NETWORK_RETRIES) {
                networkRetries += 1;
                hls.startLoad();
              } else {
                failHls('Network error while loading the stream.');
              }
              break;
            case HLS.ErrorTypes.MEDIA_ERROR:
              if (mediaRecoveries < MAX_MEDIA_RECOVERIES) {
                mediaRecoveries += 1;
                hls.recoverMediaError();
              } else {
                failHls('This stream uses a format your browser cannot play.');
              }
              break;
            default:
              failHls('This stream could not be played.');
          }
        });
        hls.loadSource(hlsProxyUrl(src));
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = hlsProxyUrl(src); // Safari native HLS via same-origin proxy
        tryPlay();
      } else {
        setError('This browser cannot play HLS streams.');
      }
    } else {
      // Resolved https files play straight from their CDN (range requests work natively).
      // Anything else goes through the backend proxy.
      video.src = direct ? src : `/api/video?url=${encodeURIComponent(src)}`;
      tryPlay();
    }

    return () => {
      video.removeEventListener('error', onVideoError);
      if (hls) {
        hls.destroy(); // stops segment/manifest fetching and detaches from the video
        hls = null;
      }
      video.pause();
      video.removeAttribute('src');
      video.load(); // release the previous source
    };
  }, [mode, src, direct, hlsMode, contentType, retryKey]);

  // Listen for player events from anisrc.ru
  useEffect(() => {
    const handlePlayerEvent = (event: MessageEvent) => {
      if (event.data && event.data.type === 'PLAYER_EVENT') {
        console.log('Anime player event:', event.data.data);
        // Could save progress to localStorage here
        try {
          if (event.data.data.player_progress && event.data.data.player_duration) {
            localStorage.setItem(
              `animeProgress:${url}`,
              JSON.stringify({
                progress: event.data.data.player_progress,
                duration: event.data.data.player_duration,
                timestamp: Date.now()
              })
            );
          }
        } catch {}
      }
    };

    window.addEventListener('message', handlePlayerEvent);
    return () => window.removeEventListener('message', handlePlayerEvent);
  }, [url]);

  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: '#000',
        width: '100%',
        aspectRatio: '16 / 9',
        border: '1px solid var(--line)',
        borderRadius: '10px'
      }}
    >
      {/* No stream selected */}
      {!url && <div style={centered}>No stream selected</div>}

      {/* Waiting for /api/resolve (Pengu links), or a URL we can't play */}
      {url && !playback && <div style={centered}>{mustResolve ? 'Checking stream…' : 'Unsupported stream URL'}</div>}

      {/* MKV files are remuxed into fragmented MP4 in the browser. */}
      {playback?.mode === 'video' && isMkvStream(src, contentType) && (
        <MkvPlayer
          url={`/api/video?url=${encodeURIComponent(src || '')}`}
          title={title}
          onError={setError}
        />
      )}

      {/* <video> / HLS. No crossOrigin attribute: direct CDN files usually lack CORS headers. */}
      {playback?.mode === 'video' && !isMkvStream(src, contentType) && (
        <video
          ref={videoRef}
          controls
          autoPlay
          playsInline
          style={{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%' }}
        />
      )}

      {/* iframe embeds remain separate from direct media playback. */}
      {playback?.mode === 'iframe' && (
        <iframe
          key={`${playback.src}:${isPPV ? 'ppv' : 'std'}`}
          src={playback.src}
          sandbox={isPPV ? undefined : 'allow-scripts allow-same-origin allow-forms'}
          width="100%"
          height="100%"
          frameBorder="0"
          allowFullScreen
          allow="autoplay; encrypted-media; audio *; fullscreen; picture-in-picture"
          title={title || 'Movie Embed Player'}
          style={{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%', border: 0 }}
        />
      )}

      {/* Download button: direct files and HLS VOD. Embedded players get an explanation instead. */}
      {(canDownload || (isEmbed && !!url && !isLive)) && (
        <div style={isEmbed ? { ...downloadBar, top: 'auto', right: 'auto', bottom: '8px', left: '8px' } : downloadBar}>
          {dlMessage && (
            <span style={downloadNote} role="status">
              {dlMessage}
            </span>
          )}
          {dlProgress ? (
            <>
              <span style={downloadNote}>
                {dlProgress.message
                  ? dlProgress.total
                    ? `${dlProgress.message} ${Math.round((dlProgress.done / dlProgress.total) * 100)}%`
                    : dlProgress.message
                  : dlProgress.total
                    ? `${dlVerb} ${Math.round((dlProgress.done / dlProgress.total) * 100)}%`
                    : 'Preparing…'}
              </span>
              <button type="button" style={downloadButton} onClick={() => dlAbort.current?.abort()}>
                Cancel
              </button>
            </>
          ) : preparedMp4 ? (
            <button
              type="button"
              style={downloadButton}
              onClick={saveConvertedMp4}
              title="Save the completed and verified H.264/AAC MP4"
            >
              ⬇ Save MP4
            </button>
          ) : (
            <button
              type="button"
              style={isEmbed ? { ...downloadButton, opacity: 0.7 } : downloadButton}
              onClick={startDownload}
              title={
                isEmbed
                  ? "Embedded players can't be downloaded"
                  : willConvert
                    ? 'Convert this MKV to H.264/AAC MP4, then save it'
                    : 'Download this stream'
              }
            >
              ⬇ Download{willConvert ? ' (MP4)' : ''}
            </button>
          )}
        </div>
      )}

      {/* Playback error overlay (video/HLS only) */}
      {playback?.mode === 'video' && !isMkvStream(src, contentType) && error && (
        <div style={{ ...centered, position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.85)', flexDirection: 'column', gap: '12px', textAlign: 'center', padding: '16px' }}>
          <div>{error}</div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => { setError(null); setRetryKey(k => k + 1); }}
              style={overlayButton}
            >
              Retry
            </button>
            {/^https?:\/\//i.test(playback.src) && (
              <a href={playback.src} target="_blank" rel="noopener noreferrer" style={{ ...overlayButton, textDecoration: 'none' }}>
                Open / download
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const centered: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '100%',
  height: '100%',
  color: 'var(--muted)'
};

const downloadBar: React.CSSProperties = {
  position: 'absolute',
  top: '8px',
  right: '8px',
  zIndex: 2,
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  maxWidth: 'calc(100% - 16px)'
};

const downloadButton: React.CSSProperties = {
  background: 'rgba(8,14,22,0.72)',
  border: '1px solid rgba(255,255,255,0.28)',
  color: 'white',
  padding: '5px 10px',
  borderRadius: '8px',
  cursor: 'pointer',
  fontSize: '0.78rem',
  backdropFilter: 'blur(6px)'
};

const downloadNote: React.CSSProperties = {
  background: 'rgba(8,14,22,0.72)',
  color: 'white',
  padding: '5px 8px',
  borderRadius: '8px',
  fontSize: '0.75rem'
};

const overlayButton: React.CSSProperties = {
  background: 'rgba(255,255,255,0.12)',
  border: '1px solid rgba(255,255,255,0.3)',
  color: 'white',
  padding: '6px 12px',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '0.85rem'
};
