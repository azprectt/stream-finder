import { Hono } from 'hono';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { resolveMedia, ResolveError } from './resolve';
import { tvCatalogIds, metasToChannels, pickStream, isBlockedUrl } from './pengu';

interface StreamResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function createApp() {
  const app = new Hono();

  const penguBase = () => {
    const manifestUrl = process.env.MANIFEST_URL_1?.trim();

    if (!manifestUrl) {
      throw new Error('MANIFEST_URL_1 is not configured');
    }

    return manifestUrl
      .replace(/\/manifest\.json(?:\?.*)?$/i, '')
      .replace(/\/+$/, '');
  };
const cncverseBase = () => {
  const manifestUrl = process.env.MANIFEST_URL_2?.trim();

  if (!manifestUrl) {
    throw new Error('MANIFEST_URL_2 is not configured');
  }

  return manifestUrl
    .replace(/\/manifest\.json(?:\?.*)?$/i, '')
    .replace(/\/+$/, '');
};
  /**
   * Convert an AIOStreams manifest URL into its addon base URL.
   * Path variants (for example /v/http-only/manifest.json) stay in the path.
   * Query variants (for example /manifest.json?v=http-only) are returned
   * separately so the same variant can be added to the stream request.
   */
  const getAioStreamsConfig = (manifestUrl: string) => {
    const parsedUrl = new URL(manifestUrl);

    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      throw new Error('AIOSTREAMS_MANIFEST_URL must use HTTP or HTTPS');
    }

    if (!/\/manifest\.json$/i.test(parsedUrl.pathname)) {
      throw new Error('AIOSTREAMS_MANIFEST_URL must end with /manifest.json');
    }

    const variant = parsedUrl.searchParams.get('v');

    parsedUrl.search = '';
    parsedUrl.hash = '';
    parsedUrl.pathname = parsedUrl.pathname
      .replace(/\/manifest\.json$/i, '')
      .replace(/\/+$/, '');

