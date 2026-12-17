import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Finds out what a (Pengu) URL really serves by following its redirects on the server.
 * The player uses this to choose between <video>/HLS and an iframe: an iframe pointed at a
 * URL that redirects to a file (.flac, .mkv, Content-Disposition: attachment ...) makes the
 * browser download the file instead of playing it.
 */

export interface ResolveResult {
  finalUrl: string;
  status: number;
  contentType: string;
  isAttachment: boolean;
  contentLength: number | null;
  redirects: number;
}

export interface ResolveDeps {
  fetch: typeof fetch;
  lookup: (host: string) => Promise<{ address: string }[]>;
}

export class ResolveError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const defaultDeps: ResolveDeps = {
  fetch: (input, init) => fetch(input, init),
  lookup: (host) => dnsLookup(host, { all: true })
};

const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 8000;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** Only URLs that start on Pengu may be resolved, so this is not a general-purpose fetcher. */
export function isAllowedStart(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return host === 'pengu.uk' || host.endsWith('.pengu.uk');
}

export function isPrivateIp(ip: string): boolean {
  let v = ip.toLowerCase().replace(/^\[|\]$/g, '');

  // IPv4-mapped IPv6: ::ffff:127.0.0.1 or ::ffff:7f00:1
  const mappedDotted = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mappedDotted) v = mappedDotted[1];
  const mappedHex = v.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    v = `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
  }

  const family = isIP(v);
  if (family === 4) {
    const [a, b] = v.split('.').map(Number);
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    );
  }
  if (family === 6) {
    return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || /^fe[89ab]/.test(v);
  }
  return true; // not a valid IP: treat as unsafe
}

async function assertPublicHost(url: URL, deps: ResolveDeps): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ResolveError('Only http(s) URLs are allowed');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [{ address: host }] : await deps.lookup(host);
  if (addresses.length === 0 || addresses.some(a => isPrivateIp(a.address))) {
    throw new ResolveError('Blocked host', 403);
  }
}

async function request(url: URL, deps: ResolveDeps): Promise<Response> {
  const base = {
    redirect: 'manual' as const,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': UA }
  };

  let res: Response | null = null;
  try {
    res = await deps.fetch(url.toString(), { ...base, method: 'HEAD' });
  } catch {
    res = null; // some servers drop HEAD requests entirely
  }
  if (res && ![400, 403, 405, 501].includes(res.status)) return res;

  // HEAD refused: ask for the first byte only, then discard the body.
  const getRes = await deps.fetch(url.toString(), {
    ...base,
    method: 'GET',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { 'User-Agent': UA, Range: 'bytes=0-0' }
  });
  await getRes.body?.cancel().catch(() => {});
  return getRes;
}

export async function resolveMedia(
  rawUrl: string,
  deps: ResolveDeps = defaultDeps,
  allowedStart: (u: URL) => boolean = isAllowedStart
): Promise<ResolveResult> {
  let current: URL;
  try {
    current = new URL(rawUrl);
  } catch {
    throw new ResolveError('Invalid URL');
  }
  if (!allowedStart(current)) throw new ResolveError('Host not allowed', 403);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current, deps); // checked on every hop, including redirects
    const res = await request(current, deps);

    if (REDIRECT_STATUSES.has(res.status)) {
      const location = res.headers.get('location');
      if (!location) throw new ResolveError('Redirect without a location', 502);
      try {
        current = new URL(location, current);
      } catch {
        throw new ResolveError('Bad redirect location', 502);
      }
      continue;
    }

    const length = Number(res.headers.get('content-length'));
    return {
      finalUrl: current.toString(),
      status: res.status,
      contentType: res.headers.get('content-type') || '',
      isAttachment: /attachment/i.test(res.headers.get('content-disposition') || ''),
      contentLength: Number.isFinite(length) && length > 0 ? length : null,
      redirects: hop
    };
  }
  throw new ResolveError('Too many redirects', 502);
}
