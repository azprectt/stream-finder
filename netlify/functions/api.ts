import { createApp } from '../../api/app';

export const handler = async (event: any) => {
  try {
    const app = createApp();
    const eventPath = event.path || '/';
    const functionPrefix = '/.netlify/functions/api';
    const path = eventPath.startsWith(functionPrefix)
      ? `/api${eventPath.slice(functionPrefix.length) || ''}`
      : eventPath;
    const method = event.httpMethod || 'GET';
    const headers = new Headers(event.headers || {});
    
    const protocol = event.headers['x-forwarded-proto'] || 'https';
    const host = event.headers['x-forwarded-host'] || event.headers['host'];
    // Netlify's v1 event shape commonly supplies queryStringParameters rather
    // than rawQuery. Preserve the query string or /api/resolve and /api/hls
    // receive no URL and the player can remain stuck checking the stream.
    const queryValues = event.multiValueQueryStringParameters || event.queryStringParameters || {};
    const encodedQuery = event.rawQuery ||
      Object.entries(queryValues).flatMap(([key, value]: [string, any]) =>
        (Array.isArray(value) ? value : [value]).map(item =>
          `${encodeURIComponent(key)}=${encodeURIComponent(String(item ?? ''))}`
        )
      ).join('&');
    const queryString = encodedQuery ? `?${encodedQuery}` : '';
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
      /(?:json|javascript|xml|mpegurl|x-www-form-urlencoded)/i.test(contentType);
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
