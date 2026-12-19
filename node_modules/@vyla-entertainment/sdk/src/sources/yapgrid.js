import { fetchJson } from '../utils/helpers.js';

const BASE_URL = 'https://yapgrid.com';
const EMBED_BASE = 'https://embedwave.cc';

export async function getStream(args) {
    const { id, s, e } = args || {};
    const isTv = s != null && e != null;

    const targetEmbedUrl = isTv
        ? `${EMBED_BASE}/embed/tv/${id}/${s}/${e}`
        : `${EMBED_BASE}/embed/movie/${id}`;

    const headers = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Origin: BASE_URL,
        Referer: isTv ? `${BASE_URL}/embed/tv/${id}/${s}/${e}` : `${BASE_URL}/embed/movie/${id}`,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
    };

    const payload = {
        url: targetEmbedUrl,
        source: 'embedwave',
        strictSource: true,
        waitMs: 5000,
        nativeHls: false,
        cacheOnly: true,
    };

    const res = await fetchJson(`${BASE_URL}/player/api/extract`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
    }).catch(() => null);

    if (!res?.success || !Array.isArray(res.found) || !res.found.length) return null;

    const allUrls = [];

    for (const item of res.found) {
        if (!item.url) continue;

        let streamUrl = item.url;
        if (streamUrl.startsWith('/')) {
            streamUrl = `${BASE_URL}${streamUrl}`;
        }

        allUrls.push({
            url: streamUrl,
            server: `YapGrid - ${item.nxshaProvider || item.provider || 'Server'}`,
            quality: 'Auto',
            type: item.type === 'master' ? 'hls' : (streamUrl.includes('.m3u8') ? 'hls' : 'mp4'),
            headers: {
                Referer: `${BASE_URL}/`,
                Origin: BASE_URL,
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            },
        });
    }

    if (!allUrls.length) return null;

    return {
        url: allUrls[0].url,
        headers: allUrls[0].headers,
        allUrls,
    };
}