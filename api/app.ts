import { Hono } from 'hono';

interface StreamResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function createApp() {
  const app = new Hono();



  // Live TV channels endpoint - query Pengu for all TV streams
  app.get('/api/tv/channels', async (c) => {
    try {
      const penguUrl = 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D';
      const res = await fetch(`${penguUrl}/stream/tv/live.json`);
      if (!res.ok) return c.json({ channels: [], success: false }, 200);
      
      const data = await res.json();
      const channels = (data.streams || []).map((s: any) => ({
        title: s.title || s.name || 'Live Channel',
        url: s.url || s.externalUrl,
        source: 'PenguPlay'
      }));
      return c.json({ channels, success: true });
    } catch (err) {
      console.error('TV channels error:', err);
      return c.json({ channels: [], success: false });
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
  app.get('/api/streams/manifest', async (c) => {
    try {
      const MANIFEST_URLS = [
        process.env.MANIFEST_URL_1 || 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D'
      ];
      return c.json({ urls: MANIFEST_URLS, success: true });
    } catch (err) {
      console.error('Manifest error:', err);
      return c.json({ error: 'Failed to load streams' }, 500);
    }
  });

  // Fetch TV channels catalog from Pengu - return as livestream channels
  app.get('/api/channels', async (c) => {
    try {
      const baseUrl = process.env.MANIFEST_URL_1 || 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D';
      const cleanBase = baseUrl.replace('/manifest.json', '');
      // Pengu has a catalog endpoint for TV content
      const catalogUrl = `${cleanBase}/catalog/tv/unknown.json`;
      
      const res = await fetch(catalogUrl, { signal: AbortSignal.timeout(10000) });
      if (!res.ok) {
        console.log('Pengu catalog fetch failed:', res.status);
        return c.json({ channels: [] });
      }
      
      const data = await res.json();
      // Convert catalog metas to channel format
      const channels = (data.metas || []).map((meta: any) => ({
        title: meta.name || meta.title || 'Channel',
        // Construct a Pengu stream URL for this TV content
        url: `${cleanBase}/stream/tv/${meta.id}.json`,
        id: meta.id,
        type: 'tv'
      }));
      
      return c.json({ channels });
    } catch (err) {
      console.error('Error fetching channels:', err);
      return c.json({ channels: [] });
    }
  });

  // Convert IMDb ID to TMDB ID
  async function getImdbToTmdbId(imdbId: string, type: string): Promise<string | null> {
    try {
      const tmdbKey = process.env.TMDB_API_KEY;
      if (!tmdbKey) return null;
      
      const endpoint = type === 'series' ? 'tv' : 'movie';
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
      const tmdbId = /^\d+$/.test(id)
      ? id
      : await getImdbToTmdbId(id, type);
      
      let endpoint = `/stream/movie/${id}.json`;
      if (type === 'series') {
        endpoint = `/stream/series/${id}:${season}:${episode}.json`;
      }

      const MANIFEST_URLS = [
        process.env.MANIFEST_URL_1 || 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D'
      ];

      // Try all APIs in parallel from backend with timeout
      const promises = MANIFEST_URLS.map(baseUrl => {
        // Stremio API: append /stream/{type}/{id}.json to base URL (remove /manifest.json if present)
        const cleanBase = baseUrl.replace('/manifest.json', '');
        const fullUrl = `${cleanBase}/stream/${type}/${id}${type === 'series' ? `:${season}:${episode}` : ''}.json`;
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
      let allStreams = results
        .filter(r => r.status === 'fulfilled')
        .map(r => r.value as unknown[])
        .flat();
      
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
        const url = stream.url || stream.externalUrl || '';
        const title = (stream.title || stream.name || '').toLowerCase();
        // Skip torrents and magnet links
        if (url.includes('torrent') || url.includes('magnet')) return false;
        // Prioritize iframe-based sources (work without CORS issues)
        if (url.includes('framextv') || url.includes('pengu.uk/play')) return true;
        // Allow m3u8 and mp4 (including from MovieBox/hakunaymatata)
        if (url.includes('.m3u8') || url.includes('.mp4')) {
          return true;
        }
        // Skip everything else that's just generic URLs without clear format
        return false;
      });

      // Deduplicate by URL and name, prioritize direct streams over iframe redirects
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
        },
        {
          title: 'Vidrift',
          name: 'Vidrift',
          url: `https://embed.vidrift.net/embed/tv/${tmdbId}/${season}/${episode}`,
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
        },
        {
          title: 'Vidrift',
          name: 'Vidrift',
          url: `https://embed.vidrift.net/embed/movie/${tmdbId}`,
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

  // TMDB details endpoint - get IMDb ID from TMDB ID
  app.get('/api/tmdb/details/:id/:type', async (c) => {
    try {
      const id = c.req.param('id');
      const type = c.req.param('type'); // 'movie' or 'tv'
      
      const TMDB_KEY = process.env.TMDB_API_KEY;
      if (!TMDB_KEY) {
        return c.json({ error: 'TMDB not configured' }, 500);
      }

      // Get external IDs (which includes IMDb ID)
      const res = await fetch(
        `https://api.themoviedb.org/3/${type}/${id}/external_ids?api_key=${TMDB_KEY}`
      );

      if (!res.ok) {
        return c.json({ error: 'Failed to fetch TMDB details' }, 500);
      }

      const data = await res.json();
      return c.json({ imdb_id: data.imdb_id, ...data });
    } catch (err) {
      console.error('TMDB details error:', err);
      return c.json({ error: 'Failed to fetch details' }, 500);
    }
  });


  // Video proxy with range request support
  const videoCache = new Map<string, { data: ArrayBuffer; ts: number }>();
  
  app.get('/api/video', async (c) => {
    try {
      const url = c.req.query('url');
      const range = c.req.header('range');
      
      if (!url) return c.json({ error: 'URL required' }, 400);

      const cacheKey = url;
      const cached = videoCache.get(cacheKey);
      const now = Date.now();
      
      // Cache for 10 minutes
      if (cached && now - cached.ts < 600000) {
        const data = cached.data;
        if (range) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0]);
          const end = parts[1] ? parseInt(parts[1]) : data.byteLength - 1;
          return c.body(data.slice(start, end + 1), 206, {
            'Content-Type': 'video/mp4',
            'Content-Length': String(end - start + 1),
            'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
            'Accept-Ranges': 'bytes',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'Content-Length, Content-Range'
          });
        }
        return c.body(data, 200, {
          'Content-Type': 'video/mp4',
          'Content-Length': String(data.byteLength),
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*'
        });
      }

      const agents = [
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'VLC/3.0.0',
        'ffmpeg'
      ];
      const ua = agents[Math.floor(Math.random() * agents.length)];

      const res = await fetch(url as string, {
        headers: {
          'User-Agent': ua,
          'Referer': url,
          'Range': range || 'bytes=0-',
          'Connection': 'keep-alive'
        }
      });

      if (!res.ok) return c.json({ error: `CDN error: ${res.status}` }, res.status);

      const buffer = await res.arrayBuffer();
      videoCache.set(cacheKey, { data: buffer, ts: now });

      const contentLength = buffer.byteLength;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0]) || 0;
        const end = parts[1] ? parseInt(parts[1]) : contentLength - 1;
        return c.body(buffer.slice(start, end + 1), 206, {
          'Content-Type': 'video/mp4',
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${contentLength}`,
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Expose-Headers': 'Content-Length, Content-Range'
        });
      }

      return c.body(buffer, 200, {
        'Content-Type': 'video/mp4',
        'Content-Length': String(contentLength),
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*'
      });
    } catch (err: any) {
      console.error('Video proxy error:', err);
      return c.json({ error: err.message }, 500);
    }
  });

  return app;
}

export default createApp();
