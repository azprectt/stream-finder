import { Hono } from 'hono';
import vyla from '../../api/vyla';

const app = new Hono();

app.get('/status', (c) => c.json(vyla.status()));

app.get('/sources', (c) => {
  const dedicatedParam = c.req.query('dedicated');
  const dedicated = dedicatedParam === 'true'
    ? true
    : dedicatedParam === 'false'
      ? false
      : null;

  return c.json({
    sources: vyla.getSources(dedicated),
    success: true
  });
});

app.get('/download-sources', (c) => c.json({
  sources: vyla.getDownloadSources(),
  success: true
}));

app.get('/embeds', (c) => {
  const adsParam = c.req.query('ads');
  const options = adsParam === undefined
    ? undefined
    : { ads: adsParam === 'true' };

  return c.json({
    embeds: vyla.getEmbeds(options),
    success: true
  });
});

app.get('/embed-urls/:id', (c) => {
  const id = c.req.param('id');
  const seasonValue = c.req.query('season');
  const episodeValue = c.req.query('episode');
  const season = seasonValue ? Number(seasonValue) : null;
  const episode = episodeValue ? Number(episodeValue) : null;

  if (!id || (seasonValue && (!Number.isInteger(season) || season! < 1)) ||
      (episodeValue && (!Number.isInteger(episode) || episode! < 1))) {
    return c.json({ error: 'Invalid media or episode ID.' }, 400);
  }

  return c.json({
    embeds: vyla.getEmbedUrls(id, season, episode),
    success: true
  });
});

app.get('/embed-url/:key/:id', (c) => {
  try {
    const url = vyla.getEmbedUrl(
      c.req.param('key'),
      c.req.param('id'),
      c.req.query('season') ? Number(c.req.query('season')) : null,
      c.req.query('episode') ? Number(c.req.query('episode')) : null
    );

    if (!url) return c.json({ error: 'No matching embed template.' }, 404);
    return c.json({ url, success: true });
  } catch {
    return c.json({ error: 'Unknown embed key.' }, 404);
  }
});

app.get('/subtitles/:id', async (c) => {
  const result = await vyla.getSubtitles(
    c.req.param('id'),
    c.req.query('season') ? Number(c.req.query('season')) : null,
    c.req.query('episode') ? Number(c.req.query('episode')) : null
  );
  return c.json(result);
});

app.get('/stream/:key/:id', async (c) => {
  const result = await vyla.getStream(c.req.param('key'), c.req.param('id'));
  return c.json(result, 403);
});

app.get('/download/:key/:id', async (c) => {
  const result = await vyla.getDownload(c.req.param('key'), c.req.param('id'));
  return c.json(result, 403);
});

app.get('/health', async (c) => c.json(await vyla.probeAllSources()));

export const handler = async (event: any) => {
  try {
    const path = (event.path || '/').replace(/^\/\.netlify\/functions\/vyla/, '') || '/';
    const query = event.rawQuery ? `?${event.rawQuery}` : '';
    const host = event.headers?.['x-forwarded-host'] || event.headers?.host || 'localhost';
    const protocol = event.headers?.['x-forwarded-proto'] || 'https';
    const request = new Request(`${protocol}://${host}${path}${query}`, {
      method: event.httpMethod || 'GET',
      headers: new Headers(event.headers || {})
    });

    const response = await app.fetch(request);
    return {
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: await response.text()
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: error?.message || 'Vyla function failed.' })
    };
  }
};
