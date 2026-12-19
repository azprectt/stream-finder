import { createVylaRouter } from './vyla-routes';

const router = createVylaRouter();

export const handler = async (event: any) => {
  try {
    const rawPath = event.path || '/';
    // Netlify may expose either the rewritten function path or the original
    // public redirect path. Normalize both to the Hono router's route paths.
    const path = rawPath.replace(
      /^\/(?:\.netlify\/functions\/vyla|api\/vyla)(?=\/|$)/,
      ''
    ) || '/';
    const routePath = path === '/' ? '/status' : path;
    const query = event.rawQuery ? `?${event.rawQuery}` : '';
    const host = event.headers?.['x-forwarded-host'] || event.headers?.host || 'localhost';
    const protocol = event.headers?.['x-forwarded-proto'] || 'https';
    const method = event.httpMethod || 'GET';
    const headers = new Headers(event.headers || {});

    let body: string | undefined;
    if (event.body) {
      body = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : event.body;
    }

    const request = new Request(`${protocol}://${host}${routePath}${query}`, {
      method,
      headers,
      ...(body && method !== 'GET' && method !== 'HEAD' ? { body } : {})
    });
    const response = await router.fetch(request);

    return {
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: await response.text()
    };
  } catch (error: any) {
    console.error('[Vyla function]', error);
    return {
      statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        success: false,
        error: error?.message || 'Vyla function failed.'
      })
    };
  }
};