    return {
      baseUrl: parsedUrl.toString().replace(/\/+$/, ''),
      variant
    };
  };
  // Current TV programme guide
  let epgCache: {
    data: Record<string, { title: string; start: number; stop: number }>;
    timestamp: number;
  } | null = null;

  app.get('/api/epg/current', async (c) => {
    if (epgCache && Date.now() - epgCache.timestamp < 120000) {
      return c.json({ programmes: epgCache.data });
    }

    try {
      const response = await fetch(
        'https://iptv-epg.org/files/epg-us.xml',
        { signal: AbortSignal.timeout(25000) }
      );

      if (!response.ok) {
        throw new Error('EPG source unavailable');
      }

      const xml = await response.text();
      const programmes: Record<string, {
        title: string;
        start: number;
        stop: number;
      }> = {};

      const now = Date.now();

      const decodeXmlText = (value: string) =>
        value
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'");

      const parseXmlDate = (value: string): number => {
        const match = value.match(
          /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/
        );

        if (!match) return 0;

        const [, year, month, day, hour, minute, second, zone] = match;

        const utc = Date.UTC(
          Number(year),
          Number(month) - 1,
          Number(day),
          Number(hour),
          Number(minute),
          Number(second)
        );

        if (!zone) return utc;

        const sign = zone[0] === '+' ? 1 : -1;
        const offset =
          (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3, 5))) *
          60000;

        return utc - sign * offset;
      };

      const programmeRegex = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;

      for (const match of xml.matchAll(programmeRegex)) {
        const attrs = match[1];
        const body = match[2];

        const channelId = attrs.match(/\bchannel="([^"]+)"/)?.[1];
        const startText = attrs.match(/\bstart="([^"]+)"/)?.[1];
        const stopText = attrs.match(/\bstop="([^"]+)"/)?.[1];
        const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1];

        if (!channelId || !startText || !stopText || !title) continue;

        const start = parseXmlDate(startText);
        const stop = parseXmlDate(stopText);

        if (start <= now && stop > now) {
          programmes[channelId] = {
            title: decodeXmlText(title),
            start,
            stop
          };
        }
      }

      epgCache = { data: programmes, timestamp: now };

      return c.json({ programmes });
    } catch (err) {
      console.error('EPG fetch failed:', err);
      return c.json({ programmes: {} }, 502);
    }
  });
  // Pengu live channels: manifest -> TV catalogs -> channel list (streams are looked up on click)
  app.get('/api/tv/channels', async (c) => {
    try {
      const base = penguBase();
      const manifestRes = await fetch(`${base}/manifest.json`, { signal: AbortSignal.timeout(10000) });
      if (!manifestRes.ok) return c.json({ channels: [], success: false });

      const catalogIds = tvCatalogIds(await manifestRes.json());
      const catalogs = await Promise.all(
        catalogIds.map((id) =>
          fetch(`${base}/catalog/tv/${encodeURIComponent(id)}.json`, { signal: AbortSignal.timeout(10000) })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );

      const seen = new Set<string>();
      const channels = catalogs
        .flatMap((data) => metasToChannels(data))
        .filter((ch) => !seen.has(ch.id) && !!seen.add(ch.id));
      return c.json({ channels, success: true });
    } catch (err) {
      console.error('TV channels error:', err);
      return c.json({ channels: [], success: false });
    }
  });

  // Playable stream for one Pengu live channel
  app.get('/api/tv/stream', async (c) => {
    const id = c.req.query('id');
    if (!id || !/^[^\s/?#\\]{1,200}$/.test(id)) return c.json({ error: 'Invalid channel id' }, 400);
    try {
      const res = await fetch(`${penguBase()}/stream/tv/${encodeURIComponent(id)}.json`, {
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) return c.json({ error: 'No stream for that channel' }, 404);
      const stream = pickStream(await res.json());
      if (!stream) return c.json({ error: 'No playable stream for that channel' }, 404);
      return c.json({ ...stream, success: true });
    } catch (err) {
      console.error('TV stream error:', err);
      return c.json({ error: 'Failed to load channel' }, 502);
    }
  });

  // PPV data endpoint
  app.get('/api/ppv', async (c) => {
    try {
      const { PPV_STREAMS } = await import('../src/ppvData');
      return c.json({ data: PPV_STREAMS, success: true });
    } catch (err) {
      console.error('PPV error:', err);
      return c.json({ error: 'Failed to load PPV data' }, 500);
    }
  });

  // Streaming source endpoints - keep sensitive URLs on backend
  app.get('/api/streams/manifest', (c) => {
    return c.json({
      urls: [],
      sources: ['Pengu', 'AIOStreams'],
      success: true
    });
  });

  // Convert IMDb ID to TMDB ID
  async function getImdbToTmdbId(imdbId: string, type: string): Promise<string | null> {
    try {
      const tmdbKey = process.env.TMDB_API_KEY;
      if (!tmdbKey) return null;

      const url = `https://api.themoviedb.org/3/find/${imdbId}?api_key=${tmdbKey}&external_source=imdb_id`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) return null;

      const data = await res.json();
      if (type === 'series' && data.tv_results?.[0]) {
        return data.tv_results[0].id.toString();
      } else if (type === 'movie' && data.movie_results?.[0]) {
        return data.movie_results[0].id.toString();
      }
      return null;
    } catch (err) {
      console.error('Error converting IMDb to TMDB ID:', err);
      return null;
    }
  }

  // Proxy stream search through backend to avoid CORS
  app.get('/api/streams/search', async (c) => {
    try {
      const id = c.req.query('id');
      const type = c.req.query('type') || 'movie';
      const season = c.req.query('season') || '1';
      const episode = c.req.query('episode') || '1';

      if (!id) {
        return c.json({ error: 'Missing id parameter' }, 400);
      }
      if (type !== 'movie' && type !== 'series') {
        return c.json({ error: 'Unsupported media type' }, 400);
      }
      const tmdbId = /^\d+$/.test(id)
        ? id
        : await getImdbToTmdbId(id, type);

      const MANIFEST_URLS = [penguBase()];

      // Try all APIs in parallel from backend with timeout
      const promises = MANIFEST_URLS.map(baseUrl => {
        // Stremio API: append /stream/{type}/{id}.json to base URL (remove /manifest.json if present)
        const cleanBase = baseUrl.replace('/manifest.json', '');
        const streamId = type === 'series'
          ? `${encodeURIComponent(id)}:${encodeURIComponent(season)}:${encodeURIComponent(episode)}`
          : encodeURIComponent(id);
        const fullUrl = `${cleanBase}/stream/${type}/${streamId}.json`;
        console.log(`Fetching streams from: ${fullUrl}`);

        return Promise.race([
          fetch(fullUrl, { signal: AbortSignal.timeout(15000) })
            .then(r => {
              if (!r.ok) {
                console.log(`Response not ok from ${baseUrl}: ${r.status}`);
                return null;
              }
              return r.json();
            })
            .then(data => {
              const streams = data?.streams || [];
              console.log(`Got ${streams.length} streams from ${baseUrl}`);
              return streams;
            })
            .catch(err => {
              console.error(`Error fetching from ${baseUrl}:`, err.message);
              return [];
            }),
          new Promise(resolve => setTimeout(() => resolve([]), 6000))
        ]);
      });

      console.log('Starting parallel fetches for', MANIFEST_URLS.length, 'manifests');
      const results = await Promise.allSettled(promises);
      let allStreams: any[] = results
        .filter(r => r.status === 'fulfilled')
        .map(r => r.value as unknown[])
        .flat();

      // Fetch additional HTTP(S) results from AIOStreams.
      // P2P-only entries have infoHash but no playable URL, so they are skipped.
      const aioManifestUrl = process.env.AIOSTREAMS_MANIFEST_URL?.trim();

      if (aioManifestUrl) {
        try {
          const { baseUrl: aioBase, variant: aioVariant } =
            getAioStreamsConfig(aioManifestUrl);

          const aioId = type === 'series'
            ? `${encodeURIComponent(id)}:${encodeURIComponent(season)}:${encodeURIComponent(episode)}`
            : encodeURIComponent(id);

          const aioRequestUrl = new URL(
            `${aioBase}/stream/${type}/${aioId}.json`
          );

          // Keep query-style variants too. Path-style variants are already
          // part of aioBase and are preserved automatically.
          if (aioVariant) {
            aioRequestUrl.searchParams.set('v', aioVariant);
          }

          const aioResponse = await fetch(aioRequestUrl.toString(), {
            signal: AbortSignal.timeout(20000)
          });

          if (!aioResponse.ok) {
            console.warn('AIOStreams response:', aioResponse.status);
          } else {
            const aioData = await aioResponse.json();
            const aioResults = Array.isArray(aioData?.streams)
              ? aioData.streams
              : [];

            const aioHttpResults = aioResults.filter((stream: any) => {
              const streamUrl =
                typeof stream?.url === 'string'
                  ? stream.url
                  : typeof stream?.externalUrl === 'string'
                    ? stream.externalUrl
                    : '';

              return /^https?:\/\//i.test(streamUrl);
            });

            const aioWithoutHttpUrl = aioResults.length - aioHttpResults.length;

            allStreams.push(
              ...aioHttpResults.map((stream: any) => {
                const streamUrl =
                  typeof stream.url === 'string'
                    ? stream.url
                    : stream.externalUrl;
                const isDirectMedia =
                  /\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|mp3|m4a|aac|ogg)(?:[?#]|$)/i.test(
                    streamUrl
                  );

                return {
                  ...stream,
                  url: streamUrl,
                  source: 'AIOStreams',
                  isIframe: stream.isIframe ?? !isDirectMedia
                };
              })
            );

            console.log(
              `AIOStreams returned ${aioResults.length} results: ` +
              `${aioHttpResults.length} HTTP(S), ${aioWithoutHttpUrl} without an HTTP(S) URL`
            );

            console.log(
              'AIOStreams result structure:',
              aioResults.slice(0, 5).map((stream: any) => ({
                keys: Object.keys(stream),
                hasUrl: typeof stream.url === 'string',
                hasExternalUrl: typeof stream.externalUrl === 'string',
                hasInfoHash: typeof stream.infoHash === 'string',
                name: stream.name,
                title: stream.title
              }))
            );
          }
        } catch (err) {
          console.error('AIOStreams request failed:', err);
        }
      }

      // For live TV, keep all streams including sports/channels
      // For movies, filter out sports/channels
      if (type === 'movie') {
        const sportsKeywords = ['⚽', '🏀', '🎾', '⚾', '🏈', '🎯', '🎱', 'sports', 'espn', 'nfl', 'nba', 'premier', 'bundesliga', 'champions', 'laliga', '📡', 'channel'];
        allStreams = allStreams.filter(stream => {
          const title = (stream.title || stream.name || '').toLowerCase();
          return !sportsKeywords.some(keyword => title.toLowerCase().includes(keyword.toLowerCase()));
        });
      }

      // Filter for viable streams only - prioritize iframe sources and direct playable URLs
      const viableStreams = allStreams.filter(stream => {
        const url =
          typeof stream.url === 'string'
            ? stream.url
            : typeof stream.externalUrl === 'string'
              ? stream.externalUrl
              : '';

        if (!/^https?:\/\//i.test(url)) return false;

        if (isBlockedUrl(url)) return false;

        if (/torrent|magnet/i.test(url)) return false;

        if (url.includes('pengu.uk/play')) return true;

        if (/\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|mp3|m4a|aac|ogg)(?:[?#]|$)/i.test(url)) {
          return true;
        }

        // Allow valid HTTP(S) streams returned by AIOStreams
        if (stream.source === 'AIOStreams') return true;

        return false;
      });

      // Deduplicate by URL and name, prioritizing direct streams over iframe redirects.
      const seen = new Set<string>();
      const deduped = viableStreams.sort((a, b) => {
        // Prioritize direct m3u8/mp4 streams
        const aIsDirect = (a.url?.includes('.m3u8') || a.url?.includes('.mp4')) ? 0 : 1;
        const bIsDirect = (b.url?.includes('.m3u8') || b.url?.includes('.mp4')) ? 0 : 1;
        return aIsDirect - bIsDirect;
      }).filter(stream => {
        const key = (stream.url || stream.externalUrl || '') + '|' + (stream.title || stream.name || '');
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      // Sort streams: Pengu iframes first, then CinemaOS, then others
      const sorted = deduped.map(stream => {
        const url = (stream.url || stream.externalUrl || '').toLowerCase();
        // Mark Pengu and CinemaOS streams as iframes
        if (url.includes('pengu.uk/play') || url.includes('cinemaos.tech')) {
          return { ...stream, isIframe: true };
        }
        return stream;
      }).sort((a, b) => {
        const aUrl = (a.url || a.externalUrl || '').toLowerCase();
        const bUrl = (b.url || b.externalUrl || '').toLowerCase();
        const aPengu = aUrl.includes('pengu.uk/play');
        const bPengu = bUrl.includes('pengu.uk/play');
        const aCinema = aUrl.includes('cinemaos.tech');
        const bCinema = bUrl.includes('cinemaos.tech');

        // CinemaOS first
        if (aCinema !== bCinema) return aCinema ? -1 : 1;
        // Then Pengu
        if (aPengu !== bPengu) return aPengu ? -1 : 1;
        return 0;
      });

      const providerStreams = tmdbId
        ? type === 'series'
          ? [
            {
              title: 'FlaxMovies',
              name: 'FlaxMovies',
              url: `https://flaxmovies.xyz/embed/tv/${tmdbId}/${season}/${episode}`,
              isIframe: true,
              type: 'iframe'
            },
            {
              title: 'VidCine',
              name: 'VidCine',
              url: `https://player.vidcine.net/embed/tv/${tmdbId}/${season}/${episode}`,
              isIframe: true,
              type: 'iframe'
            }
          ]
          : [
            {
              title: 'FlaxMovies',
              name: 'FlaxMovies',
              url: `https://flaxmovies.xyz/embed/movie/${tmdbId}`,
              isIframe: true,
              type: 'iframe'
            },
            {
              title: 'VidCine',
              name: 'VidCine',
              url: `https://player.vidcine.net/embed/movie/${tmdbId}`,
              isIframe: true,
              type: 'iframe'
            }
          ]
        : [];

      return c.json({
        streams: [...providerStreams, ...sorted],
        success: true
      });
    } catch (err) {
      console.error('Stream search error:', err);
      return c.json({ error: 'Failed to search streams', streams: [] }, 500);
    }
  });

  // Get TMDB details with external IDs (IMDb)
  app.get('/api/tmdb/details/:id/:type', async (c) => {
    try {
      const id = c.req.param('id');
      const type = c.req.param('type');
      if (!id || !type) {
        return c.json({ error: 'Missing id or type' }, 400);
      }

      const TMDB_KEY = process.env.TMDB_API_KEY;
      if (!TMDB_KEY) {
        return c.json({ error: 'TMDB not configured' }, 500);
      }

      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${id}/external_ids?api_key=${TMDB_KEY}`
      );
      if (!res.ok) {
        console.error('TMDB API error:', res.status, res.statusText);
        return c.json({ error: 'Failed to fetch TMDB details' }, res.status);
      }
      const data = await res.json();
      return c.json(data);
    } catch (err) {
      console.error('TMDB details error:', err);
      return c.json({ error: 'Failed to fetch details' }, 500);
    }
  });

  // TMDB search endpoint
  app.get('/api/tmdb/search', async (c) => {
    try {
      const query = c.req.query('q');
      if (!query) {
        return c.json({ error: 'Missing search query' }, 400);
      }

      const TMDB_KEY = process.env.TMDB_API_KEY;
      if (!TMDB_KEY) {
        console.error('TMDB_API_KEY not set');
        return c.json({ error: 'TMDB not configured' }, 500);
      }

      const res = await fetch(
        `https://api.themoviedb.org/3/search/multi?api_key=${TMDB_KEY}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`
      );

      if (!res.ok) {
        return c.json({ error: 'TMDB search failed' }, 500);
      }

      const data = await res.json();
      return c.json(data);
    } catch (err) {
      console.error('TMDB search error:', err);
      return c.json({ error: 'Search failed' }, 500);
    }
  });


  // Tell the player what a Pengu URL really serves (HTML page, video file, HLS, audio/download)
  app.get('/api/resolve', async (c) => {
    const url = c.req.query('url');
    if (!url) return c.json({ error: 'url required' }, 400);
    try {
      const info = await resolveMedia(url);
      c.header('Cache-Control', 'private, max-age=60');
      return c.json(info);
    } catch (err) {
      if (err instanceof ResolveError) {
        return c.json({ error: err.message }, err.status as 400 | 403 | 502);
      }
      console.error('Resolve error:', err);
      return c.json({ error: 'Could not resolve URL' }, 502);
    }
  });

  // Streaming range proxy. It forwards the upstream body instead of buffering the
  // entire movie in memory, and blocks local/private network targets.
  const isPrivateAddress = (address: string): boolean => {
    const value = address.toLowerCase().split('%')[0];

    if (isIP(value) === 4) {
      const parts = value.split('.').map(Number);
      const [a, b] = parts;
      return (
        a === 0 || a === 10 || a === 127 || a >= 224 ||
        (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 192 && b === 0) ||
        (a === 192 && b === 2) ||
        (a === 198 && (b === 18 || b === 19 || b === 51)) ||
        (a === 203 && b === 0)
      );
    }

    if (isIP(value) === 6) {
      if (value.startsWith('::ffff:')) {
        const mapped = value.slice(7);
        return isIP(mapped) === 4 ? isPrivateAddress(mapped) : true;
      }
      // Only globally routable IPv6 unicast (2000::/3) is accepted.
      return !(value.startsWith('2') || value.startsWith('3')) ||
        value.startsWith('2001:db8:');
    }

    return true;
  };

  const assertPublicHttpUrl = async (value: string): Promise<URL> => {
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error('Invalid stream URL');
    }

    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      parsed.username || parsed.password ||
      (parsed.port && parsed.port !== '80' && parsed.port !== '443')
    ) {
      throw new Error('Only public HTTP(S) stream URLs are allowed');
    }

    const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (
      !hostname ||
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal')
    ) {
      throw new Error('Private network destinations are not allowed');
    }

    const ipVersion = isIP(hostname);
    const addresses = ipVersion
      ? [{ address: hostname }]
      : await lookup(hostname, { all: true, verbatim: true });

    if (!addresses.length || addresses.some(item => isPrivateAddress(item.address))) {
      throw new Error('Private network destinations are not allowed');
    }

    return parsed;
  };

  app.get('/api/video', async (c) => {
    try {
      const rawUrl = c.req.query('url');
      const range = c.req.header('range');

      if (!rawUrl) return c.json({ error: 'URL required' }, 400);
      if (range && !/^bytes=\d*-\d*$/.test(range)) {
        return c.json({ error: 'Only a single byte range is supported' }, 400);
      }

      let target = await assertPublicHttpUrl(rawUrl);
      let upstream: Response | null = null;

      for (let redirects = 0; redirects <= 5; redirects += 1) {
        upstream = await fetch(target.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(30000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; StreamFinder/1.0)',
            'Accept': '*/*',
            ...(range ? { Range: range } : {})
          }
        });

        if (upstream.status < 300 || upstream.status >= 400) break;

        const location = upstream.headers.get('location');
        if (!location || redirects === 5) {
          return c.json({ error: 'The stream redirected too many times' }, 502);
        }

        await upstream.body?.cancel();
        target = await assertPublicHttpUrl(new URL(location, target).toString());
      }

      if (!upstream) return c.json({ error: 'Stream source did not respond' }, 502);

      // A range-aware client must not accidentally receive a full multi-GB file
      // when an upstream server ignores the Range header.
      if (range && upstream.status === 200) {
        await upstream.body?.cancel();
        return c.json({ error: 'This stream source does not support byte-range requests' }, 502);
      }

      const headers = new Headers();
      for (const name of [
        'content-type',
        'content-length',
        'content-range',
        'accept-ranges',
        'etag',
        'last-modified'
      ]) {
        const value = upstream.headers.get(name);
        if (value) headers.set(name, value);
      }

      if (!headers.has('content-type')) {
        headers.set('content-type', 'application/octet-stream');
      }
      if (upstream.status === 206 && !headers.has('accept-ranges')) {
        headers.set('accept-ranges', 'bytes');
      }

      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
      headers.set('Cache-Control', 'no-store');

      return new Response(upstream.body, {
        status: upstream.status,
        headers
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Video proxy failed';
      console.error('Video proxy error:', message);
      return c.json({ error: message }, 502);
    }
  });

  return app;
}

export default createApp();
