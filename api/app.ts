import { Hono } from 'hono';

interface StreamResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function createApp() {
  const app = new Hono();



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
        process.env.MANIFEST_URL_1 || 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D',
        process.env.MANIFEST_URL_2 || 'https://cncverse.dpdns.org/u/p_aea9adv2j73xlu',
        process.env.MANIFEST_URL_3 || 'https://st.111477.xyz/config/aHR0cHM6Ly9hLjExMTQ3Ny54eXov',
        process.env.MANIFEST_URL_4 || 'https://hdhub.thevolecitor.qzz.io/eyJ0b3Jib3giOiJ1bnNldCIsInF1YWxpdGllcyI6IjIxNjBwLDEwODBwLDcyMHAiLCJzb3J0IjoiZGVzYyIsImNhdGFsb2dzIjoiIn0'
      ];
      return c.json({ urls: MANIFEST_URLS, success: true });
    } catch (err) {
      console.error('Manifest error:', err);
      return c.json({ error: 'Failed to load streams' }, 500);
    }
  });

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

      let endpoint = `/stream/movie/${id}.json`;
      if (type === 'series') {
        endpoint = `/stream/series/${id}:${season}:${episode}.json`;
      }

      const MANIFEST_URLS = [
        process.env.MANIFEST_URL_1 || 'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D',
        process.env.MANIFEST_URL_2 || 'https://cncverse.dpdns.org/u/p_aea9adv2j73xlu',
        process.env.MANIFEST_URL_3 || 'https://st.111477.xyz/config/aHR0cHM6Ly9hLjExMTQ3Ny54eXov',
        process.env.MANIFEST_URL_4 || 'https://hdhub.thevolecitor.qzz.io/eyJ0b3Jib3giOiJ1bnNldCIsInF1YWxpdGllcyI6IjIxNjBwLDEwODBwLDcyMHAiLCJzb3J0IjoiZGVzYyIsImNhdGFsb2dzIjoiIn0'
      ];

      // Try all APIs in parallel from backend
      const promises = MANIFEST_URLS.map(url =>
        fetch(`${url}${endpoint}`)
          .then(r => r.ok ? r.json() : null)
          .then(data => data?.streams || [])
          .catch(err => {
            console.error(`Error fetching from ${url}:`, err);
            return [];
          })
      );

      const results = await Promise.all(promises);
      const allStreams = results.flat();

      // Deduplicate by URL
      const seen = new Set<string>();
      const deduped = allStreams.filter(stream => {
        const url = stream.url || stream.externalUrl || '';
        if (seen.has(url)) return false;
        if (url) seen.add(url);
        return true;
      });

      return c.json({ streams: deduped, success: true });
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

  return app;
}

export default createApp();
