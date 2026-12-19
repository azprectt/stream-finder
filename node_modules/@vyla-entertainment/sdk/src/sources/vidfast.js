import { scrapeVidcoreFamily } from '../utils/helpers.js';

const BASE_URL = 'https://vidfast.vc';

export async function getStream(args) {
    const { id, s, e } = args || {};
    return await scrapeVidcoreFamily({
        id,
        s,
        e,
        baseUrl: BASE_URL,
        apiName: 'vidfast',
        serverLabel: 'VidFast',
    });
}