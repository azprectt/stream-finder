import { Hono } from 'hono';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { resolveMedia, ResolveError } from './resolve';
import { tvCatalogIds, addonCatalogEntries, flixnestCatalogEntries, metasToChannels, pickStream, pickStreams, isBlockedUrl } from './pengu';

interface StreamResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

export function createApp() {
  const app = new Hono();

  const manifestBase = (value?: string) => {
    const manifestUrl = value?.trim();
    if (!manifestUrl) return null;
    return manifestUrl
      .replace(/\/manifest\.json(?:\?.*)?$/i, '')
      .replace(/\/+$/, '');
  };
  // Accept either the complete manifest.json URL or its addon base URL.
  // This manifest-backed stream lookup is kept separate from Vyla SDK configuration.
  const penguBase = () => manifestBase(process.env.MANIFEST_URL_1);
  const cncverseBase = () => manifestBase(process.env.MANIFEST_URL_2);
  const highflyBase = () => manifestBase(process.env.MANIFEST_URL_5);
  const flixnestBase = () => manifestBase(process.env.MANIFEST_URL_6);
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
  // Pengu uses its normal TV catalogs. Highfly is more permissive:
  // try every catalog type and do not discard catalogs marked as requiring extras.
  const loadTvAddonChannels = async (base: string | null, provider: 'pengu' | 'highfly' | 'flixnest') => {
    if (!base) return [];
    try {
      const manifestRes = await fetch(`${base}/manifest.json`, { signal: AbortSignal.timeout(10000) });
      if (!manifestRes.ok) return [];

      const manifest = await manifestRes.json();
      const catalogEntries = provider === 'flixnest'
        ? flixnestCatalogEntries(manifest)
        : provider === 'highfly'
          ? addonCatalogEntries(manifest)
          : tvCatalogIds(manifest).map((id) => ({ type: 'tv', id }));

      const catalogs = await Promise.all(
        catalogEntries.map(({ type, id, extraParams }) => {
          const query = new URLSearchParams(extraParams).toString();
          const catalogUrl = `${base}/catalog/${encodeURIComponent(type)}/${encodeURIComponent(id)}.json${query ? `?${query}` : ''}`;
          return fetch(catalogUrl, {
            signal: AbortSignal.timeout(10000)
          })
            .then((response) => response.ok ? response.json() : null)
            .catch(() => null);
        })
      );

      const channels = catalogEntries.flatMap((entry, index) =>
        metasToChannels(catalogs[index], entry.type)
      );

      // Preserve all Highfly catalog entries; Pengu keeps its existing ID deduplication.
      const result = provider === 'pengu'
        ? channels.filter((channel, index, all) =>
            all.findIndex((item) => item.id === channel.id) === index
          )
        : provider === 'flixnest'
          ? channels.filter((channel, index, all) =>
              all.findIndex((item) =>
                item.id === channel.id && item.catalogType === channel.catalogType
              ) === index
            )
          : channels;

      return result.map((channel) => ({ ...channel, source: provider }));
    } catch (err) {
      console.warn(`${provider} TV catalog request failed:`, err);
      return [];
    }
  };

  app.get('/api/tv/channels', async (c) => {
    const [penguChannels, highflyChannels, flixnestChannels] = await Promise.all([
      loadTvAddonChannels(penguBase(), 'pengu'),
      loadTvAddonChannels(highflyBase(), 'highfly'),
      loadTvAddonChannels(flixnestBase(), 'flixnest')
    ]);
    const channels = [...penguChannels, ...highflyChannels, ...flixnestChannels];
    const success = Boolean(penguBase() || highflyBase() || flixnestBase());
    return c.json({ channels, success });
  });

  // Resolve a channel/event through its original addon catalog type.
  app.get('/api/tv/stream', async (c) => {
    const id = c.req.query('id');
    const source = c.req.query('source') || 'pengu';
    const requestedType = c.req.query('type') || 'tv';
    const catalogType = /^[a-z0-9_-]{1,40}$/i.test(requestedType) ? requestedType : null;
    if (!id || !/^[^\s/?#\\]{1,200}$/.test(id) || !catalogType) {
      return c.json({ error: 'Invalid channel id or catalog type' }, 400);
    }

    const base = source === 'highfly'
      ? highflyBase()
      : source === 'flixnest'
        ? flixnestBase()
        : source === 'pengu'
          ? penguBase()
          : null;
    if (!base) return c.json({ error: 'Unknown or unconfigured TV source' }, 400);

    try {
      const res = await fetch(`${base}/stream/${encodeURIComponent(catalogType)}/${encodeURIComponent(id)}.json`, {
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) return c.json({ error: 'No stream for that channel' }, 404);
      const streamData = await res.json();
      if (source === 'flixnest' || source === 'pengu') {
        const streams = pickStreams(streamData);
        if (streams.length === 0) return c.json({ error: 'No playable stream for that channel' }, 404);
        // Keep the preferred stream at the top level and expose provider alternatives.
        return c.json({ ...streams[0], streams, success: true });
      }

      const stream = pickStream(streamData);
      if (!stream) return c.json({ error: 'No playable stream for that channel' }, 404);
      return c.json({ ...stream, success: true });
    } catch (err) {
      console.error(`${source} TV stream error:`, err);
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
      sources: [
        ...(penguBase() ? ['Pengu'] : []),
        ...(cncverseBase() ? ['CNCVerse'] : []),
        ...(highflyBase() ? ['Highfly Sports'] : []),
        ...(flixnestBase() ? ['FlixNest'] : [])
      ],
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

  async function getTmdbToImdbId(tmdbId: string, type: string): Promise<string | null> {
    try {
      const tmdbKey = process.env.TMDB_API_KEY;
      if (!tmdbKey) return null;
      const mediaPath = type === 'series' ? 'tv' : 'movie';
      const response = await fetch(
        `https://api.themoviedb.org/3/${mediaPath}/${encodeURIComponent(tmdbId)}/external_ids?api_key=${encodeURIComponent(tmdbKey)}`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (!response.ok) return null;
      const data = await response.json();
      return typeof data.imdb_id === 'string' && /^tt\d+$/.test(data.imdb_id)
        ? data.imdb_id
        : null;
    } catch (err) {
      console.warn('TMDB-to-IMDb lookup failed for manifest lookup:', err);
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
      const isTmdbId = /^\d+$/.test(id);
      const tmdbId = isTmdbId ? id : await getImdbToTmdbId(id, type);
      const manifestImdbId = isTmdbId ? await getTmdbToImdbId(id, type) : id;

      const manifestSources = [
        { name: 'Pengu', baseUrl: penguBase() },
        { name: 'CNCVerse', baseUrl: cncverseBase() }
      ].filter((source): source is { name: string; baseUrl: string } => Boolean(source.baseUrl));

      const manifestId = manifestImdbId || id;
      const streamId = type === 'series'
        ? `${encodeURIComponent(manifestId)}:${encodeURIComponent(season)}:${encodeURIComponent(episode)}`
        : encodeURIComponent(manifestId);

      // Fetch both addons concurrently. One failing won't stop the other.
      const results = await Promise.all(
        manifestSources.map(async ({ name, baseUrl }) => {
          const fullUrl = `${baseUrl}/stream/${type}/${streamId}.json`;

          console.log(`Fetching ${name} streams from: ${fullUrl}`);

          try {
            const response = await fetch(fullUrl, {
              signal: AbortSignal.timeout(15000)
            });

            if (!response.ok) {
        const errorBody = await response.text();

        console.warn(`${name} response:`, {
        status: response.status,
        body: errorBody.slice(0, 500)
        });

        return [];
      }

            const data = await response.json();
            const streams = Array.isArray(data?.streams)
              ? data.streams
              : [];

            console.log(`${name} returned ${streams.length} streams`);

            return streams
              .map((stream: any) => {
                const streamUrl =
                  typeof stream?.url === 'string'
                    ? stream.url
                    : typeof stream?.externalUrl === 'string'
                      ? stream.externalUrl
                      : '';

                const isDirectMedia =
                  /\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|mp3|m4a|aac|ogg|oga|opus|flac|wav|ogv|mpeg|mpg|m2ts|mts|3gp|3g2|f4v|wmv|asf)(?:[?#]|$)/i.test(
                    streamUrl
                  );

                return {
                  ...stream,
                  ...(streamUrl ? { url: streamUrl } : {}),
                  source: name,
                  isIframe: stream.isIframe ?? !isDirectMedia
                };
              })
              .filter((stream: any) =>
                /^https?:\/\//i.test(stream.url || '')
              );
          } catch (err) {
            console.error(`${name} fetch failed:`, err);
            return [];
          }
        })
      );

      let allStreams: any[] = results.flat();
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

        if (/\.(m3u8|mp4|m4v|webm|mkv|mov|avi|ts|mp3|m4a|aac|ogg|oga|opus|flac|wav|ogv|mpeg|mpg|m2ts|mts|3gp|3g2|f4v|wmv|asf)(?:[?#]|$)/i.test(url)) {
          return true;
        }

       // Allow valid HTTP(S) streams returned by CNCVerse
      if (stream.source === 'CNCVerse') return true;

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

      const febboxToken = process.env.FEBBOX_TOKEN?.trim();

const cineSrcParams = new URLSearchParams({
  quality: '1080',
  autoplay: 'true'
});

if (febboxToken) {
  cineSrcParams.set('febbox', febboxToken);
}

const cineSrcUrl = type === 'series'
  ? `https://cinesrc.st/embed/tv/${tmdbId}?s=${season}&e=${episode}&${cineSrcParams.toString()}`
  : `https://cinesrc.st/embed/movie/${tmdbId}?${cineSrcParams.toString()}`;


const providerId = encodeURIComponent(id);
const tmdbProviderId = tmdbId ? encodeURIComponent(tmdbId) : '';

const providerStreams = [
  // Existing sources
  ...(tmdbProviderId ? [
    {
      title: 'CineSrc',
      name: 'CineSrc',
      url: cineSrcUrl,
      isIframe: true,
      type: 'iframe'
    },
    {
      title: 'FlaxMovies',
      name: 'FlaxMovies',
      url: type === 'series'
        ? `https://flaxmovies.xyz/embed/tv/${tmdbProviderId}/${season}/${episode}`
        : `https://flaxmovies.xyz/embed/movie/${tmdbProviderId}`,
      isIframe: true,
      type: 'iframe'
    },
    {
      title: 'VidCine',
      name: 'VidCine',
      url: type === 'series'
        ? `https://player.vidcine.net/embed/tv/${tmdbProviderId}/${season}/${episode}`
        : `https://player.vidcine.net/embed/movie/${tmdbProviderId}`,
      isIframe: true,
      type: 'iframe'
    },

    // New TMDB-based sources
    {
      title: 'Cinezo',
      name: 'Cinezo',
      url: type === 'series'
        ? `https://player.cinezo.live/embed/tv/${tmdbProviderId}/${season}/${episode}`
        : `https://player.cinezo.live/embed/movie/${tmdbProviderId}`,
      isIframe: true,
      type: 'iframe'
    },
    {
      title: 'Vidora',
      name: 'Vidora',
      url: type === 'series'
        ? `https://vidora.ac/tv/${tmdbProviderId}/${season}/${episode}`
        : `https://vidora.ac/movie/${tmdbProviderId}`,
      isIframe: true,
      type: 'iframe'
    }
  ] : []),

  // Sources accepting the original TMDB or IMDb ID
  {
    title: 'VidCore',
    name: 'VidCore',
    url: type === 'series'
      ? `https://vidcore.org/embed/tv/${tmdbProviderId}/${season}/${episode}`
      : `https://vidcore.org/embed/movie/${tmdbProviderId}`,
    isIframe: true,
    type: 'iframe'
  },
  {
    title: 'VidZen',
    name: 'VidZen',
    url: type === 'series'
      ? `https://vidzen.fun/tv/${tmdbProviderId}/${season}/${episode}`
      : `https://vidzen.fun/movie/${tmdbProviderId}`,
    isIframe: true,
    type: 'iframe'
  },
  {
    title: 'Nxsha',
    name: 'Nxsha',
    url: type === 'series'
      ? `https://web.nxsha.app/embed/tv/${providerId}/${season}/${episode}`
      : `https://web.nxsha.app/embed/movie/${providerId}`,
    isIframe: true,
    type: 'iframe'
  }
];


      return c.json({
        streams: [...providerStreams, ...sorted],
        success: true
      });
    } catch (err) {
      console.error('Stream search error:', err);
      return c.json({ error: 'Failed to search streams', streams: [] }, 500);
    }
  });

  // Popular and trending movies / TV for the Stream Finder homepage
  app.get('/api/tmdb/popular', async (c) => {
    try {
      const TMDB_KEY = process.env.TMDB_API_KEY;
      if (!TMDB_KEY) return c.json({ results: [] });

      const [movieResponse, tvResponse] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/movie/popular?api_key=${TMDB_KEY}&language=en-US&page=1`),
        fetch(`https://api.themoviedb.org/3/tv/popular?api_key=${TMDB_KEY}&language=en-US&page=1`)
      ]);

      if (!movieResponse.ok || !tvResponse.ok) {
        throw new Error('TMDB popular titles request failed');
      }

      const [movies, series] = await Promise.all([
        movieResponse.json(),
        tvResponse.json()
      ]);

      const results = [
        ...(movies.results || []).map((item: any) => ({ ...item, media_type: 'movie' })),
        ...(series.results || []).map((item: any) => ({ ...item, media_type: 'tv' }))
      ]
        .filter((item: any) => !!item.poster_path)
        .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
        .slice(0, 12);

      c.header('Cache-Control', 'public, max-age=900, s-maxage=900');
      return c.json({ results });
    } catch (err) {
      console.error('TMDB popular titles error:', err);
      return c.json({ results: [] }, 502);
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

  // AniList anime search endpoint. Anime IDs returned here are AniList media IDs.
  app.get('/api/anilist/search', async (c) => {
    try {
      const query = c.req.query('q')?.trim();
      if (!query) return c.json({ error: 'Missing search query', results: [] }, 400);

      const response = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          query: `query ($search: String!) {
            Page(page: 1, perPage: 6) {
              media(search: $search, type: ANIME, isAdult: false, sort: SEARCH_MATCH) {
                id
                title { english romaji native }
                coverImage { medium }
                startDate { year }
                format
                episodes
              }
            }
          }`,
          variables: { search: query }
        }),
        signal: AbortSignal.timeout(12000)
      });

      if (!response.ok) {
        console.error('AniList search failed:', response.status, response.statusText);
        return c.json({ error: 'AniList search failed', results: [] }, 502);
      }

      const data = await response.json();
      const results = data?.data?.Page?.media || [];
      c.header('Cache-Control', 'public, max-age=300, s-maxage=300');
      return c.json({ results });
    } catch (err) {
      console.error('AniList search error:', err);
      return c.json({ error: 'AniList search unavailable', results: [] }, 502);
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

  // Same-origin HLS proxy. Playlists are rewritten so every nested playlist,
  // audio track, encryption key, and media segment is fetched through this endpoint.
  // This avoids browser CORS failures from third-party segment CDNs.
  app.get('/api/hls', async (c) => {
    try {
      const encodedUrl = c.req.query('u');
      const rawUrl = encodedUrl
        ? Buffer.from(encodedUrl, 'base64url').toString('utf8')
        : c.req.query('url');
      const range = c.req.header('range');
      if (!rawUrl) return c.json({ error: 'URL required' }, 400);
      if (range && !/^bytes=\d*-\d*$/.test(range)) {
        return c.json({ error: 'Only a single byte range is supported' }, 400);
      }

      let target = await assertPublicHttpUrl(rawUrl);
      let upstream: Response | null = null;
      const visitedRedirects = new Set<string>([target.toString()]);
      const maxRedirects = 10;

      for (let redirects = 0; ; redirects += 1) {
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
        if (!location) {
          await upstream.body?.cancel();
          return c.json({ error: 'The HLS source returned a redirect without a Location header' }, 502);
        }
        if (redirects >= maxRedirects) {
          await upstream.body?.cancel();
          return c.json({ error: `The HLS resource exceeded the ${maxRedirects}-redirect limit` }, 502);
        }

        await upstream.body?.cancel();
        const nextTarget = await assertPublicHttpUrl(new URL(location, target).toString());
        const nextUrl = nextTarget.toString();
        if (visitedRedirects.has(nextUrl)) {
          return c.json({ error: 'The HLS source entered a redirect loop' }, 502);
        }

        visitedRedirects.add(nextUrl);
        target = nextTarget;
      }

      if (!upstream) return c.json({ error: 'HLS source did not respond' }, 502);

      const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
      const isPlaylist =
        /(?:\.m3u8?)(?:$)/i.test(target.pathname) ||
        upstreamType.includes('mpegurl');

      const headers = new Headers();
      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges');
      headers.set('Cache-Control', 'no-store');

      if (isPlaylist && upstream.ok) {
        const playlist = await upstream.text();
        const throughProxy = (value: string): string => {
          try {
            const resource = new URL(value, target);
            if (resource.protocol !== 'http:' && resource.protocol !== 'https:') return value;
            return `/api/hls?u=${Buffer.from(resource.toString(), 'utf8').toString('base64url')}`;
          } catch {
            return value;
          }
        };

        const rewritten = playlist.split(/(\r?\n)/).map((line) => {
          const trimmed = line.trim();
          if (!trimmed) return line;

          if (trimmed.startsWith('#')) {
            // HLS tags such as EXT-X-KEY and EXT-X-MAP carry resource URLs in URI attributes.
            return line.replace(/(\bURI=)(["'])(.*?)\2/gi, (_match, prefix, quote, uri) =>
              `${prefix}${quote}${throughProxy(uri)}${quote}`
            );
          }

          return line.replace(trimmed, throughProxy(trimmed));
        }).join('');

        headers.set('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
        return new Response(rewritten, { status: upstream.status, headers });
      }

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
      if (!headers.has('content-type')) headers.set('content-type', 'application/octet-stream');

      return new Response(upstream.body, { status: upstream.status, headers });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'HLS proxy failed';
      console.error('HLS proxy error:', message);
      return c.json({ error: message }, 502);
    }
  });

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
        // The 30s limit only covers waiting for response headers. A timeout signal would
        // also abort the body mid-stream, which cut off every long download.
        const headerTimeout = new AbortController();
        const headerTimer = setTimeout(() => headerTimeout.abort(), 30000);
        try {
          upstream = await fetch(target.toString(), {
            method: 'GET',
            redirect: 'manual',
            signal: headerTimeout.signal,
            headers: {
              'User-Agent': 'Mozilla/5.0 (compatible; StreamFinder/1.0)',
              'Accept': '*/*',
              ...(range ? { Range: range } : {})
            }
          });
        } finally {
          clearTimeout(headerTimer);
        }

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

      // ?download=1 turns the response into a file save instead of inline playback.
      if (c.req.query('download') === '1' && upstream.ok) {
        const requested = (c.req.query('filename') || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 150);
        const lastSegment = target.pathname.split('/').pop() || '';
        let fallback = 'download';
        try {
          fallback = decodeURIComponent(lastSegment) || fallback;
        } catch {
          fallback = lastSegment || fallback;
        }
        const filename = requested || fallback;
        const asciiName = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
        headers.set(
          'content-disposition',
          `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}`
        );
      }

      headers.set('Access-Control-Allow-Origin', '*');
      headers.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, Content-Disposition');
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
