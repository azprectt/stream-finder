import React, { useEffect, useRef, useState } from 'react';
import { makeRemuxer } from 'libav-wasm';

interface MkvPlayerProps {
  url: string;
  title?: string;
  onError?: (message: string) => void;
}

type Remuxer = Awaited<ReturnType<typeof makeRemuxer>>;

export function isMkvStream(url?: string, contentType?: string): boolean {
  return /\.mkv(?:[?#]|$)/i.test(url || '') ||
    /matroska|x-mkv/i.test(contentType || '');
}

function waitForSourceOpen(mediaSource: MediaSource): Promise<void> {
  if (mediaSource.readyState === 'open') return Promise.resolve();

  return new Promise((resolve, reject) => {
    const onOpen = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('The browser could not initialize the media player.'));
    };
    const cleanup = () => {
      mediaSource.removeEventListener('sourceopen', onOpen);
      mediaSource.removeEventListener('error', onError);
    };

    mediaSource.addEventListener('sourceopen', onOpen, { once: true });
    mediaSource.addEventListener('error', onError, { once: true });
  });
}

function appendToSourceBuffer(sourceBuffer: SourceBuffer, data: ArrayBuffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      sourceBuffer.removeEventListener('updateend', onUpdateEnd);
      sourceBuffer.removeEventListener('error', onError);
      sourceBuffer.removeEventListener('abort', onAbort);
    };
    const onUpdateEnd = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error('The browser rejected a video segment.'));
    };
    const onAbort = () => {
      cleanup();
      reject(new Error('Video buffering was interrupted.'));
    };

    sourceBuffer.addEventListener('updateend', onUpdateEnd, { once: true });
    sourceBuffer.addEventListener('error', onError, { once: true });
    sourceBuffer.addEventListener('abort', onAbort, { once: true });

    try {
      sourceBuffer.appendBuffer(data);
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}

