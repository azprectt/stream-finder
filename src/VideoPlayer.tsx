import React, { useEffect, useMemo, useRef, useState } from 'react';
import HLS from 'hls.js';
import { MkvPlayer, isMkvStream } from './MkvPlayer';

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

const MEDIA_EXT = /\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|flac|mp3|m4a|aac|ogg|oga|opus|wav)(?:[?#]|$)/i;
const HLS_TYPES = [
  'application/vnd.apple.mpegurl',
  'application/x-mpegurl',
  'audio/mpegurl',
  'audio/x-mpegurl'
];
const PENGU_HOST = /^https?:\/\/([^/?#]*\.)?pengu\.uk(?:[/:?#]|$)/i;

export const isHlsUrl = (url: string) => /\.m3u8(?:[?#]|$)/i.test(url);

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

  if (isHlsUrl(info.finalUrl) || HLS_TYPES.includes(ct)) {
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
  isIframe: isIframeFlag,
  isPPV = false
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerShellRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cssFullscreen, setCssFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [resolved, setResolved] = useState<{ url: string; playback: Playback } | null>(null);

  const mustResolve = needsResolve(url, isIframeFlag);

  useEffect(() => {
    const syncFullscreen = () => {
      const active =
        document.fullscreenElement === playerShellRef.current ||
        document.fullscreenElement === iframeRef.current ||
        document.fullscreenElement === document.documentElement;
      setIsFullscreen(active || cssFullscreen);
      if (active) setCssFullscreen(false);
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, [cssFullscreen]);

  const toggleFullscreen = async () => {
    const shell = playerShellRef.current;
    if (!shell) return;
    if (cssFullscreen) {
      setCssFullscreen(false);
      setIsFullscreen(false);
      return;
    }

    const activeElement = document.fullscreenElement;
    if (activeElement) {
      try {
        await document.exitFullscreen();
      } catch (err) {
        console.warn('Could not exit native fullscreen:', err);
      }
      return;
    }

    // Fullscreen the wrapper so the custom fullscreen control stays visible.
    // Fullscreening the iframe itself hides this button behind the iframe.
    if (typeof shell.requestFullscreen === 'function') {
      try {
        await shell.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch (err) {
        console.warn('Player fullscreen request was rejected:', err);
      }
    }

    // Last native fallback: fullscreen the document, which still contains the
    // player controls. Avoid fullscreening the iframe directly.
    if (typeof document.documentElement.requestFullscreen === 'function') {
      try {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
        return;
      } catch (err) {
        console.warn('Document fullscreen request was rejected:', err);
      }
    }

    // CSS fallback fills this document's viewport when native fullscreen is blocked.
    setCssFullscreen(true);
    setIsFullscreen(true);
  };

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
        hls = new HLS();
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
        hls.loadSource(src);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = src; // Safari native HLS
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
      ref={playerShellRef}
      style={{
        borderRadius: isFullscreen ? 0 : '10px',
        position: cssFullscreen ? 'fixed' : 'relative',
        inset: cssFullscreen ? 0 : undefined,
        zIndex: cssFullscreen ? 2147483000 : undefined,
        maxWidth: cssFullscreen ? '100vw' : undefined,
        maxHeight: cssFullscreen ? '100vh' : undefined,
        overflow: 'hidden',
        background: '#000',
        minWidth: isFullscreen ? '100vw' : undefined,
        minHeight: isFullscreen ? '100vh' : undefined,
        aspectRatio: isFullscreen ? 'auto' : '16 / 9',
        width: isFullscreen ? '100vw' : '100%',
        height: isFullscreen ? '100vh' : 'auto',
        border: isFullscreen ? 'none' : '1px solid var(--line)'
      }}
    >
      <button
        type="button"
        onClick={() => void toggleFullscreen()}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        style={{
          position: 'absolute',
          zIndex: 5,
          top: '10px',
          right: '10px',
          padding: '7px 10px',
          border: '1px solid rgba(255,255,255,.35)',
          borderRadius: '7px',
          background: 'rgba(0,0,0,.72)',
          color: '#fff',
          cursor: 'pointer',
          fontSize: '18px',
          lineHeight: 1
        }}
      >{isFullscreen ? '⤢' : '⛶'}</button>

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

      {/* iframe: only rendered when there is a src, so "Unable to load player" can't appear beside it.
          Sandbox is enabled for everything except PPV streams. */}
      {playback?.mode === 'iframe' && (
        <iframe
          ref={iframeRef}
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

const overlayButton: React.CSSProperties = {
  background: 'rgba(255,255,255,0.12)',
  border: '1px solid rgba(255,255,255,0.3)',
  color: 'white',
  padding: '6px 12px',
  borderRadius: '6px',
  cursor: 'pointer',
  fontSize: '0.85rem'
};
