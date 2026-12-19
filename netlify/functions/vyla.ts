
import { Hono } from 'hono';
import vyla from '../../api/vyla';

const app = new Hono();

app.onError((error: any, c) => {
  const status = Number.isInteger(error?.statusCode)
    ? error.statusCode
    : 500;

  return c.json({
    error: error?.message || 'Vyla request failed.',
    ...(error?.feature ? { feature: error.feature } : {})
  }, status);
});

app.get('/status', c => {
  return c.json(vyla.status());
});

app.get('/sources', c => {
  const value = c.req.query('dedicated');

  const dedicated =
    value === 'true' ? true :
    value === 'false' ? false :
    null;

  return c.json({
    sources: vyla.getSources(dedicated),
    success: true
  });
});

app.get('/download-sources', c => {
  return c.json({
    sources: vyla.getDownloadSources(),
    success: true
  });
});

app.get('/embeds', c => {
  const value = c.req.query('ads');

  const options = value === undefined
    ? undefined
    : { ads: value === 'true' };

  return c.json({
    embeds: vyla.getEmbeds(options),
    success: true
  });
});

app.get('/embed-urls/:id', c => {
  const id = c.req.param('id');
  const s = c.req.query('season');
  const e = c.req.query('episode');

  const season = s ? Number(s) : null;
  const episode = e ? Number(e) : null;

  if (
    !id ||
    (s && (!Number.isInteger(season) || season! < 1)) ||
    (e && (!Number.isInteger(episode) || episode! < 1))
  ) {
    return c.json({
      error: 'Invalid media or episode ID.'
    }, 400);
  }

  return c.json({
    embeds: vyla.getEmbedUrls(id, season, episode),
    success: true
  });
});

app.get('/embed-url/:key/:id', c => {
  const result = vyla.getEmbedUrl(
    c.req.param('key'),
    c.req.param('id'),
    c.req.query('season')
      ? Number(c.req.query('season'))
      : null,
    c.req.query('episode')
      ? Number(c.req.query('episode'))
      : null
  );

  if (!result) {
    return c.json({
      error: 'No matching embed template.'
    }, 404);
  }

  return c.json({
    url: result,
    success: true
  });
});

app.get('/subtitles/:id', async c => {
  const result = await vyla.getSubtitles(
    c.req.param('id'),
    c.req.query('season')
      ? Number(c.req.query('season'))
      : null,
    c.req.query('episode')
      ? Number(c.req.query('episode'))
      : null
  );

  return c.json({
    subtitles: result,
    success: true
  });
});

app.get('/stream/:key/:id', async c => {
  const result = await vyla.getStream(
    c.req.param('key'),
    c.req.param('id')
  );

  return c.json({
    stream: result,
    success: true
  });
});

app.get('/download/:key/:id', async c => {
  const result = await vyla.getDownload(
    c.req.param('key'),
    c.req.param('id')
  );

  return c.json({
    download: result,
    success: true
  });
});

app.get('/health', async c => {
  return c.json(await vyla.probeAllSources());
});

export const handler = async (event: any) => {
  try {
    const path = (
      event.path || '/'
    ).replace(
      /^\/\.netlify\/functions\/vyla/,
      ''
    ) || '/';

    const query = event.rawQuery
      ? `?${event.rawQuery}`
      : '';

    const host =
      event.headers?.['x-forwarded-host'] ||
      event.headers?.host ||
      'localhost';

    const protocol =
      event.headers?.['x-forwarded-proto'] ||
      'https';

    const request = new Request(
      `${protocol}://${host}${path}${query}`,
      {
        method: event.httpMethod || 'GET',
        headers: new Headers(event.headers || {})
      }
    );

    const response = await app.fetch(request);

    return {
      statusCode: response.status,
      headers: Object.fromEntries(
        response.headers.entries()
      ),
      body: await response.text()
    };
  } catch (error: any) {
    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        error: error?.message || 'Vyla function failed.'
      })
    };
  }
};
