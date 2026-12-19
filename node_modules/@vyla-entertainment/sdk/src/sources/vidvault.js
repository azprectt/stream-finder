// vidvault i see you change your api again over and over, dm me if you want me to remove your source and no longer add you

const BASE_URL = 'https://vidvault.to';

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': `${BASE_URL}/`,
};

const PLAYBACK_HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    'Referer': `${BASE_URL}/`,
};

function getDlEndpoint(type, id, s, e, quality) {
    return s != null && e != null
        ? `${BASE_URL}/download-link/${type}/${encodeURIComponent(id)}/${encodeURIComponent(s)}/${encodeURIComponent(e)}/${encodeURIComponent(quality)}`
        : `${BASE_URL}/download-link/${type}/${encodeURIComponent(id)}/${encodeURIComponent(quality)}`;
}

function getStartConversionEndpoint(type, id, s, e, quality) {
    return s != null && e != null
        ? `${BASE_URL}/start-conversion/${type}/${encodeURIComponent(id)}/${encodeURIComponent(s)}/${encodeURIComponent(e)}/${encodeURIComponent(quality)}`
        : `${BASE_URL}/start-conversion/${type}/${encodeURIComponent(id)}/${encodeURIComponent(quality)}`;
}

async function fetchDownloadUrl(type, id, s, e, quality) {
    try {
        const res = await fetch(getDlEndpoint(type, id, s, e, quality), {
            headers: { ...HEADERS, Accept: 'application/json' },
            signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        if (data?.url) {
            let clean = String(data.url).split('?')[0].split('#')[0];
            if (!clean.endsWith('.mkv') && !clean.endsWith('.mp4')) clean += '.mkv';
            return clean;
        }
    } catch { }
    return null;
}

async function pollJob(jobId, maxWaitMs = 12000) {
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
        try {
            const res = await fetch(`${BASE_URL}/job/${jobId}?t=${Date.now()}`, {
                headers: HEADERS,
                signal: AbortSignal.timeout(3000),
            });
            if (res.ok) {
                const data = await res.json();
                if (data.status === 'done') return true;
                if (data.status === 'error') return false;
            }
        } catch { }
        await new Promise((r) => setTimeout(r, 600));
    }
    return false;
}

export async function getStream(args) {
    const { id, s, e } = args || {};
    if (!id) return null;

    const isTv = s != null && e != null;
    const type = isTv ? 'tv' : 'movie';
    const targetUrl = isTv
        ? `${BASE_URL}/tv/${id}/${s}/${e}`
        : `${BASE_URL}/movie/${id}`;

    try {
        const res = await fetch(targetUrl, {
            headers: HEADERS,
            signal: AbortSignal.timeout(args?.config?.timeout || 25000),
        });

        if (!res.ok) return null;

        const html = await res.text();
        const allUrls = [];
        const seen = new Set();

        const itemRegex = /<div[^>]*class=["'][^"']*quality-item[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
        let itemMatch;

        while ((itemMatch = itemRegex.exec(html)) !== null) {
            const block = itemMatch[1];
            const urlMatch = block.match(/window\.location\.href\s*=\s*['"]([^'"]+)['"]/i);
            if (!urlMatch) continue;

            const streamUrl = urlMatch[1].trim();
            if (seen.has(streamUrl)) continue;
            seen.add(streamUrl);

            const qMatch = block.match(/Download\s*([0-9a-zA-Z]+)/i);
            const sizeMatch = block.match(/<small>\(([^)]+)\)<\/small>/i);

            const quality = qMatch ? qMatch[1].trim() : 'Auto';
            const size = sizeMatch ? sizeMatch[1].trim() : '';

            allUrls.push({
                url: streamUrl,
                server: `VidVault - ${quality.toUpperCase()}${size ? ` (${size})` : ''}`,
                quality,
                type: 'mkv',
                headers: PLAYBACK_HEADERS,
            });
        }

        if (allUrls.length > 0) {
            allUrls.sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
            return {
                url: allUrls[0].url,
                headers: allUrls[0].headers,
                allUrls,
            };
        }

        const qualityMatches = [...html.matchAll(/id=["']item-([0-9a-zA-Z]+)["']/gi)].map(m => m[1]);
        const qualitiesToProcess = qualityMatches.length > 0 ? qualityMatches : ['1080p', '720p', '360p'];

        await Promise.all(
            qualitiesToProcess.map(async (quality) => {
                let streamUrl = await fetchDownloadUrl(type, id, s, e, quality);

                if (!streamUrl) {
                    try {
                        const startRes = await fetch(getStartConversionEndpoint(type, id, s, e, quality), {
                            method: 'POST',
                            headers: HEADERS,
                            signal: AbortSignal.timeout(6000),
                        });

                        if (startRes.ok) {
                            const startData = await startRes.json().catch(() => null);

                            if (startData?.jobId === 'existing') {
                                streamUrl = await fetchDownloadUrl(type, id, s, e, quality);
                            } else if (startData?.jobId) {
                                const isReady = await pollJob(startData.jobId);
                                if (isReady) {
                                    streamUrl = await fetchDownloadUrl(type, id, s, e, quality);
                                }
                            }
                        }
                    } catch { }
                }

                if (streamUrl && !seen.has(streamUrl)) {
                    seen.add(streamUrl);
                    allUrls.push({
                        url: streamUrl,
                        server: `VidVault - ${quality.toUpperCase()}`,
                        quality,
                        type: 'mkv',
                        headers: PLAYBACK_HEADERS,
                    });
                }
            })
        );

        if (!allUrls.length) return null;

        allUrls.sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));

        return {
            url: allUrls[0].url,
            headers: allUrls[0].headers,
            allUrls,
        };
    } catch {
        return null;
    }
}