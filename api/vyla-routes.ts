import { Hono } from 'hono';
import vyla, { parseOptionalPositiveInt } from './vyla';

const idPattern = /^(?:tt\d{5,12}|\d{1,16})$/;
const sourceKeyPattern = /^[a-zA-Z0-9_-]{1,80}$/;

type MediaType = 'movie' | 'series';

function parseMediaType(value: string | undefined): MediaType {
  if (value === 'movie' || value === undefined || value === '') return 'movie';
  if (value === 'series' || value === 'tv') return 'series';
  throw Object.assign(new Error('type must be movie or series.'), { statusCode: 400 });
}

function episodeArgs(c: any) {
  const season = parseOptionalPositiveInt(c.req.query('season'));
  const episode = parseOptionalPositiveInt(c.req.query('episode'));
  const mediaType = parseMediaType(c.req.query('type') || c.req.query('mediaType'));

  if (mediaType === 'series' && (!season || !episode)) {
    throw Object.assign(
      new Error('TV requests require positive season and episode values.'),
      { statusCode: 400 }
    );
  }

  return { season, episode, mediaType };
}

function requireId(id: string) {
  if (!idPattern.test(id)) {
    throw Object.assign(new Error('A valid TMDB numeric ID or IMDb tt ID is required.'), {
      statusCode: 400
    });
  }
  return id;
}

function adsOption(value: string | undefined) {
  if (value === undefined || value === 'all') return undefined;
  if (value === 'true') return { ads: true };
  if (value === 'false') return { ads: false };
  throw Object.assign(new Error('ads must be true, false, or all.'), { statusCode: 400 });
}

export function createVylaRouter() {
  const router = new Hono();

  router.onError((error: any, c) => {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 502;
    console.error('[Vyla API]', error);
    return c.json({ success: false, error: error?.message || 'Vyla request failed.' }, status);
  });

  router.get('/status', (c) => c.json({ ...vyla.status(), success: true }));

  router.get('/sources', (c) => {
    const value = c.req.query('dedicated');
    const dedicated = value === 'true' ? true : value === 'false' ? false : null;
    if (value !== undefined && !['true', 'false', 'all'].includes(value)) {
      return c.json({ success: false, error: 'dedicated must be true, false, or all.' }, 400);
    }
    return c.json({ sources: vyla.getSources(dedicated), success: true });
  });

  router.get('/download-sources', (c) => c.json({
    sources: vyla.getDownloadSources(),
    success: true
  }));

  router.get('/embeds', (c) => {
    const options = adsOption(c.req.query('ads'));
    return c.json({ embeds: vyla.getEmbeds(options), success: true });
  });

  router.get('/embed-urls/:id', async (c) => {
    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const embeds = await vyla.getEmbedUrls(
      id,
      season,
      episode,
      adsOption(c.req.query('ads')),
      mediaType
    );
    return c.json({ embeds, success: true });
  });

  router.get('/embed-url/:key/:id', async (c) => {
    const key = c.req.param('key');
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: 'Invalid embed key.' }, 400);

    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const url = await vyla.getEmbedUrl(key, id, season, episode, mediaType);
    if (!url) return c.json({ success: false, error: 'No matching embed template.' }, 404);
    return c.json({ url, success: true });
  });

  router.get('/resolve/:id', async (c) => {
    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const result = await vyla.resolveAllStreams(id, season, episode, mediaType);
    return c.json({ ...result, mediaType, success: true });
  });

  router.get('/stream/:key/:id', async (c) => {
    const key = c.req.param('key');
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: 'Invalid source key.' }, 400);

    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const stream = await vyla.getStream(key, id, season, episode, undefined, mediaType);
    return c.json({ stream, success: true });
  });

  router.get('/subtitles/:id', async (c) => {
    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const subtitles = await vyla.getSubtitles(id, season, episode, mediaType);
    return c.json({ subtitles, success: true });
  });

  router.get('/downloads/:id', async (c) => {
    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const source = c.req.query('source');
    if (source && !sourceKeyPattern.test(source)) {
      return c.json({ success: false, error: 'Invalid download source key.' }, 400);
    }
    const downloads = await vyla.getDownloads(
      id,
      season,
      episode,
      source ? { source } : undefined,
      mediaType
    );
    return c.json({ downloads, success: true });
  });

  router.get('/download/:key/:id', async (c) => {
    const key = c.req.param('key');
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: 'Invalid download source key.' }, 400);

    const id = requireId(c.req.param('id'));
    const { season, episode, mediaType } = episodeArgs(c);
    const downloads = await vyla.getDownload(key, id, season, episode, undefined, mediaType);
    return c.json({ downloads, success: true });
  });

  router.get('/health/:key', async (c) => {
    const key = c.req.param('key');
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: 'Invalid source key.' }, 400);
    return c.json({ ...(await vyla.probeSource(key)), success: true });
  });

  router.get('/health', async (c) => c.json({
    health: await vyla.probeAllSources(),
    success: true
  }));

  return router;
}
