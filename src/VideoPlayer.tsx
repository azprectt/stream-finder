import React, { useEffect, useRef } from 'react';
import HLS from 'hls.js';

interface VideoPlayerProps {
  url?: string;
  title?: string;
  isLive?: boolean;
  isIframe?: boolean;
}

export function VideoPlayer({
  url,
  title,
  isLive,
  isIframe: isIframeUrl
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Determine if URL should use iframe based on URL patterns
  const shouldUseIframe = () => {
    if (isIframeUrl) return true;
    if (!url) return false;
    if (url.includes('framextv')) return true;
    if (url.includes('pengu.uk')) return true;
    if (!url.startsWith('http')) return true; // Channel name
    return false;
  };

  const [useIframe, setUseIframe] = React.useState(shouldUseIframe());

  useEffect(() => {
    setUseIframe(shouldUseIframe());
  }, [url]);

  useEffect(() => {
    if (!url || !videoRef.current || useIframe) return;

    const video = videoRef.current;

    // Try HLS player first
    if (url.includes('.m3u8')) {
      if (HLS.isSupported()) {
        const hls = new HLS();
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(HLS.Events.MANIFEST_PARSED, () => video.play());
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      }
    } else {
      video.src = url;
    }
  }, [url, useIframe]);

  // For PPV iframe URLs from the API, use them directly
  const getIframeUrl = () => {
    if (isIframeUrl && url) {
      return url;
    }
    if (url?.includes('framextv')) {
      return url;
    }
    // Handle pengu.uk redirect URLs as iframes
    if (url?.includes('pengu.uk')) {
      return url;
    }
    // If URL looks like a channel name, try frameXTV
    if (url && !url.startsWith('http')) {
      return `https://framextv.fun/embed/${url}?autoplay=1&muted=0`;
    }
    return null;
  };

  const iframeUrl = getIframeUrl();

  const handleSandboxToggle = () => {
    const iframe = document.getElementById('framez') as HTMLIFrameElement;
    if (!iframe) return;
    
    const src = iframe.src;
    if (iframe.sandbox.value === 'allow-forms allow-pointer-lock allow-same-origin allow-scripts allow-top-navigation') {
      iframe.removeAttribute('sandbox');
    }
    if (src) {
      iframe.src = src;
    }
    iframe.setAttribute('sandbox', 'allow-forms allow-pointer-lock allow-same-origin allow-scripts allow-top-navigation');
  };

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
      {!useIframe && (
        <video
          ref={videoRef}
          controls
          autoPlay
          crossOrigin="anonymous"
          style={{ width: '100%', height: '100%' }}
        />
      )}
      {useIframe && iframeUrl && (
        <>
          <button name="sandbox" onClick={handleSandboxToggle} style={{ position: 'absolute', top: '8px', right: '8px', zIndex: 11, padding: '6px 12px', background: 'rgba(0,0,0,0.7)', color: 'white', border: '1px solid rgba(255,255,255,0.3)', borderRadius: '4px', cursor: 'pointer' }}>SandBox</button>
          <iframe
            ref={iframeRef}
            name="framez"
            id="framez"
            src={iframeUrl}
            width="100%"
            height="100%"
            frameBorder="0"
            allowFullScreen
            allow="autoplay; encrypted-media"
            title={title || 'frameXTV Stream Player'}
            sandbox="allow-forms allow-pointer-lock allow-same-origin allow-scripts allow-top-navigation"
            style={{ display: 'block' }}
          />
        </>
      )}
      {useIframe && !iframeUrl && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          color: 'var(--muted)'
        }}>
          Unable to load player
        </div>
      )}
      {!useIframe && url && iframeUrl && (url.includes('.m3u8') || url.startsWith('http')) && (
        <button
          onClick={() => setUseIframe(!useIframe)}
          style={{
            position: 'absolute',
            bottom: '8px',
            right: '8px',
            background: 'rgba(0,0,0,0.7)',
            border: '1px solid rgba(255,255,255,0.3)',
            color: 'white',
            padding: '4px 8px',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.75rem',
            zIndex: 10
          }}
          title="Switch player"
        >
          {useIframe ? 'HLS' : 'Backup'}
        </button>
      )}
    </div>
  );
}