export function MkvPlayer({ url, title, onError }: MkvPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState('Preparing MKV playback…');
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    let cancelled = false;
    let remuxer: Remuxer | null = null;
    let mediaSource: MediaSource | null = null;
    let sourceBuffer: SourceBuffer | null = null;
    let objectUrl: string | null = null;
    let workerUrl: string | null = null;
    let pumpTimer: number | null = null;
    let pumping = false;
    let seeking = false;
    let pendingSeek: number | null = null;
    let finished = false;

    const fail = (message: string) => {
      if (cancelled) return;
      setFailure(message);
      setStatus('');
      onError?.(message);
    };

    const getBufferedEnd = () => {
      if (!sourceBuffer || sourceBuffer.buffered.length === 0) return 0;
      const current = video.currentTime;
      for (let i = 0; i < sourceBuffer.buffered.length; i += 1) {
        const start = sourceBuffer.buffered.start(i);
        const end = sourceBuffer.buffered.end(i);
        if (start <= current && current <= end) return end;
      }
      return 0;
    };

    const pump = async () => {
      if (cancelled || finished || pumping || seeking || !remuxer || !sourceBuffer) return;
      if (sourceBuffer.updating) return;
      if (getBufferedEnd() > video.currentTime + 45) return;

      pumping = true;
      try {
        const next = await remuxer.read();
        if (cancelled) return;
        await appendToSourceBuffer(sourceBuffer, next.data);
        if (next.finished) {
          finished = true;
          if (mediaSource?.readyState === 'open' && !sourceBuffer.updating) {
            mediaSource.endOfStream();
          }
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not read the next video segment.';
        if (message !== 'Cancelled') fail(message);
      } finally {
        pumping = false;
        if (pendingSeek !== null) void handlePendingSeek();
      }
    };

    const handlePendingSeek = async () => {
      if (cancelled || !remuxer || !sourceBuffer || seeking || pumping || sourceBuffer.updating) return;
      const current = pendingSeek;
      if (current === null) return;
      pendingSeek = null;

      let isBuffered = false;
      for (let i = 0; i < sourceBuffer.buffered.length; i += 1) {
        if (sourceBuffer.buffered.start(i) <= current && current <= sourceBuffer.buffered.end(i)) {
          isBuffered = true;
          break;
        }
      }
      if (isBuffered) return;

      seeking = true;
      setStatus('Seeking…');
      try {
        const result = await remuxer.seek(current);
        if (cancelled) return;

        const ranges: Array<[number, number]> = [];
        for (let i = 0; i < sourceBuffer.buffered.length; i += 1) {
          ranges.push([sourceBuffer.buffered.start(i), sourceBuffer.buffered.end(i)]);
        }
        for (const [start, end] of ranges) {
          if (sourceBuffer.updating) {
            await new Promise<void>(resolve =>
              sourceBuffer!.addEventListener('updateend', () => resolve(), { once: true })
            );
          }
          if (end > start) {
            sourceBuffer.remove(start, end);
            await new Promise<void>(resolve =>
              sourceBuffer!.addEventListener('updateend', () => resolve(), { once: true })
            );
          }
        }

        await appendToSourceBuffer(sourceBuffer, result.data);
        setStatus('');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not seek in this file.';
        if (message !== 'Cancelled') fail(message);
      } finally {
        seeking = false;
        if (pendingSeek !== null) void handlePendingSeek();
      }
    };

    const onSeeking = () => {
      pendingSeek = video.currentTime;
      void handlePendingSeek();
    };

    const start = async () => {
      try {
        setStatus('Checking stream range support…');
        const firstResponse = await fetch(url, {
          headers: { Range: 'bytes=0-1' },
          cache: 'no-store',
          signal: AbortSignal.timeout(15000)
        });
        if (!firstResponse.ok || firstResponse.status !== 206) {
          throw new Error('This stream server does not support the byte-range requests needed for MKV playback.');
        }

        const contentRange = firstResponse.headers.get('Content-Range') || '';
        await firstResponse.body?.cancel();
        const lengthText = contentRange.split('/')[1];
        const length = Number(lengthText);
        if (!Number.isSafeInteger(length) || length <= 0) {
          throw new Error('The stream did not provide a valid file size.');
        }

        const workerScript = new URL('/libav/worker.js', window.location.origin).toString();
        setStatus('Checking MKV decoder files…');
        const workerCheck = await fetch(workerScript, {
          method: 'GET',
          cache: 'no-store',
          signal: AbortSignal.timeout(12000)
        });
        if (!workerCheck.ok) {
          throw new Error(`MKV decoder worker failed to load (HTTP ${workerCheck.status}). Check that /libav/worker.js was published.`);
        }
        await workerCheck.body?.cancel();

        const wasmCheck = await fetch(new URL('/libav/libav.wasm', window.location.origin), {
          method: 'HEAD',
          cache: 'no-store',
          signal: AbortSignal.timeout(12000)
        });
        if (!wasmCheck.ok) {
          throw new Error(`MKV decoder binary failed to load (HTTP ${wasmCheck.status}). Check that /libav/libav.wasm was published.`);
        }

        const workerBlob = new Blob(
          [`importScripts(${JSON.stringify(workerScript)});`],
          { type: 'application/javascript' }
        );
        workerUrl = URL.createObjectURL(workerBlob);

        setStatus('Loading MKV decoder (up to 30 seconds)…');
        const remuxerPromise = makeRemuxer({
          publicPath: new URL('/libav/', window.location.origin).toString(),
          workerUrl,
          bufferSize: 2500000,
          length,
          read: async (offset: number, size: number) => {
            if (offset >= length) return new Uint8Array(0).buffer;
            const end = Math.min(offset + size, length) - 1;
            const response = await fetch(url, {
              headers: { Range: `bytes=${offset}-${end}` },
              cache: 'no-store',
              signal: AbortSignal.timeout(20000)
            });
            if (response.status !== 206) {
              throw new Error(`The stream server did not return the requested byte range (HTTP ${response.status}).`);
            }
            return response.arrayBuffer();
          }
        });
        let decoderTimeout: number | undefined;
        try {
          remuxer = await Promise.race([
            remuxerPromise,
            new Promise<never>((_, reject) => {
              decoderTimeout = window.setTimeout(
                () => reject(new Error('MKV decoder initialization timed out. The decoder worker or WASM file did not respond.')),
                30000
              );
            })
          ]);
        } finally {
          if (decoderTimeout !== undefined) window.clearTimeout(decoderTimeout);
        }

        let initTimeout: number | undefined;
        let header: Awaited<ReturnType<Remuxer['init']>>;
        try {
          header = await Promise.race([
            remuxer.init(),
            new Promise<never>((_, reject) => {
              initTimeout = window.setTimeout(
                () => reject(new Error('MKV file initialization timed out. The file may be damaged or use an unsupported container feature.')),
                30000
              );
            })
          ]);
        } finally {
          if (initTimeout !== undefined) window.clearTimeout(initTimeout);
        }
        if (cancelled) return;

        const codecs = [
          header.info.output.videoMimeType,
          header.info.output.audioMimeType
        ].filter(Boolean).join(',');
        const mime = `video/mp4; codecs="${codecs}"`;

        if (!MediaSource.isTypeSupported(mime)) {
          throw new Error(`This browser cannot play the MKV's converted codecs (${codecs || 'unknown'}).`);
        }

        mediaSource = new MediaSource();
        objectUrl = URL.createObjectURL(mediaSource);
        video.src = objectUrl;
        video.load();

        await waitForSourceOpen(mediaSource);
        if (cancelled) return;

        sourceBuffer = mediaSource.addSourceBuffer(mime);
        sourceBuffer.mode = 'segments';
        sourceBuffer.timestampOffset = header.timestampOffset;

        const duration = header.info.input.duration;
        if (Number.isFinite(duration) && duration > 0) {
          mediaSource.duration = duration;
        }

        setStatus('Preparing video…');
        await appendToSourceBuffer(sourceBuffer, header.data);
        const firstChunk = await remuxer.read();
        if (cancelled) return;
        await appendToSourceBuffer(sourceBuffer, firstChunk.data);

        if (firstChunk.finished) {
          finished = true;
          if (mediaSource.readyState === 'open') mediaSource.endOfStream();
        } else {
          setStatus('');
          pumpTimer = window.setInterval(() => { void pump(); }, 500);
        }

        video.addEventListener('seeking', onSeeking);
        video.play().catch(() => {
          // Browser autoplay policies may require the user to press Play.
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'MKV playback could not be started.';
        fail(message);
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (pumpTimer !== null) window.clearInterval(pumpTimer);
      video.removeEventListener('seeking', onSeeking);
      video.pause();
      video.removeAttribute('src');
      video.load();

      if (mediaSource?.readyState === 'open') {
        try { mediaSource.endOfStream(); } catch {}
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      if (remuxer) void remuxer.destroy().catch(() => {});
    };
  }, [url, onError]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', background: '#000' }}>
      <video
        ref={videoRef}
        controls
        playsInline
        autoPlay
        aria-label={title || 'MKV video player'}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
      {(status || failure) && (
        <div
          role="status"
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexDirection: 'column',
            gap: '10px',
            padding: '18px',
            textAlign: 'center',
            color: '#fff',
            background: failure ? 'rgba(0,0,0,0.88)' : 'rgba(0,0,0,0.55)',
            pointerEvents: failure ? 'auto' : 'none'
          }}
        >
          {failure || status}
        </div>
      )}
    </div>
  );
}
