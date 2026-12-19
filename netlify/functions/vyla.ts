import { Hono } from 'hono';
import vyla, { parseOptionalPositiveInt } from '../../api/vyla';

const app = new Hono();

app.onError((error: any, c) => {
  const status = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
  return c.json({ error: error?.message || 'Vyla request failed.' }, status);
});

const episodeArgs = (c: any) => ({
  season: parseOptionalPositiveInt(c.req.query('season')),
  episode: parseOptionalPositiveInt(c.req.query('episode'))
});

app.get('/status', c => c.json(vyla.status()));

app.get('/sources', c => {
  const value = c.req.query('dedicated');
  const dedicated = value === 'true' ? true : value === 'false' ? false : null;
  return c.json({ sources: vyla.getSources(dedicated), success: true });
});

app.get('/download-sources', c => c.json({
  sources: vyla.getDownloadSources(),
  success: true
}));

app.get('/embeds', c => {
  const value = c.req.query('ads');
  const options = value === undefined ? undefined : { ads: value === 'true' };
  return c.json({ embeds: vyla.getEmbeds(options), success: true });
});

app.get('/embed-urls/:id', c => {
  const { season, episode } = episodeArgs(c);
  return c.json({
    embeds: vyla.getEmbedUrls(c.req.param('id'), season, episode),
    success: true
  });
});

app.get('/embed-url/:key/:id', c => {
  const { season, episode } = episodeArgs(c);
  const url = vyla.getEmbedUrl(
    c.req.param('key'),
    c.req.param('id'),
    season,
    episode
  );

  if (!url) return c.json({ error: 'No matching embed template.' }, 404);
  return c.json({ url, success: true });
});

app.get('/subtitles/:id', async c => {
  const { season, episode } = episodeArgs(c);
  return c.json({
    subtitles: await vyla.getSubtitles(c.req.param('id'), season, episode),
    success: true
  });
});

app.get('/stream/:key/:id', async c => {
  const { season, episode } = episodeArgs(c);
  const stream = await vyla.getStream(
    c.req.param('key'),
    c.req.param('id'),
    season,
    episode
  );

  return c.json({ stream, success: true });
});

app.get('/download/:key/:id', async c => {
  const { season, episode } = episodeArgs(c);
  const downloads = await vyla.getDownload(
    c.req.param('key'),
    c.req.param('id'),
    season,
    episode
  );

  return c.json({ downloads, success: true });
});

app.get('/downloads/:id', async c => {
  const { season, episode } = episodeArgs(c);
  const source = c.req.query('source') || undefined;

  const downloads = await vyla.getDownloads(
    c.req.param('id'),
    season,
    episode,
    source ? { source } : undefined
  );

  return c.json({ downloads, success: true });
});

app.get('/health/:key', async c => {
  return c.json(await vyla.probeSource(c.req.param('key')));
});

app.get('/health', async c => {
  return c.json(await vyla.probeAllSources());
});

export const handler = async (event: any) => {
  try {
    const path = (event.path || '/').replace(
      /^\/\.netlify\/functions\/vyla/,
      ''
    ) || '/';

    const query = event.rawQuery ? `?${event.rawQuery}` : '';
    const host =
      event.headers?.['x-forwarded-host'] ||
      event.headers?.host ||
      'localhost';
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
      statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: error?.message || 'Vyla function failed.'
      })
    };
  }
};
