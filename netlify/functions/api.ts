import { createApp } from '../../api/app';

export const handler = async (event: any) => {
  try {
    const app = createApp();
    const path = event.path || '/';
    const method = event.httpMethod || 'GET';
    const headers = new Headers(event.headers || {});
    
    const protocol = event.headers['x-forwarded-proto'] || 'https';
    const host = event.headers['x-forwarded-host'] || event.headers['host'];
    const queryString = event.rawQuery ? `?${event.rawQuery}` : '';
    const url = `${protocol}://${host}${path}${queryString}`;
    
    console.log('API request:', method, path, 'TMDB_KEY:', process.env.TMDB_API_KEY ? 'set' : 'NOT SET');
    
    let body = undefined;
    if (event.body) {
      body = event.isBase64Encoded 
        ? Buffer.from(event.body, 'base64').toString()
        : event.body;
    }

    const request = new Request(url, { method, headers, body });
    const response = await app.fetch(request);
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const isTextual =
      contentType.startsWith('text/') ||
      /(?:\\bjson\\b|javascript|xml|mpegurl|x-www-form-urlencoded)/i.test(contentType);
    const isBinary = !isTextual;
    const responseBody = isBinary
      ? Buffer.from(await response.arrayBuffer()).toString('base64')
      : await response.text();
    const responseHeaders: any = {};
    
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    return {
      statusCode: response.status,
      headers: responseHeaders,
      body: responseBody,
      ...(isBinary ? { isBase64Encoded: true } : {}),
    };
  } catch (err: any) {
    console.error('API error:', err.message, err.stack);
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
