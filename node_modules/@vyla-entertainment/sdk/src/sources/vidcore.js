import { scrapeVidcoreFamily } from '../utils/helpers.js';

const BASE_URL = 'https://vidcore.io';

export async function getStream(args) {
    const { id, s, e } = args || {};
    return await scrapeVidcoreFamily({
        id,
        s,
        e,
        baseUrl: BASE_URL,
        apiName: 'vidcore',
        serverLabel: 'VidCore',
    });
}