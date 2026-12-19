import { fetchJson } from '../utils/helpers.js';

const BASE_URL = 'https://zcdn3.c3204a347-edge.workers.dev';

export async function getStream(args) {
    const { id, s, e } = args || {};
    const isTv = s != null && e != null;

    const url = isTv
        ? `${BASE_URL}/cdn?tmdb=${id}&type=tv&season=${s}&episode=${e}`
        : `${BASE_URL}/cdn?tmdb=${id}&type=movie`;

    try {
        const res = await fetchJson(url);
        if (!res || !res.ready || !res.url) return null;

        const headers = {
            Referer: 'https://cinecat.eu/',
            Origin: 'https://cinecat.eu',
        };

        const allUrls = [{
            url: res.url,
            server: 'CineCat',
            quality: 'Auto',
            type: res.url.includes('.m3u8') ? 'hls' : 'mp4',
            headers,
        }];

        return {
            url: res.url,
            headers,
            allUrls,
        };
    } catch {
        return null;
    }
}