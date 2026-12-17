import React, { useEffect, useMemo, useRef, useState } from 'react';
import HLS from 'hls.js';

interface VideoPlayerProps {
  url?: string;
  title?: string;
  isLive?: boolean;
  isIframe?: boolean;
}

export type PlayerMode = 'iframe' | 'video';

const DIRECT_MEDIA = /\.(m3u8|mp4|webm|mkv)(?:[?#]|$)/i;

export const isHlsUrl = (url: string) => /\.m3u8(?:[?#]|$)/i.test(url);

/**
 * Decide how to play a URL. Based only on the URL and the explicit isIframe flag.
 * Titles are never used ("HDTV", "Alive", "Delivery" etc. must not change the player).
 */
export function getPlayerMode(url?: string, isIframeFlag?: boolean): PlayerMode {
  if (!url) return 'video';
  if (DIRECT_MEDIA.test(url)) return 'video';
  if (isIframeFlag) return 'iframe';
  if (!/^https?:\/\//i.test(url)) return 'iframe';
  if (url.includes('framextv') || url.includes('pengu.uk')) return 'iframe';
  return 'video';
}

export function getIframeSrc(url?: string): string | null {
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) {
    return `https://framextv.fun/embed/${encodeURIComponent(url)}?autoplay=1&muted=0`;
  }
  return url;
}

const MAX_NETWORK_RETRIES = 3;
const MAX_MEDIA_RECOVERIES = 2;

export function VideoPlayer({
  url,
  title,
  isIframe: isIframeFlag
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const mode = useMemo(() => getPlayerMode(url, isIframeFlag), [url, isIframeFlag]);
  const iframeSrc = mode === 'iframe' ? getIframeSrc(url) : null;

  // Clear any previous error when the stream changes
  useEffect(() => {
    setError(null);
  }, [url, isIframeFlag]);

  // <video> / HLS playback
  useEffect(() => {
    if (mode !== 'video' || !url) return;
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
      setError('This stream could not be loaded.');
    };
    video.addEventListener('error', onVideoError);

    const failHls = (message: string) => {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      setError(message);
    };

    if (isHlsUrl(url)) {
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
        hls.loadSource(url);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url; // Safari native HLS
        tryPlay();
      } else {
        setError('This browser cannot play HLS streams.');
      }
    } else {
      // Backend proxy with caching and range request support
      video.src = `/api/video?url=${encodeURIComponent(url)}`;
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
  }, [url, mode, retryKey]);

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
    <div style={{
      borderRadius: '10px',
      overflow: 'hidden',
      background: '#000',
      aspectRatio: '16 / 9',
      position: 'relative',
      border: '1px solid var(--line)'
    }}>
      {/* No stream selected */}
      {!url && (
        <div style={centered}>No stream selected</div>
      )}

      {/* <video> / HLS */}
      {url && mode === 'video' && (
        <video
          ref={videoRef}
          controls
          autoPlay
          playsInline
          crossOrigin="anonymous"
          style={{ width: '100%', height: '100%' }}
        />
      )}

      {/* iframe: only ever rendered when we actually have a src, so the
          "Unable to load player" message can never appear beside it */}
      {url && mode === 'iframe' && iframeSrc && (
        <iframe
          key={iframeSrc}
          src={iframeSrc}
          width="100%"
          height="100%"
          frameBorder="0"
          allowFullScreen
          allow="autoplay; encrypted-media; audio *; fullscreen; picture-in-picture"
          title={title || 'Movie Embed Player'}
          style={{ display: 'block' }}
        />
      )}

      {/* Playback error overlay (video/HLS only) */}
      {mode === 'video' && error && (
        <div style={{ ...centered, position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.85)', flexDirection: 'column', gap: '12px', textAlign: 'center', padding: '16px' }}>
          <div>{error}</div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => { setError(null); setRetryKey(k => k + 1); }}
              style={overlayButton}
            >
              Retry
            </button>
            {url && /^https?:\/\//i.test(url) && (
              <a href={url} target="_blank" rel="noopener noreferrer" style={{ ...overlayButton, textDecoration: 'none' }}>
                Open in new tab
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
