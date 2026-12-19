import { createVylaRouter } from '../../api/vyla-routes';

const router = createVylaRouter();

export const handler = async (event: any) => {
  try {
    const path = (event.path || '/').replace(
      /^\/\.netlify\/functions\/vyla/,
      ''
    ) || '/';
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

    const request = new Request(`${protocol}://${host}${path}${query}`, {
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
