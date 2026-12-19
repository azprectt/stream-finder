var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __glob = (map) => (path) => {
  var fn = map[path];
  if (fn) return fn();
  throw new Error("Module not found in bundle: " + path);
};
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// node_modules/@vyla-entertainment/sdk/src/utils/helpers.js
function pruneCache(cache) {
  const now = Date.now();
  for (const [k, v] of cache) {
    if (now - v.ts >= v.ttl) cache.delete(k);
  }
  if (cache.size > 3e3) {
    const overflow = cache.size - 3e3;
    const it = cache.keys();
    for (let i = 0; i < overflow; i++) cache.delete(it.next().value);
  }
}
function cacheGet(cache, key) {
  const entry = cache.get(key);
  if (!entry) return void 0;
  if (Date.now() - entry.ts >= entry.ttl) {
    cache.delete(key);
    return void 0;
  }
  return entry.val;
}
function cacheSet(cache, key, val, ttl) {
  cache.set(key, { val, ts: Date.now(), ttl });
}
function resolveTmdbKey(args = {}, sdk2 = null) {
  return args?.tmdbApiKey || args?.sdk?.tmdbApiKey || sdk2?.tmdbApiKey || DEFAULT_TMDB_KEY;
}
function slugify(text) {
  if (!text) return "";
  return String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
function cleanTitle(text) {
  if (!text) return "";
  return String(text).toLowerCase().replace(/\(\d{4}\)/g, "").replace(/[^a-z0-9]/g, "").trim();
}
function formatBytes(bytes, decimals = 2) {
  if (!bytes || bytes <= 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${(bytes / Math.pow(k, i)).toFixed(decimals)} ${sizes[i]}`;
}
async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
async function fetchText(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}
async function getTmdbMetadata(id, isTv, apiKey = null) {
  const key = apiKey || DEFAULT_TMDB_KEY;
  const type = isTv ? "tv" : "movie";
  const cacheKey = `${id}-${type}-${key}`;
  const cached = cacheGet(tmdbMetaCache, cacheKey);
  if (cached !== void 0) return cached;
  const fallback = {
    title: "",
    originalTitle: "",
    titles: [],
    year: null,
    releaseDate: "",
    imdbId: null,
    isAnime: false,
    runtime: 0,
    seasons: []
  };
  try {
    const url = `https://api.themoviedb.org/3/${type}/${id}?api_key=${key}&append_to_response=external_ids,alternative_titles`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6e3) });
    if (!res.ok) {
      cacheSet(tmdbMetaCache, cacheKey, fallback, 6e4);
      return fallback;
    }
    const data = await res.json();
    const title = data.name || data.title || "";
    const originalTitle = data.original_name || data.original_title || "";
    const releaseDate = data.first_air_date || data.release_date || "";
    const year = releaseDate ? parseInt(releaseDate.slice(0, 4), 10) : null;
    const imdbId = data.imdb_id || data.external_ids?.imdb_id || null;
    const runtime = isTv ? data.episode_run_time?.[0] || 24 : data.runtime || 90;
    const titles = [];
    if (title) titles.push(title);
    if (originalTitle && !titles.includes(originalTitle)) titles.push(originalTitle);
    const alts = data.alternative_titles?.titles || data.alternative_titles?.results || [];
    for (const alt of alts) {
      const altTitle = alt.title || alt.name;
      if (altTitle && !titles.includes(altTitle)) titles.push(altTitle);
    }
    const genres = data.genres || [];
    const isAnime = genres.some((g) => g.id === 16) && ((data.origin_country || []).includes("JP") || data.original_language === "ja");
    const result = {
      title,
      originalTitle,
      titles,
      year,
      releaseDate,
      imdbId,
      isAnime,
      runtime,
      seasons: Array.isArray(data.seasons) ? data.seasons : []
    };
    cacheSet(tmdbMetaCache, cacheKey, result, 6e5);
    return result;
  } catch {
    cacheSet(tmdbMetaCache, cacheKey, fallback, 6e4);
    return fallback;
  }
}
async function resolveImdbId(id, isTv, tmdbApiKey = null) {
  if (typeof id === "string" && id.startsWith("tt")) return id;
  const meta = await getTmdbMetadata(id, isTv, tmdbApiKey);
  return meta?.imdbId || `tt${id}`;
}
async function createStreamArgs(source, sdk2, id, s, e, clientIP = null) {
  const audio = /dub$/.test(source.key) ? "dub" : "sub";
  return {
    id,
    s,
    e,
    clientIP,
    absoluteBase: "/",
    audio,
    sdk: sdk2,
    config: source,
    tmdbApiKey: resolveTmdbKey(null, sdk2)
  };
}
function formatStreamResult(streams, defaultHeaders = {}, extra = {}) {
  if (!streams) return null;
  const list = Array.isArray(streams) ? streams.filter(Boolean) : [streams];
  if (!list.length) return null;
  const allUrls = list.map((item) => {
    const itemUrl = item.url || item.file || item.stream || item.src;
    if (!itemUrl) return null;
    return {
      url: itemUrl,
      server: item.server || item.label || item.name || "Server",
      quality: item.quality || "Auto",
      type: item.type || (itemUrl.includes(".m3u8") ? "hls" : itemUrl.includes(".mpd") ? "dash" : "mp4"),
      headers: item.headers || defaultHeaders,
      ...item.subtitles ? { subtitles: item.subtitles } : {},
      ...item.skipProxy !== void 0 ? { skipProxy: item.skipProxy } : {},
      ...item.audio ? { audio: item.audio } : {},
      ...item.label ? { label: item.label } : {}
    };
  }).filter(Boolean);
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    server: allUrls[0].server,
    quality: allUrls[0].quality,
    type: allUrls[0].type,
    allUrls,
    ...extra
  };
}
async function scrapeVidcoreFamily({ id, s, e, baseUrl, apiName, serverLabel }) {
  const isTv = Boolean(s && e);
  const targetUrl = isTv ? `${baseUrl}/tv/${id}/${s}/${e}/` : `${baseUrl}/movie/${id}`;
  const ua = getUA();
  const baseHeaders = {
    "User-Agent": ua,
    Referer: `${baseUrl}/`,
    "X-Requested-With": "XMLHttpRequest"
  };
  try {
    const pageRes = await fetch(targetUrl, {
      headers: { "User-Agent": ua },
      signal: AbortSignal.timeout(1e4)
    });
    if (!pageRes.ok) return null;
    const html = await pageRes.text();
    const match2 = html.match(/\\"(?:en|token)\\":\\"(.*?)\\"/);
    if (!match2 || !match2[1]) return null;
    const enToken = match2[1];
    const s1Res = await fetch(`https://enc-dec.app/api/enc-${apiName}?text=${encodeURIComponent(enToken)}&stage=1`, {
      signal: AbortSignal.timeout(8e3)
    });
    const s1Data = await s1Res.json();
    if (s1Data?.status !== 200 || !s1Data?.result?.stage1) return null;
    const token1 = s1Data.result.token;
    const stage1Url = s1Data.result.stage1;
    const post1Res = await fetch(stage1Url, {
      method: "POST",
      headers: { ...baseHeaders, "X-CSRF-Token": token1 },
      signal: AbortSignal.timeout(1e4)
    });
    if (!post1Res.ok) return null;
    const stage1Text = await post1Res.text();
    const s2Res = await fetch(`https://enc-dec.app/api/enc-${apiName}?text=${encodeURIComponent(stage1Text)}&stage=2`, {
      signal: AbortSignal.timeout(8e3)
    });
    const s2Data = await s2Res.json();
    if (s2Data?.status !== 200 || !s2Data?.result?.servers) return null;
    const { servers: serversUrl, stream: streamBaseUrl, token: token2 } = s2Data.result;
    const currentHeaders = { ...baseHeaders, "X-CSRF-Token": token2 };
    const serversRes = await fetch(serversUrl, {
      method: "POST",
      headers: currentHeaders,
      signal: AbortSignal.timeout(1e4)
    });
    if (!serversRes.ok) return null;
    const serversEncrypted = await serversRes.text();
    const decServersRes = await fetch(`https://enc-dec.app/api/dec-${apiName}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: serversEncrypted }),
      signal: AbortSignal.timeout(8e3)
    });
    const decServersData = await decServersRes.json();
    if (decServersData?.status !== 200 || !Array.isArray(decServersData.result)) return null;
    const allUrls = [];
    for (const server of decServersData.result) {
      if (!server?.data) continue;
      try {
        const streamUrl = `${streamBaseUrl}/${server.data}`;
        const streamEncRes = await fetch(streamUrl, {
          method: "POST",
          headers: currentHeaders,
          signal: AbortSignal.timeout(8e3)
        });
        if (!streamEncRes.ok) continue;
        const streamEncText = await streamEncRes.text();
        const decStreamRes = await fetch(`https://enc-dec.app/api/dec-${apiName}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: streamEncText }),
          signal: AbortSignal.timeout(8e3)
        });
        const decStreamData = await decStreamRes.json();
        if (decStreamData?.status !== 200 || !decStreamData.result) continue;
        const streamResult = decStreamData.result;
        const resultUrl = typeof streamResult === "string" ? streamResult : streamResult?.url || streamResult?.file;
        if (typeof resultUrl === "string" && resultUrl.startsWith("http")) {
          allUrls.push({
            url: resultUrl,
            server: `${serverLabel} - ${server.name || server.title || "Server"}`,
            label: server.name || server.title || serverLabel,
            type: resultUrl.includes(".m3u8") ? "hls" : "mp4",
            headers: {
              "User-Agent": ua,
              Referer: `${baseUrl}/`
            }
          });
        }
      } catch {
      }
    }
    return formatStreamResult(allUrls);
  } catch {
    return null;
  }
}
function normText(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function decodeHtml(s) {
  return String(s || "").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&#8211;|&ndash;/gi, "\u2013").replace(/&#8212;|&mdash;/gi, "\u2014").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)));
}
function stripTags(s) {
  return decodeHtml(String(s || "").replace(/<[^>]+>/g, " "));
}
async function fetchPage(url, options = {}, timeout = 2e4) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: { "User-Agent": getUA(), ...options.headers || {} },
      signal: options.signal || AbortSignal.timeout(timeout)
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, url: res.url || url, headers: res.headers, text };
  } catch {
    return null;
  }
}
function extractAnchors(html, baseUrl = "") {
  if (!html) return [];
  const out = [];
  const re = /<a\b([^>]*?)\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))([^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    let href = decodeHtml((m[2] ?? m[3] ?? m[4] ?? "").trim());
    if (!href) continue;
    if (baseUrl) {
      try {
        href = new URL(href, baseUrl).href;
      } catch {
        continue;
      }
    }
    const attrs = `${m[1] || ""} ${m[5] || ""}`;
    const text = stripTags(m[6] || "").replace(/\s+/g, " ").trim();
    const titleMatch = attrs.match(/\btitle\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const classMatch = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    out.push({
      href,
      text,
      title: titleMatch ? decodeHtml(titleMatch[1] ?? titleMatch[2] ?? "") : "",
      className: classMatch ? classMatch[1] ?? classMatch[2] ?? "" : "",
      attrs,
      index: m.index
    });
  }
  return out;
}
function extractTags(...parts) {
  const blob = parts.filter(Boolean).join(" ");
  if (!blob.trim()) return [];
  const tags = [];
  const seen = /* @__PURE__ */ new Set();
  const quals = [];
  for (const [pat, tag] of TAG_PATTERNS) {
    if (seen.has(tag) || !pat.test(blob)) continue;
    seen.add(tag);
    if (/^(2160p|1080p|720p|540p|480p|400p|360p)$/.test(tag)) quals.push(tag);
    else tags.push(tag);
  }
  const sizeMatches = blob.matchAll(/\b(\d+(?:[.,]\d+)?)\s*(KB|MB|GB|TB|KiB|MiB|GiB|TiB)\b/gi);
  for (const m of sizeMatches) {
    let num = m[1].replace(",", ".");
    if (num.includes(".")) num = num.replace(/0+$/, "").replace(/\.$/, "");
    const t = `${num}${m[2].toUpperCase().replace("IB", "B")}`;
    if (!seen.has(t)) {
      seen.add(t);
      tags.push(t);
    }
  }
  if (quals.length === 1) tags.unshift(quals[0]);
  return tags;
}
async function resolveContentMeta(args = {}) {
  const { id, s, e, sdk: sdk2, tmdbApiKey } = args;
  if (id == null) return null;
  const isTv = s != null;
  const key = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, key);
  if (!meta?.title) return null;
  return {
    title: meta.title,
    titles: meta.titles || [meta.title],
    year: meta.year || null,
    imdbId: meta.imdbId || null,
    tmdbId: id,
    isTv,
    s: s != null ? Number(s) : null,
    e: e != null ? Number(e) : null
  };
}
function toStreamResult(items, serverLabel, defaultHeaders = {}) {
  if (!Array.isArray(items) || !items.length) return null;
  const mapped = items.filter((it) => it && typeof it.url === "string" && it.url.startsWith("http")).map((it) => {
    const tags = Array.isArray(it.tags) ? it.tags : extractTags(it.name || "", it.url);
    const quality = tags.find((t) => /^(2160p|1080p|720p|540p|480p|400p|360p)$/i.test(t)) || "Auto";
    const lower = it.url.toLowerCase();
    const type = lower.includes(".m3u8") ? "hls" : lower.includes(".mpd") ? "dash" : "mp4";
    return {
      url: it.url,
      server: it.name ? `${serverLabel} - ${it.name}` : serverLabel,
      label: it.name || serverLabel,
      quality,
      type,
      headers: it.headers || defaultHeaders
    };
  });
  return formatStreamResult(mapped, defaultHeaders);
}
var UA_LIST, getUA, USER_AGENT, DEFAULT_TMDB_KEY, tmdbInfoCache, anilistCache, tmdbValidationCache, tmdbMetaCache, TAG_PATTERNS;
var init_helpers = __esm({
  "node_modules/@vyla-entertainment/sdk/src/utils/helpers.js"() {
    UA_LIST = [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:124.0) Gecko/20100101 Firefox/124.0"
    ];
    getUA = () => UA_LIST[Math.floor(Math.random() * UA_LIST.length)];
    USER_AGENT = UA_LIST[0];
    DEFAULT_TMDB_KEY = "45dbdd5e714da212424bda0336167447";
    tmdbInfoCache = /* @__PURE__ */ new Map();
    anilistCache = /* @__PURE__ */ new Map();
    tmdbValidationCache = /* @__PURE__ */ new Map();
    tmdbMetaCache = /* @__PURE__ */ new Map();
    setInterval(() => {
      pruneCache(tmdbValidationCache);
      pruneCache(tmdbInfoCache);
      pruneCache(anilistCache);
      pruneCache(tmdbMetaCache);
    }, 6e4).unref();
    TAG_PATTERNS = [
      [/\b(2160p+|4k|uhd)\b|\b\d{3,4}\s*[x×]\s*2160\b/i, "2160p"],
      [/\b1080p+\b|\b\d{3,4}\s*[x×]\s*1080\b/i, "1080p"],
      [/\b720p+\b|\b720\s*hc\b|\b720hc\b|\b\d{3,4}\s*[x×]\s*720\b/i, "720p"],
      [/\b540p+\b|\b\d{3,4}\s*[x×]\s*540\b/i, "540p"],
      [/\b480p+\b|\b480\s*hc\b|\b\d{3,4}\s*[x×]\s*480\b/i, "480p"],
      [/\b400p+\b|\b\d{3,4}\s*[x×]\s*400\b/i, "400p"],
      [/\b360p+\b|\b\d{3,4}\s*[x×]\s*360\b/i, "360p"],
      [/\bremux\b/i, "REMUX"],
      [/\bbluray|blu[-\s]?ray|bdrip|brrip\b/i, "BluRay"],
      [/\bweb[-\s]?dl\b/i, "WEB-DL"],
      [/\bwebrip\b/i, "WEBRip"],
      [/\bhdtv\b/i, "HDTV"],
      [/\bhdrip\b/i, "HDRip"],
      [/\b(x265|h\.?265|hevc)\b/i, "x265"],
      [/\b(x264|h\.?264|avc)\b/i, "x264"],
      [/\b10\s*-?\s*bit\b/i, "10bit"],
      [/\bhdr10?\+?\b/i, "HDR"],
      [/\bdolby\.?\s*vision|\bdv\b/i, "DV"],
      [/\batmos\b/i, "Atmos"],
      [/\bddp?5\.?1|truehd|dts\b/i, "5.1"],
      [/\bdual(?:[_\s-]*audio)?\b/i, "Dual"],
      [/\bmulti(?:[_\s-]*audio)?\b/i, "Multi"],
      [/\bhindi\b/i, "Hindi"],
      [/\benglish\b/i, "English"],
      [/\bindonesian\b|\bsubtitle\s+indonesia\b|\bsub(?:title)?\s*indo(?:nesia)?\b/i, "Indonesian"]
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/111477.js
var __exports = {};
__export(__exports, {
  getStream: () => getStream
});
function generateManifestBaseUrl(apiKey) {
  let config = "https://a.111477.xyz/::sort=file-desc::limit=3";
  if (apiKey) {
    config += `::tmdb=${apiKey}`;
  }
  const b64 = Buffer.from(config, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${SERVICE_ORIGIN}/config/${b64}`;
}
async function getStream(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const ua = getUA();
  const imdbId = await resolveImdbId(id, isTv, apiKey);
  const targetIds = [];
  if (imdbId && imdbId.startsWith("tt")) {
    targetIds.push(imdbId);
  }
  targetIds.push(`tmdb:${id}`);
  const addonBase = generateManifestBaseUrl(apiKey);
  const seenUrls = /* @__PURE__ */ new Set();
  const allUrls = [];
  const headers = {
    "User-Agent": ua,
    Accept: "application/json, text/plain, */*"
  };
  for (const targetId of targetIds) {
    const endpoint = isTv ? `${addonBase}/stream/series/${targetId}:${s || 1}:${e || 1}.json` : `${addonBase}/stream/movie/${targetId}.json`;
    try {
      const res = await fetch(endpoint, {
        headers,
        signal: AbortSignal.timeout(12e3)
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data?.streams) && data.streams.length > 0) {
        for (const item of data.streams) {
          if (!item || typeof item !== "object") continue;
          const streamUrl = String(item.url || "").trim();
          if (!streamUrl || !streamUrl.startsWith("http") || seenUrls.has(streamUrl)) continue;
          seenUrls.add(streamUrl);
          const rawTitle = item.title ? String(item.title).trim() : "";
          const rawName = item.name ? String(item.name).trim() : "111477";
          const label = rawTitle || rawName;
          allUrls.push({
            url: streamUrl,
            label,
            server: label,
            quality: "Auto",
            type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
            headers
          });
        }
        if (allUrls.length > 0) break;
      }
    } catch {
    }
  }
  if (allUrls.length === 0) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var SERVICE_ORIGIN;
var init__ = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/111477.js"() {
    init_helpers();
    SERVICE_ORIGIN = "https://st.111477.xyz";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/123anime.js
var anime_exports = {};
__export(anime_exports, {
  getStream: () => getStream2
});
async function resolveSlug(id, s, e, titles) {
  const keywords = [];
  for (const title of titles) {
    const t = title.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    if (!keywords.includes(t)) keywords.push(t);
    const words = title.split(/[\s:]+/).filter((w) => w.length > 2);
    if (words.length >= 2) {
      const short = words.slice(0, 3).join(" ").toLowerCase();
      if (!keywords.includes(short)) keywords.push(short);
    }
  }
  const slugCandidates = [];
  for (const keyword of keywords) {
    try {
      const data = await fetchJson(`${BASE_URL}/ajax/film/search?keyword=${encodeURIComponent(keyword)}&_=${Date.now()}`, {
        headers: {
          "X-Requested-With": "XMLHttpRequest",
          Referer: `${BASE_URL}/`,
          Accept: "application/json",
          "User-Agent": USER_AGENT
        },
        signal: AbortSignal.timeout(8e3)
      });
      let html = data.html || "";
      let idx = 0;
      while ((idx = html.indexOf('href="/anime/', idx)) !== -1) {
        const start = idx + 13;
        const end = html.indexOf('"', start);
        const slug = html.slice(start, end);
        if (!slugCandidates.includes(slug)) slugCandidates.push(slug);
        idx = end;
      }
    } catch {
    }
    if (slugCandidates.length) break;
  }
  for (const slug of slugCandidates) {
    try {
      const data = await fetchJson(`${BASE_URL}/ajax/episode/info?epr=${encodeURIComponent(s ? `${slug}/${s}/${e}` : `${slug}/1`)}&ts=1&_=${Date.now()}`, {
        headers: {
          Referer: `${BASE_URL}/anime/${slug}`,
          "X-Requested-With": "XMLHttpRequest",
          Accept: "application/json, text/javascript, */*; q=0.01",
          "User-Agent": USER_AGENT
        },
        signal: AbortSignal.timeout(1e4)
      });
      if (data?.target) return data.target;
    } catch {
    }
  }
  return null;
}
async function getStream2(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  if (!s) return null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  if (!meta?.isAnime) return null;
  const target = await resolveSlug(id, s, e, meta.titles || []);
  if (!target) return null;
  const embedMatch = target.match(/\/embed-[^/]+\/([A-Za-z0-9+/=]+)$/);
  if (!embedMatch) return null;
  const origin = new URL(target).origin;
  try {
    const embedRes = await fetch(target, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(1e4)
    });
    if (!embedRes.ok) return null;
    const setCookie = embedRes.headers.get("set-cookie");
    const data = await fetchJson(`${origin}/hs/getSources?id=${embedMatch[1]}`, {
      headers: {
        Referer: target,
        Accept: "*/*",
        "User-Agent": USER_AGENT,
        ...setCookie ? { Cookie: setCookie.split(";")[0].trim() } : {}
      },
      signal: AbortSignal.timeout(1e4)
    });
    const streamUrl = typeof data.sources === "string" && data.sources.length ? data.sources : Array.isArray(data.sources) && data.sources.length ? data.sources[0].file || data.sources[0].src || data.sources[0].url : null;
    if (!streamUrl) return null;
    const headers = {
      Referer: `${CDN_ORIGIN}/`,
      Origin: CDN_ORIGIN
    };
    const allUrls = [{
      url: streamUrl,
      server: "123Anime",
      quality: "Auto",
      type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
      headers
    }];
    return {
      url: streamUrl,
      headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL, CDN_ORIGIN;
var init_anime = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/123anime.js"() {
    init_helpers();
    BASE_URL = "https://123animehub.cc";
    CDN_ORIGIN = "https://play2.echovideo.ru";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/3eyedraven.js
var eyedraven_exports = {};
__export(eyedraven_exports, {
  getStream: () => getStream3
});
function absolute(url) {
  if (!url) return "";
  if (/^https?:\/\//.test(url)) return url;
  return `${BASE_URL2}${url.startsWith("/") ? "" : "/"}${url}`;
}
async function getStream3(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  const title = meta?.title;
  if (!title) return null;
  const identifier = `${slugify(title)}-${id}`;
  const url = isTv ? `${API_BASE}/stream/${identifier}?season=${s}&episode=${e}` : `${API_BASE}/stream/${identifier}`;
  const headers = {
    "User-Agent": getUA(),
    Accept: "application/json",
    Referer: `${BASE_URL2}/`,
    Origin: BASE_URL2
  };
  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15e3)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const stream = data?.stream;
    if (!stream?.url) return null;
    const streamUrl = absolute(stream.url);
    if (!/^https?:\/\//.test(streamUrl)) return null;
    const allUrls = [{
      url: streamUrl,
      headers,
      server: "3eyedraven",
      quality: "1080p",
      type: stream.format === "hls" ? "hls" : "mp4",
      skipProxy: true
    }];
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL2, API_BASE;
var init_eyedraven = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/3eyedraven.js"() {
    init_helpers();
    BASE_URL2 = "https://3eyedraven.watch";
    API_BASE = "https://3eyedraven.watch/api";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/4movies.js
var movies_exports = {};
__export(movies_exports, {
  getStream: () => getStream4
});
async function getStream4(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  let query = isTv ? `tmdb=${id}&type=tv&season=${s}&episode=${e}` : `tmdb=${id}&type=movie`;
  if (args?.title) query += `&title=${encodeURIComponent(args.title)}`;
  if (args?.year) query += `&year=${encodeURIComponent(args.year)}`;
  const targetUrl = `${BASE_URL3}/api/hubcloud?${query}`;
  const res = await fetch(targetUrl, { headers: HEADERS }).catch(() => null);
  if (!res || !res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data?.ok || !Array.isArray(data.streams) || !data.streams.length) return null;
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const stream of data.streams) {
    if (stream.rawUrl && !seen.has(stream.rawUrl)) {
      seen.add(stream.rawUrl);
      allUrls.push({
        url: stream.rawUrl,
        server: `4Movies - ${stream.name || "Direct"}`,
        quality: stream.quality || "Auto",
        type: stream.type || (stream.rawUrl.includes(".m3u8") ? "hls" : "mp4"),
        headers: PLAYBACK_HEADERS
      });
    }
    if (stream.url) {
      const proxyUrl = stream.url.startsWith("http") ? stream.url : `${BASE_URL3}${stream.url.startsWith("/") ? "" : "/"}${stream.url}`;
      if (!seen.has(proxyUrl)) {
        seen.add(proxyUrl);
        allUrls.push({
          url: proxyUrl,
          server: `4Movies - ${stream.name ? `${stream.name} (Proxy)` : "Proxy"}`,
          quality: stream.quality || "Auto",
          type: stream.type || "hls",
          headers: PLAYBACK_HEADERS
        });
      }
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL3, UA, HEADERS, PLAYBACK_HEADERS;
var init_movies = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/4movies.js"() {
    BASE_URL3 = "https://4movie.in";
    UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS = {
      "User-Agent": UA,
      Referer: `${BASE_URL3}/`,
      Origin: BASE_URL3,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS = {
      "User-Agent": UA,
      Referer: `${BASE_URL3}/`,
      Origin: BASE_URL3
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/aether.js
var aether_exports = {};
__export(aether_exports, {
  getStream: () => getStream5
});
function extractStreamUrls(data, target) {
  const urls = [];
  if (!data) return urls;
  if (Array.isArray(data.streams)) {
    for (const s of data.streams) {
      if (s?.url) {
        urls.push({
          url: s.url,
          name: `${target.name} (${s.name || s.language || "Default"})`,
          quality: s.quality || "Auto",
          type: s.type || (s.url.includes(".m3u8") ? "hls" : "mp4")
        });
      }
    }
  }
  const singleUrl = data.directUrl || data.url || data.stream;
  if (typeof singleUrl === "string" && /^https?:\/\//.test(singleUrl)) {
    urls.push({
      url: singleUrl,
      name: `${target.name}${data.server ? ` - ${data.server}` : ""}`,
      quality: data.quality || "Auto",
      type: data.streamType || data.container || (singleUrl.includes(".m3u8") ? "hls" : "mp4")
    });
  }
  return urls;
}
async function getStream5(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const endpoints = [
    { name: "Meridian", url: isTv ? `https://meridian.raccoonunbutteredbagel.zip/show/${id}/${s}/${e}` : `https://meridian.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "Rock", url: isTv ? `https://rock.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}` : `https://rock.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "Shore", url: isTv ? `https://shore.raccoonunbutteredbagel.zip/show/${id}?s=${s}&e=${e}` : `https://shore.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "Filler", url: isTv ? `https://filler.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}` : `https://filler.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "Tiki", url: isTv ? `https://tiki.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}` : `https://tiki.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "Link", url: isTv ? `https://link.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}` : `https://link.raccoonunbutteredbagel.zip/movie/${id}` },
    { name: "VFast Rapid", url: isTv ? `https://vfast.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}?server=vRapid` : `https://vfast.raccoonunbutteredbagel.zip/movie/${id}?server=vRapid` },
    { name: "VFast Blaze", url: isTv ? `https://vfast.raccoonunbutteredbagel.zip/tv/${id}/${s}/${e}?server=vBlaze` : `https://vfast.raccoonunbutteredbagel.zip/movie/${id}?server=vBlaze` }
  ];
  const responses = await Promise.allSettled(
    endpoints.map(async (target) => {
      const res = await fetch(target.url, { headers: HEADERS2 });
      if (!res.ok) return null;
      const data = await res.json();
      return { target, data };
    })
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const res of responses) {
    if (res.status !== "fulfilled" || !res.value?.data) continue;
    const { target, data } = res.value;
    const found = extractStreamUrls(data, target);
    for (const item of found) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push({
        url: item.url,
        server: `Aether - ${item.name}`,
        quality: item.quality || "Auto",
        type: item.type || (item.url.includes(".m3u8") ? "hls" : "mp4"),
        headers: PLAYBACK_HEADERS2
      });
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var UA2, HEADERS2, PLAYBACK_HEADERS2;
var init_aether = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/aether.js"() {
    UA2 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS2 = {
      "User-Agent": UA2,
      Origin: "https://aether.st",
      Referer: "https://aether.st/",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS2 = {
      "User-Agent": UA2,
      Referer: "https://aether.st/",
      Origin: "https://aether.st"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/allaboutmovies.js
var allaboutmovies_exports = {};
__export(allaboutmovies_exports, {
  getStream: () => getStream6
});
function buildApiUrl(id, s, e) {
  if (s != null && e != null) {
    return `${BASE_URL4}/api/scrape/tv/${id}/${s}/${e}`;
  }
  return `${BASE_URL4}/api/scrape/movie/${id}`;
}
function normalizeQuality(q) {
  if (!q || q === "Auto") return "Auto";
  const str = String(q).trim();
  return /^\d+$/.test(str) ? `${str}p` : str;
}
async function getStream6(args) {
  const { id, s, e, config } = args || {};
  if (!id) return null;
  const url = buildApiUrl(id, s, e);
  try {
    const res = await fetch(url, {
      headers: API_HEADERS,
      signal: AbortSignal.timeout(config?.timeout || 25e3)
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.servers)) return null;
    const readyServers = data.servers.filter(
      (srv) => srv.status === "ready" && typeof srv.url === "string" && srv.url.startsWith("http")
    );
    if (!readyServers.length) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const srv of readyServers) {
      if (seen.has(srv.url)) continue;
      seen.add(srv.url);
      const quality = normalizeQuality(srv.quality);
      const type = srv.type || (srv.url.includes(".m3u8") ? "hls" : srv.url.includes(".mpd") ? "dash" : "mp4");
      const serverName = srv.name || srv.key || "Server";
      allUrls.push({
        url: srv.url,
        server: `AllAboutMovies - ${serverName}`,
        quality,
        type,
        headers: PLAYBACK_HEADERS3
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL4, API_HEADERS, PLAYBACK_HEADERS3;
var init_allaboutmovies = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/allaboutmovies.js"() {
    init_helpers();
    BASE_URL4 = "https://allaboutmovies.pages.dev";
    API_HEADERS = {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL4}/`
    };
    PLAYBACK_HEADERS3 = {
      "User-Agent": USER_AGENT
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/anizone.js
var anizone_exports = {};
__export(anizone_exports, {
  getStream: () => getStream7
});
function decodeJsonArgument(raw2) {
  if (!raw2) return null;
  const marker = "U";
  let value = String(raw2).replace(/\\\\u([0-9a-fA-F]{4})/g, `${marker}$1`);
  value = value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  value = value.replace(/\x01U\x01([0-9a-fA-F]{4})/g, "\\u$1");
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
function parseJsonNamedArg(html, name) {
  const pattern = new RegExp(`${name}\\s*:\\s*JSON\\.parse\\('((?:[^'\\\\]|\\\\.)*)'\\)`, "i");
  const match2 = String(html || "").match(pattern);
  return decodeJsonArgument(match2?.[1]);
}
function parsePlayerData(html) {
  const match2 = String(html || "").match(/vidstackPlayer\s*\(\s*JSON\.parse\('((?:[^'\\]|\\.)*)'\)\s*\)/i);
  return decodeJsonArgument(match2?.[1]);
}
function cleanTitle2(t) {
  return String(t || "").toLowerCase().replace(/\s*[-–—:]\s*\d+(?:st|nd|rd|th)?\s*(?:&|\+)?\s*\d*(?:st|nd|rd|th)?\s*(?:stage|cour|part|season).*$/i, "").replace(/\s*[-–—:]\s*part\s+[ivx\d]+.*$/i, "").replace(/\s*[-–—:]\s*season\s+\d+.*$/i, "").replace(/\s*\(\d{4}\)$/, "").replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();
}
async function resolveHlsVariants(masterUrl, headers) {
  try {
    const text = await fetchText(masterUrl, {
      headers,
      signal: AbortSignal.timeout(4e3)
    });
    if (!text || !text.includes("#EXTM3U") || !text.includes("#EXT-X-STREAM-INF")) {
      return null;
    }
    const baseUrl = masterUrl.substring(0, masterUrl.lastIndexOf("/") + 1);
    const lines = text.split("\n").map((l) => l.trim());
    const variants = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith("#EXT-X-STREAM-INF:")) {
        let quality = "Auto";
        const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
        if (resMatch) quality = `${resMatch[1]}p`;
        const nextLine = lines[i + 1];
        if (nextLine && !nextLine.startsWith("#")) {
          const fullUrl = nextLine.startsWith("http") ? nextLine : `${baseUrl}${nextLine}`;
          variants.push({ url: fullUrl, quality });
        }
      }
    }
    return variants.length ? variants : null;
  } catch {
    return null;
  }
}
function parseQualityNumber(q) {
  const m = String(q).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
async function getStream7(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  if (!meta?.isAnime) return null;
  const targetEpisode = isTv ? parseInt(e, 10) || 1 : 1;
  const titles = Array.isArray(meta.titles) && meta.titles.length > 0 ? meta.titles : [meta.title || String(id)];
  try {
    const allFoundItems = [];
    const seenSlugs = /* @__PURE__ */ new Set();
    for (const title of titles.slice(0, 4)) {
      const searchHtml = await fetchText(`${BASE_URL5}/anime?search=${encodeURIComponent(title)}`, {
        headers: HEADERS3,
        signal: AbortSignal.timeout(8e3)
      });
      const items = parseJsonNamedArg(searchHtml, "items");
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item?.slug && !seenSlugs.has(item.slug)) {
            seenSlugs.add(item.slug);
            allFoundItems.push(item);
          }
        }
      }
      if (allFoundItems.length >= 3) break;
    }
    if (!allFoundItems.length) return null;
    const cleanTargets = titles.map(cleanTitle2).filter(Boolean);
    let matched = null;
    for (const item of allFoundItems) {
      const itemTitles = [item.main_title, ...Object.values(item.title_list || {})].map(cleanTitle2).filter(Boolean);
      const hasExact = cleanTargets.some((ct) => itemTitles.some((it) => it === ct));
      if (hasExact) {
        matched = item;
        break;
      }
    }
    if (!matched) matched = allFoundItems[0];
    if (!matched?.slug) return null;
    const watchUrl = `${BASE_URL5}/anime/${matched.slug}/${targetEpisode}`;
    const watchHtml = await fetchText(watchUrl, {
      headers: HEADERS3,
      signal: AbortSignal.timeout(8e3)
    });
    const player = parsePlayerData(watchHtml);
    const masterUrl = player?.src ? String(player.src).replace(/\\+\//g, "/") : null;
    if (!masterUrl || !masterUrl.startsWith("http")) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    if (masterUrl.includes(".m3u8")) {
      const variants = await resolveHlsVariants(masterUrl, PLAYBACK_HEADERS4);
      if (variants && variants.length) {
        for (const v of variants) {
          if (seen.has(v.url)) continue;
          seen.add(v.url);
          allUrls.push({
            url: v.url,
            server: `AniZone (${v.quality})`,
            quality: v.quality,
            type: "hls",
            headers: PLAYBACK_HEADERS4
          });
        }
      }
    }
    if (!seen.has(masterUrl)) {
      seen.add(masterUrl);
      allUrls.push({
        url: masterUrl,
        server: "AniZone",
        quality: "Auto",
        type: masterUrl.includes(".m3u8") ? "hls" : "mp4",
        headers: PLAYBACK_HEADERS4
      });
    }
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => parseQualityNumber(b.quality) - parseQualityNumber(a.quality));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL5, HEADERS3, PLAYBACK_HEADERS4;
var init_anizone = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/anizone.js"() {
    init_helpers();
    BASE_URL5 = "https://anizone.to";
    HEADERS3 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL5}/`,
      Origin: BASE_URL5
    };
    PLAYBACK_HEADERS4 = {
      Referer: `${BASE_URL5}/`,
      Origin: BASE_URL5
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/anv.js
var anv_exports = {};
__export(anv_exports, {
  getStream: () => getStream8
});
async function getShiroCookie() {
  if (cachedCookie && Date.now() < cookieExpiresAt) {
    return cachedCookie;
  }
  if (cookiePromise) return cookiePromise;
  cookiePromise = (async () => {
    try {
      let targetUrl = `${BASE_URL6}/anime/aoki-denshou-welsh-shedar-626fd-episode-5`;
      try {
        const xmlText = await fetchText(`${BASE_URL6}/recents.xml`, {
          signal: AbortSignal.timeout(3500)
        });
        const match2 = xmlText?.match(/<link>(https:\/\/anv\.to\/anime\/[^<]+)<\/link>/);
        if (match2?.[1]) targetUrl = match2[1];
      } catch {
      }
      const res = await fetch(targetUrl, {
        headers: {
          "User-Agent": USER_AGENT,
          Referer: `${BASE_URL6}/`,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        },
        signal: AbortSignal.timeout(4e3)
      });
      const getCookieHeader = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [res.headers.get("set-cookie")].filter(Boolean);
      for (const c of getCookieHeader) {
        const m = String(c).match(/shiro_watch=([^;]+)/);
        if (m) {
          cachedCookie = `shiro_watch=${m[1].trim()}`;
          cookieExpiresAt = Date.now() + 20 * 60 * 60 * 1e3;
          break;
        }
      }
      return cachedCookie || "";
    } catch {
      return "";
    } finally {
      cookiePromise = null;
    }
  })();
  return cookiePromise;
}
async function resolveAnimeIds(title) {
  if (!title) return { malId: null, anilistId: null };
  try {
    const res = await fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        query: "query($search: String) { Media(search: $search, type: ANIME) { id idMal } }",
        variables: { search: title }
      }),
      signal: AbortSignal.timeout(5e3)
    });
    if (res.ok) {
      const data = await res.json();
      return {
        anilistId: data?.data?.Media?.id || null,
        malId: data?.data?.Media?.idMal || null
      };
    }
  } catch {
  }
  return { malId: null, anilistId: null };
}
async function getStream8(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  if (!meta?.isAnime) return null;
  const title = meta.title || (Array.isArray(meta.titles) ? meta.titles[0] : null);
  const { malId, anilistId } = await resolveAnimeIds(title);
  if (!anilistId) return null;
  const episode = isTv ? parseInt(e, 10) || 1 : 1;
  const cookie = await getShiroCookie();
  const requestHeaders = {
    "Content-Type": "application/json",
    Origin: BASE_URL6,
    Referer: `${BASE_URL6}/`,
    "User-Agent": USER_AGENT,
    ...cookie ? { Cookie: cookie } : {},
    Accept: "*/*"
  };
  try {
    const res = await fetch(`${BASE_URL6}/api/episode`, {
      method: "POST",
      headers: requestHeaders,
      body: JSON.stringify({
        anilistId,
        malId: malId || null,
        episode
      }),
      signal: AbortSignal.timeout(5e3)
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.status !== "ready" || !Array.isArray(data?.variants) || data.variants.length === 0) {
      return null;
    }
    const playbackHeaders = {
      Origin: BASE_URL6,
      Referer: `${BASE_URL6}/`,
      ...cookie ? { Cookie: cookie } : {},
      "User-Agent": USER_AGENT
    };
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const variant of data.variants) {
      const variantType = (variant.id || "sub").toLowerCase();
      const variantLabel = variant.label || (variantType === "dub" ? "Dub" : "Sub");
      const sources = Array.isArray(variant.sources) ? variant.sources : [];
      for (const src of sources) {
        if (!src?.url) continue;
        const fullUrl = src.url.startsWith("http") ? src.url : `${BASE_URL6}${src.url}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        const serverName = (src.label || "Default").trim();
        allUrls.push({
          url: fullUrl,
          server: `ANV - ${serverName} (${variantLabel})`,
          quality: "Auto",
          type: fullUrl.includes(".m3u8") ? "hls" : "mp4",
          headers: playbackHeaders
        });
      }
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL6, cachedCookie, cookieExpiresAt, cookiePromise;
var init_anv = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/anv.js"() {
    init_helpers();
    BASE_URL6 = "https://anv.to";
    cachedCookie = null;
    cookieExpiresAt = 0;
    cookiePromise = null;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/bingebang.js
var bingebang_exports = {};
__export(bingebang_exports, {
  getStream: () => getStream9
});
function sha2562(bytes) {
  const len = bytes.length;
  const padded = new Uint8Array(len + 9 + 63 >> 6 << 6);
  padded.set(bytes);
  padded[len] = 128;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(len * 8 / 4294967296));
  view.setUint32(padded.length - 4, len * 8 >>> 0);
  const H = new Int32Array([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  const w = new Int32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (e & f ^ ~e & g) + K256[i] + w[i] | 0;
      const t2 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
      h = g;
      g = f;
      f = e;
      e = d + t1 | 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 | 0;
    }
    H[0] += a;
    H[1] += b;
    H[2] += c;
    H[3] += d;
    H[4] += e;
    H[5] += f;
    H[6] += g;
    H[7] += h;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setInt32(i * 4, H[i]);
  return out;
}
function base64UrlDecode(v) {
  let s = v.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  s += "=".repeat((4 - s.length % 4) % 4);
  const bin = Buffer.from(s, "base64").toString("binary");
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function parseNumList(s) {
  return s.split(",").map((x) => parseInt(x, 10)).filter((x) => !isNaN(x));
}
function decryptXorBlock(html) {
  if (!html) return null;
  const km = /k\s*=\s*\[([0-9,\s]+)\]/i.exec(html) || /key\s*=\s*\[([0-9,\s]+)\]/i.exec(html) || /const\s+k\s*=\s*\[([0-9,\s]+)\]/i.exec(html);
  const dm = /d\s*=\s*\[([0-9,\s]+)\]/i.exec(html) || /data\s*=\s*\[([0-9,\s]+)\]/i.exec(html) || /const\s+d\s*=\s*\[([0-9,\s]+)\]/i.exec(html);
  if (!km || !dm) return null;
  const key = parseNumList(km[1]);
  const data = parseNumList(dm[1]);
  if (!key.length || !data.length) return null;
  return decoder.decode(Uint8Array.from(data, (x, i) => (x ^ key[i % key.length]) & 255));
}
function decryptPayload(body, ticket) {
  const m = /"enc":"([^"]+)"/.exec(body);
  if (!m) return body;
  let raw2;
  try {
    raw2 = base64UrlDecode(m[1]);
  } catch {
    return body;
  }
  if (raw2.length <= 48) return body;
  const payload = raw2.subarray(16);
  const seed = "9e2b7c41a0f6d85b3c1e7a94f25d0b86";
  const block = new Uint8Array(52);
  block.set(sha2562(encoder.encode(seed + ticket)));
  block.set(raw2.subarray(0, 16), 32);
  const counterView = new DataView(block.buffer, 48, 4);
  const out = new Uint8Array(payload.length);
  for (let pos = 0, counter = 0; pos < payload.length; pos += 32, counter++) {
    counterView.setUint32(0, counter);
    const stream = sha2562(block);
    const n = Math.min(32, payload.length - pos);
    for (let i = 0; i < n; i++) out[pos + i] = payload[pos + i] ^ stream[i];
  }
  return decoder.decode(out);
}
function normalizeTitle(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function parseStreamQuality(raw2) {
  const s = String(raw2 || "").toLowerCase();
  if (s.includes("2160") || s.includes("4k")) return "4K";
  if (s.includes("1440") || s.includes("2k")) return "1440p";
  if (s.includes("1080") || s.includes("full hd") || s.includes("fhd")) return "1080p";
  if (s.includes("720") || s.includes("hd")) return "720p";
  if (s.includes("480") || s.includes("sd")) return "480p";
  return raw2 || "Auto";
}
async function findWatchUrl({ title, year, tmdbId, isTv, apiKey }) {
  const searchQueries = /* @__PURE__ */ new Set();
  if (title) searchQueries.add(title);
  if (tmdbId && searchQueries.size === 0) {
    try {
      const tmdbKey = apiKey || "45dbdd5e714da212424bda0336167447";
      const tmdbUrl = `https://api.themoviedb.org/3/${isTv ? "tv" : "movie"}/${tmdbId}?api_key=${tmdbKey}`;
      const res = await fetch(tmdbUrl, { signal: AbortSignal.timeout(3e3) });
      const data = await res.json();
      if (data?.title) searchQueries.add(data.title);
      if (data?.name) searchQueries.add(data.name);
      if (data?.original_title) searchQueries.add(data.original_title);
      if (data?.original_name) searchQueries.add(data.original_name);
    } catch {
    }
  }
  for (const q of searchQueries) {
    try {
      const searchRes = await fetch(
        `${BASE_URL7}/api/search/multi?query=${encodeURIComponent(q)}`,
        { headers: HEADERS4, signal: AbortSignal.timeout(4e3) }
      );
      const searchData = await searchRes.json();
      const results = (searchData?.results || []).filter(
        (r) => r && r.url && r.media_type === "tv" === isTv
      );
      if (tmdbId) {
        const byId = results.find(
          (r) => String(r.id) === String(tmdbId) || String(r.tmdb_id) === String(tmdbId)
        );
        if (byId) return byId.url;
      }
      const wanted = normalizeTitle(q);
      let best = null;
      let bestScore = 0;
      for (const r of results) {
        const t = normalizeTitle(r.title || r.name);
        let score = 0;
        if (t === wanted) score = 100;
        else if (t.startsWith(wanted) || wanted.startsWith(t)) score = 60;
        if (score && year && r.year && Math.abs(r.year - parseInt(year, 10)) <= 1) score += 20;
        if (score > bestScore) {
          bestScore = score;
          best = r;
        }
      }
      if (bestScore >= 60 && best?.url) {
        return best.url;
      }
    } catch {
    }
  }
  return null;
}
async function getStream9(args) {
  const { id, s, e, sdk: sdk2, title: initialTitle, year: initialYear } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const season = parseInt(s, 10) || 1;
  const episode = parseInt(e, 10) || 1;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey).catch(() => null);
  const title = initialTitle || meta?.title || "";
  const year = initialYear || meta?.year || "";
  try {
    const watchUrl = await findWatchUrl({ title, year, tmdbId: id, isTv });
    if (!watchUrl) return null;
    const playBase = (watchUrl.startsWith("http") ? watchUrl : `${BASE_URL7}${watchUrl[0] === "/" ? "" : "/"}${watchUrl}`).replace("/watch/", "/play/");
    const playUrl = isTv ? `${playBase}/${season}/${episode}` : playBase;
    const pageRes = await fetch(playUrl, {
      headers: PAGE_HEADERS,
      signal: AbortSignal.timeout(5e3)
    });
    const html = await pageRes.text();
    let ticket = null;
    const decryptedConfig = decryptXorBlock(html);
    if (decryptedConfig) {
      const ticketMatch = /ticket:\s*"([^"]+)"/.exec(decryptedConfig) || /ticket:\s*'([^']+)'/.exec(decryptedConfig) || /"ticket"\s*:\s*"([^"]+)"/.exec(decryptedConfig) || /ticket=([a-zA-Z0-9_-]+)/.exec(decryptedConfig);
      if (ticketMatch) ticket = ticketMatch[1];
    }
    if (!ticket) {
      const jsonMatch = /"ticket"\s*:\s*"([^"]{20,})"/.exec(html);
      if (jsonMatch) ticket = jsonMatch[1];
    }
    const playerHeaders = {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/plain, */*",
      Referer: playUrl,
      Origin: BASE_URL7,
      "X-BB-Player": "1"
    };
    if (ticket) {
      playerHeaders["X-BB-Ticket"] = ticket;
    }
    const csrfMatch = /name="csrf" content="([^"]+)"/.exec(html) || /csrf-token" content="([^"]+)"/.exec(html);
    if (csrfMatch && csrfMatch[1]) {
      playerHeaders["X-CSRF-Token"] = csrfMatch[1];
    }
    const sourcesRes = await fetch(`${BASE_URL7}/api/player/sources`, {
      headers: playerHeaders,
      signal: AbortSignal.timeout(5e3)
    });
    const sourcesBody = await sourcesRes.text();
    const decryptedSources = decryptPayload(sourcesBody, ticket);
    let sourcesData;
    try {
      sourcesData = JSON.parse(decryptedSources);
    } catch {
      return null;
    }
    const rawServers = sourcesData.servers || [];
    if (!Array.isArray(rawServers) || rawServers.length === 0) return null;
    const servers = rawServers.filter((s2) => {
      const idLower = String(s2.id || "").toLowerCase();
      const labelLower = String(s2.label || "").toLowerCase();
      return idLower.includes("ymovies") || idLower.includes("nepu") || labelLower === "yildun" || labelLower === "nashira";
    });
    if (servers.length === 0) return null;
    const resolvePromises = servers.map(async (server, index) => {
      const idLower = String(server.id || "").toLowerCase();
      let serverLabel = server.label || `Server ${index + 1}`;
      if (idLower.includes("ymovies") || serverLabel.toLowerCase() === "yildun") {
        serverLabel = "YMovies";
      } else if (idLower.includes("nepu") || serverLabel.toLowerCase() === "nashira") {
        serverLabel = "Nepu";
      }
      if (!server.source_url) return null;
      try {
        const resolveUrl = `${BASE_URL7}/api/player/resolve?src=${encodeURIComponent(server.source_url)}`;
        const resolveRes = await fetch(resolveUrl, {
          headers: playerHeaders,
          signal: AbortSignal.timeout(6e3)
        });
        const resolveBody = await resolveRes.text();
        const decryptedResolve = decryptPayload(resolveBody, ticket);
        const r = JSON.parse(decryptedResolve);
        if (!r || !r.url) return null;
        const subtitles = [];
        if (Array.isArray(r.subtitles)) {
          for (const sub of r.subtitles) {
            if (sub && sub.url) {
              subtitles.push({
                url: sub.url,
                language: sub.label || sub.lang || "English",
                name: sub.label || sub.lang || "English"
              });
            }
          }
        }
        const rawQuality = r.quality || server.quality || "Auto";
        const quality = parseStreamQuality(rawQuality);
        return {
          url: r.url,
          server: `BingeBang \xB7 ${serverLabel}`,
          quality,
          type: r.url.includes(".m3u8") ? "hls" : "mp4",
          headers: PLAYBACK_HEADERS5,
          subtitles: subtitles.length > 0 ? subtitles : void 0
        };
      } catch {
        return null;
      }
    });
    const resolvedList = await Promise.all(resolvePromises);
    const allUrls = resolvedList.filter(Boolean);
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var encoder, decoder, K256, rotr, BASE_URL7, HEADERS4, PAGE_HEADERS, PLAYBACK_HEADERS5;
var init_bingebang = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/bingebang.js"() {
    init_helpers();
    encoder = new TextEncoder();
    decoder = new TextDecoder();
    K256 = new Int32Array([
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580,
      3835390401,
      4022224774,
      264347078,
      604807628,
      770255983,
      1249150122,
      1555081692,
      1996064986,
      2554220882,
      2821834349,
      2952996808,
      3210313671,
      3336571891,
      3584528711,
      113926993,
      338241895,
      666307205,
      773529912,
      1294757372,
      1396182291,
      1695183700,
      1986661051,
      2177026350,
      2456956037,
      2730485921,
      2820302411,
      3259730800,
      3345764771,
      3516065817,
      3600352804,
      4094571909,
      275423344,
      430227734,
      506948616,
      659060556,
      883997877,
      958139571,
      1322822218,
      1537002063,
      1747873779,
      1955562222,
      2024104815,
      2227730452,
      2361852424,
      2428436474,
      2756734187,
      3204031479,
      3329325298
    ]);
    rotr = (x, n) => x >>> n | x << 32 - n;
    BASE_URL7 = "https://bingebang.sx";
    HEADERS4 = {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/plain, */*",
      Referer: `${BASE_URL7}/`
    };
    PAGE_HEADERS = {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      Referer: `${BASE_URL7}/`
    };
    PLAYBACK_HEADERS5 = {
      Referer: `${BASE_URL7}/`,
      "User-Agent": USER_AGENT
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/braflix.js
var braflix_exports = {};
__export(braflix_exports, {
  getStream: () => getStream10
});
async function getStream10(args) {
  const { id, s, e } = args || {};
  const idNum = parseInt(id, 10);
  if (!idNum) return null;
  const isTv = s != null && e != null;
  const targetSeason = isTv ? s || 1 : 1;
  const targetEpisode = isTv ? e || 1 : 1;
  const path = isTv ? `/api/play/tv/${idNum}/${targetSeason}/${targetEpisode}` : `/api/play/movie/${idNum}`;
  try {
    const res = await fetch(`${BASE_URL8}${path}`, {
      headers: HEADERS5,
      signal: AbortSignal.timeout(1e4)
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.status !== "ready" || !data.result?.file?.stream) {
      return null;
    }
    const rawStreamPath = data.result.file.stream;
    const fullStreamUrl = rawStreamPath.startsWith("http") ? rawStreamPath : `${BASE_URL8}${rawStreamPath}`;
    const qualityRaw = String(data.result.source?.quality || "1080,720,480");
    const qualityParts = qualityRaw.split(",").map((q) => q.trim()).filter(Boolean);
    const maxQ = qualityParts.reduce((acc, curr) => {
      const num = parseInt(curr, 10);
      return num > acc ? num : acc;
    }, 0);
    const quality = maxQ > 0 ? `${maxQ}p` : "Auto";
    const qualitySummary = qualityParts.length > 0 ? qualityParts.map((q) => `${q}p`).join("/") : "DASH";
    const streamType = fullStreamUrl.includes(".mpd") ? "dash" : fullStreamUrl.includes(".m3u8") ? "hls" : "dash";
    const allUrls = [{
      url: fullStreamUrl,
      server: `Braflix - DASH (${qualitySummary})`,
      quality,
      type: streamType,
      headers: PLAYBACK_HEADERS6
    }];
    return {
      url: fullStreamUrl,
      headers: PLAYBACK_HEADERS6,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL8, UA3, HEADERS5, PLAYBACK_HEADERS6;
var init_braflix = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/braflix.js"() {
    BASE_URL8 = "https://braflix.dev";
    UA3 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS5 = {
      Origin: BASE_URL8,
      Referer: `${BASE_URL8}/`,
      "User-Agent": UA3,
      Accept: "application/json, text/plain, */*"
    };
    PLAYBACK_HEADERS6 = {
      Origin: BASE_URL8,
      Referer: `${BASE_URL8}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/castle.js
var castle_exports = {};
__export(castle_exports, {
  CASTLE_PLAYBACK_HEADERS: () => CASTLE_PLAYBACK_HEADERS,
  getStream: () => getStream11
});
import crypto2 from "node:crypto";
function safeJsonParse(text) {
  const safe = text.replace(/:(\s*)(-?\d{16,})(\s*[,}\]])/g, ':$1"$2"$3');
  return JSON.parse(safe);
}
async function getStream11(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const scraper = new CastleScraper(resolveTmdbKey(args, sdk2));
  const tmdbId = parseInt(String(id), 10);
  const season = s != null ? parseInt(String(s), 10) : 0;
  const episode = e != null ? parseInt(String(e), 10) : 0;
  const streams = await scraper.fetchSources(tmdbId, season, episode).catch(() => []);
  if (!streams || !streams.length) return null;
  const seen = /* @__PURE__ */ new Set();
  const allUrls = [];
  for (const item of streams) {
    if (!item?.url || seen.has(item.url)) continue;
    seen.add(item.url);
    allUrls.push({
      url: item.url,
      server: item.name || "Castle",
      quality: item.quality || "Auto",
      type: item.url.includes(".m3u8") ? "hls" : item.url.includes(".mpd") ? "dash" : "mp4",
      headers: CASTLE_PLAYBACK_HEADERS
    });
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var TMDB_BASE_URL, CASTLE_BASE, PKG, CHANNEL, CLIENT, LANG, SUFFIX, APK_SIGN_KEY, WORKING_HEADERS, CASTLE_PLAYBACK_HEADERS, QUALITY_MAP, CastleScraper;
var init_castle = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/castle.js"() {
    init_helpers();
    TMDB_BASE_URL = "https://api.themoviedb.org/3";
    CASTLE_BASE = "https://api.hlowb.com";
    PKG = "com.external.castle";
    CHANNEL = "IndiaA";
    CLIENT = "1";
    LANG = "en-US";
    SUFFIX = "T!BgJB";
    APK_SIGN_KEY = "ED0955EB04E67A1D9F3305B95454FED485261475";
    WORKING_HEADERS = {
      "User-Agent": "okhttp/4.9.3",
      Accept: "application/json",
      "Accept-Language": "en-US,en;q=0.9",
      Connection: "Keep-Alive",
      Referer: CASTLE_BASE
    };
    CASTLE_PLAYBACK_HEADERS = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36",
      Accept: "video/webm,video/ogg,video/*;q=0.9,application/ogg;q=0.7,audio/*;q=0.6,*/*;q=0.5",
      "Accept-Language": "en-US,en;q=0.9",
      "Accept-Encoding": "identity",
      Connection: "keep-alive",
      "Sec-Fetch-Dest": "video",
      "Sec-Fetch-Mode": "no-cors",
      "Sec-Fetch-Site": "cross-site",
      DNT: "1"
    };
    QUALITY_MAP = { 1: "480p", 2: "720p", 3: "1080p" };
    CastleScraper = class {
      constructor(apiKey) {
        this.tmdbKey = apiKey || "439c478a771f35c05022f9feabcca01c";
        this.securityKey = null;
      }
      deriveKey(apiKeyB64) {
        const apiKeyBytes = Buffer.from(apiKeyB64, "base64");
        let keyMaterial = Buffer.concat([apiKeyBytes, Buffer.from(SUFFIX, "ascii")]);
        if (keyMaterial.length < 16) {
          keyMaterial = Buffer.concat([
            keyMaterial,
            Buffer.alloc(16 - keyMaterial.length)
          ]);
        } else if (keyMaterial.length > 16) {
          keyMaterial = keyMaterial.subarray(0, 16);
        }
        return keyMaterial;
      }
      decryptCastle(encryptedB64, securityKeyB64) {
        const aesKey = this.deriveKey(securityKeyB64);
        const iv = aesKey;
        const encrypted = Buffer.from(encryptedB64, "base64");
        const decipher = crypto2.createDecipheriv("aes-128-cbc", aesKey, iv);
        decipher.setAutoPadding(true);
        return Buffer.concat([
          decipher.update(encrypted),
          decipher.final()
        ]).toString("utf-8");
      }
      async request(url, init) {
        const r = await fetch(url, {
          ...init,
          headers: { ...WORKING_HEADERS, ...init?.headers || {} }
        });
        if (!r.ok) throw new Error(`Castle request failed ${r.status} for ${url}`);
        return r;
      }
      async extractCipher(response) {
        const text = (await response.text()).trim();
        if (!text) throw new Error("Empty response");
        try {
          const j = JSON.parse(text);
          if (j && typeof j.data === "string") return j.data.trim();
        } catch {
        }
        return text;
      }
      async decryptedJson(response, securityKey) {
        const cipher = await this.extractCipher(response);
        return safeJsonParse(this.decryptCastle(cipher, securityKey));
      }
      async getSecurityKey() {
        if (this.securityKey) return this.securityKey;
        const url = `${CASTLE_BASE}/v0.1/system/getSecurityKey/1?channel=${CHANNEL}&clientType=${CLIENT}&lang=${LANG}`;
        const r = await this.request(url);
        const data = await r.json();
        if (data.code !== 200 || !data.data) {
          throw new Error(`Security key API error: ${JSON.stringify(data)}`);
        }
        this.securityKey = data.data;
        return this.securityKey;
      }
      async searchCastle(securityKey, keyword, page = 1, size = 30) {
        const params = new URLSearchParams({
          channel: CHANNEL,
          clientType: CLIENT,
          keyword,
          lang: LANG,
          mode: "1",
          packageName: PKG,
          page: String(page),
          size: String(size)
        });
        const url = `${CASTLE_BASE}/film-api/v1.1.0/movie/searchByKeyword?${params}`;
        return this.decryptedJson(await this.request(url), securityKey);
      }
      async getDetails(securityKey, movieId) {
        const url = `${CASTLE_BASE}/film-api/v1.1/movie?channel=${CHANNEL}&clientType=${CLIENT}&lang=${LANG}&movieId=${movieId}&packageName=${PKG}`;
        return this.decryptedJson(await this.request(url), securityKey);
      }
      async getVideo2(securityKey, movieId, episodeId, resolution = 2) {
        const url = `${CASTLE_BASE}/film-api/v2.0.1/movie/getVideo2?clientType=${CLIENT}&packageName=${PKG}&channel=${CHANNEL}&lang=${LANG}`;
        const body = {
          mode: "1",
          appMarket: "GuanWang",
          clientType: "1",
          woolUser: "false",
          apkSignKey: APK_SIGN_KEY,
          androidVersion: "13",
          movieId: String(movieId),
          episodeId: String(episodeId),
          isNewUser: "true",
          resolution: String(resolution),
          packageName: PKG
        };
        const r = await this.request(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
        return this.decryptedJson(r, securityKey);
      }
      async getVideoV1(securityKey, movieId, episodeId, languageId, resolution = 2) {
        const params = new URLSearchParams({
          apkSignKey: APK_SIGN_KEY,
          channel: CHANNEL,
          clientType: CLIENT,
          episodeId: String(episodeId),
          lang: LANG,
          languageId: String(languageId),
          mode: "1",
          movieId: String(movieId),
          packageName: PKG,
          resolution: String(resolution)
        });
        const url = `${CASTLE_BASE}/film-api/v1.9.1/movie/getVideo?${params}`;
        return this.decryptedJson(await this.request(url), securityKey);
      }
      extractDataBlock(obj) {
        if (obj && typeof obj.data === "object" && obj.data) return obj.data;
        return obj && typeof obj === "object" ? obj : {};
      }
      qualityValue(quality) {
        if (!quality) return 0;
        let q = String(quality).toLowerCase();
        q = q.replace(/^(sd|hd|fhd|uhd|4k)\s*/, "").replace(/p$/, "").trim();
        if (q === "4k" || q === "2160") return 2160;
        const known = [1440, 1080, 720, 480, 360, 240];
        const n = parseInt(q, 10);
        if (known.includes(n)) return n;
        return n > 0 ? n : 0;
      }
      formatSize(size) {
        if (typeof size === "number" && size > 0) {
          return size > 1e9 ? `${(size / 1e9).toFixed(2)} GB` : `${Math.round(size / 1e6)} MB`;
        }
        return "Unknown";
      }
      async getTmdbDetails(tmdbId, mediaType) {
        const endpoint = mediaType === "tv" ? "tv" : "movie";
        const url = `${TMDB_BASE_URL}/${endpoint}/${tmdbId}?api_key=${this.tmdbKey}&append_to_response=external_ids`;
        const r = await this.request(url);
        const data = await r.json();
        const title = mediaType === "tv" ? data.name : data.title;
        const releaseDate = mediaType === "tv" ? data.first_air_date : data.release_date;
        const year = releaseDate ? parseInt(String(releaseDate).split("-")[0], 10) : null;
        return { title, year, tmdbId };
      }
      findMovieId(searchResult, tmdbInfo) {
        const data = this.extractDataBlock(searchResult);
        const rows = data.rows || [];
        if (!rows.length) throw new Error("No search results found");
        const searchTitle = (tmdbInfo.title || "").toLowerCase();
        for (const item of rows) {
          const itemTitle = String(item.title || item.name || "").toLowerCase();
          if (itemTitle && (itemTitle.includes(searchTitle) || searchTitle.includes(itemTitle))) {
            const id2 = item.id || item.redirectId || item.redirectIdStr;
            if (id2) return String(id2);
          }
        }
        const first = rows[0];
        const id = first.id || first.redirectId || first.redirectIdStr;
        if (id) return String(id);
        throw new Error("Could not extract movie ID from search results");
      }
      processVideoResponse(videoData, media, season, episode, resolution, languageInfo) {
        const streams = [];
        const data = this.extractDataBlock(videoData);
        const videoUrl = data.videoUrl;
        if (!videoUrl) return streams;
        let mediaTitle = media.title || "Unknown";
        if (media.year) mediaTitle += ` (${media.year})`;
        if (season && episode) {
          mediaTitle = `${media.title} S${String(season).padStart(2, "0")}E${String(
            episode
          ).padStart(2, "0")}`;
        }
        const quality = QUALITY_MAP[resolution] || `${resolution}p`;
        if (Array.isArray(data.videos)) {
          for (const video of data.videos) {
            let q = String(
              video.resolutionDescription || video.resolution || quality
            ).replace(/^(SD|HD|FHD)\s+/i, "");
            const name = languageInfo ? `Castle ${languageInfo} - ${q}` : `Castle - ${q}`;
            streams.push({
              name,
              title: mediaTitle,
              url: video.url || videoUrl,
              quality: q,
              size: this.formatSize(video.size),
              provider: "castle"
            });
          }
        } else {
          const name = languageInfo ? `Castle ${languageInfo} - ${quality}` : `Castle - ${quality}`;
          streams.push({
            name,
            title: mediaTitle,
            url: videoUrl,
            quality,
            size: this.formatSize(data.size),
            provider: "castle"
          });
        }
        return streams;
      }
      async fetchSources(tmdbId, season = 0, episode = 0) {
        const mediaType = season && episode ? "tv" : "movie";
        try {
          const tmdbInfo = await this.getTmdbDetails(tmdbId, mediaType);
          const securityKey = await this.getSecurityKey();
          const searchTerm = tmdbInfo.year ? `${tmdbInfo.title} ${tmdbInfo.year}` : tmdbInfo.title;
          const searchResult = await this.searchCastle(securityKey, searchTerm);
          let movieId = this.findMovieId(searchResult, tmdbInfo);
          let details = await this.getDetails(securityKey, movieId);
          if (mediaType === "tv") {
            const data2 = this.extractDataBlock(details);
            const seasons = data2.seasons || [];
            const s = seasons.find((x) => x.number === season);
            if (s && s.movieId && String(s.movieId) !== movieId) {
              movieId = String(s.movieId);
              details = await this.getDetails(securityKey, movieId);
            }
          }
          const data = this.extractDataBlock(details);
          const episodes = data.episodes || [];
          let episodeId = null;
          if (mediaType === "tv") {
            const ep = episodes.find((e) => e.number === episode);
            if (ep && ep.id) episodeId = String(ep.id);
          } else if (episodes.length) {
            episodeId = String(episodes[0].id);
          }
          if (!episodeId) throw new Error("Could not find episode ID");
          const epObj = episodes.find((e) => String(e.id) === episodeId);
          const tracks = epObj?.tracks || [];
          const resolution = 2;
          let allStreams = [];
          for (let i = 0; i < tracks.length; i++) {
            const track = tracks[i];
            const langName = track.languageName || track.abbreviate || `Lang${i + 1}`;
            if (track.existIndividualVideo && track.languageId) {
              try {
                const videoData = await this.getVideoV1(
                  securityKey,
                  movieId,
                  episodeId,
                  String(track.languageId),
                  resolution
                );
                const langStreams = this.processVideoResponse(
                  videoData,
                  tmdbInfo,
                  season,
                  episode,
                  resolution,
                  `[${langName}]`
                );
                allStreams.push(...langStreams);
              } catch {
              }
            }
          }
          if (!allStreams.length) {
            const videoData = await this.getVideo2(
              securityKey,
              movieId,
              episodeId,
              resolution
            );
            allStreams = this.processVideoResponse(
              videoData,
              tmdbInfo,
              season,
              episode,
              resolution,
              "[Shared]"
            );
          }
          allStreams.sort(
            (a, b) => this.qualityValue(b.quality) - this.qualityValue(a.quality)
          );
          return allStreams;
        } catch {
          return [];
        }
      }
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/chillflix.js
var chillflix_exports = {};
__export(chillflix_exports, {
  getStream: () => getStream12
});
function qualityWeight(q) {
  const s = String(q || "").toLowerCase();
  if (s.includes("4k") || s.includes("2160") || s.includes("uhd")) return 2160;
  if (s.includes("1440") || s.includes("2k")) return 1440;
  if (s.includes("1080") || s.includes("fhd")) return 1080;
  if (s.includes("720") || s.includes("hd")) return 720;
  if (s.includes("480") || s.includes("sd")) return 480;
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function isDecoy(url) {
  return /\/hm-decoy\/|\/promo\//i.test(url);
}
async function getStream12(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const timeout = args?.config?.timeout || 25e3;
  const referer = isTv ? `${BASE_URL9}/embed/tv/${id}/${s}/${e}?autoplay=true&watchparty=false&title=false&parent_origin=https%3A%2F%2Fwww.chillflix.lol` : `${BASE_URL9}/embed/movie/${id}?autoplay=true&watchparty=false&title=false&parent_origin=https%3A%2F%2Fwww.chillflix.lol`;
  const requestHeaders = {
    ...HEADERS6,
    Referer: referer
  };
  const baseParams = new URLSearchParams({
    type,
    tmdbId: String(id)
  });
  if (isTv) {
    baseParams.set("season", String(s));
    baseParams.set("episode", String(e));
  }
  const tasks = [
    async () => {
      const data = await fetchJson(`${BASE_URL9}/api/cinepro/sources?${baseParams.toString()}`, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(timeout)
      });
      return { type: "cinepro", data };
    },
    async () => {
      const data = await fetchJson(`${BASE_URL9}/api/playback/vaplayer-resolve?${baseParams.toString()}`, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(12e3)
      });
      return { type: "vaplayer", data };
    },
    async () => {
      const data = await fetchJson(`${BASE_URL9}/api/4k/resolve?${baseParams.toString()}`, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(12e3)
      });
      return { type: "4k", data };
    },
    ...FAST_PROVIDERS.map((prov) => async () => {
      const params = new URLSearchParams(baseParams);
      params.set("provider", prov);
      const data = await fetchJson(`${BASE_URL9}/api/cinepro/sources?${params.toString()}`, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(timeout)
      });
      return { type: "cinepro", data };
    })
  ];
  const results = await Promise.allSettled(tasks.map((t) => t().catch(() => null)));
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const res of results) {
    if (res.status !== "fulfilled" || !res.value?.data) continue;
    const { type: resType, data } = res.value;
    if (resType === "cinepro") {
      const sources = Array.isArray(data.sources) ? data.sources : [];
      for (const item of sources) {
        if (!item?.url) continue;
        let streamUrl = item.url;
        if (streamUrl.startsWith("/")) {
          streamUrl = `${BASE_URL9}${streamUrl}`;
        }
        if (!streamUrl.startsWith("http") || seen.has(streamUrl) || isDecoy(streamUrl)) continue;
        seen.add(streamUrl);
        const providerName = item.provider?.name || item.provider?.id || "Direct";
        let quality = item.quality ? String(item.quality).trim() : "Auto";
        if (/^\d+$/.test(quality)) quality = `${quality}p`;
        const lang = item.audioTracks?.[0]?.language || item.audioTracks?.[0]?.label;
        const langLabel = lang && !/original/i.test(lang) ? ` (${lang})` : "";
        allUrls.push({
          url: streamUrl,
          server: `ChillFlix - ${providerName} ${quality}${langLabel}`,
          quality,
          type: item.type || (streamUrl.includes(".m3u8") ? "hls" : "mp4"),
          headers: PLAYBACK_HEADERS7
        });
      }
    } else if (resType === "vaplayer") {
      const streams = Array.isArray(data.streams) ? data.streams : Array.isArray(data.urls) ? data.urls : [];
      for (const rawUrl of streams) {
        const streamUrl = String(rawUrl || "").trim();
        if (!streamUrl.startsWith("http") || seen.has(streamUrl) || isDecoy(streamUrl)) continue;
        seen.add(streamUrl);
        allUrls.push({
          url: streamUrl,
          server: "ChillFlix - VAPlayer",
          quality: "Auto",
          type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
          headers: {
            "User-Agent": USER_AGENT,
            Referer: data.referer || `${VAPLAYER_ORIGIN}/`,
            Origin: VAPLAYER_ORIGIN
          }
        });
      }
    } else if (resType === "4k") {
      const streams = Array.isArray(data.streams) ? data.streams : [];
      for (const item of streams) {
        const streamUrl = String(item?.url || "").trim();
        if (!streamUrl.startsWith("http") || seen.has(streamUrl) || isDecoy(streamUrl)) continue;
        seen.add(streamUrl);
        const quality = item.quality || "4K";
        allUrls.push({
          url: streamUrl,
          server: `ChillFlix - 4K (${quality})`,
          quality,
          type: item.type || (streamUrl.includes(".m3u8") ? "hls" : "mp4"),
          headers: PLAYBACK_HEADERS7
        });
      }
    }
  }
  if (!allUrls.length) return null;
  allUrls.sort((a, b) => qualityWeight(b.quality) - qualityWeight(a.quality));
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL9, VAPLAYER_ORIGIN, HEADERS6, PLAYBACK_HEADERS7, FAST_PROVIDERS;
var init_chillflix = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/chillflix.js"() {
    init_helpers();
    BASE_URL9 = "https://www.chillflix.pw";
    VAPLAYER_ORIGIN = "https://nextgencloudfabric.com";
    HEADERS6 = {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9",
      Origin: BASE_URL9
    };
    PLAYBACK_HEADERS7 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL9}/`,
      Origin: BASE_URL9
    };
    FAST_PROVIDERS = ["novahd", "cinesu", "filesun", "notorrent"];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/cinebros.js
var cinebros_exports = {};
__export(cinebros_exports, {
  getStream: () => getStream13
});
function parseJsonStream(text) {
  if (!text) return [];
  const items = [];
  let depth = 0;
  let inString = false;
  let escape2 = false;
  let startIndex = -1;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (escape2) {
      escape2 = false;
      continue;
    }
    if (char === "\\") {
      escape2 = true;
      continue;
    }
    if (char === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (char === "{") {
        if (depth === 0) startIndex = i;
        depth++;
      } else if (char === "}") {
        depth--;
        if (depth === 0 && startIndex !== -1) {
          const chunk = text.slice(startIndex, i + 1);
          try {
            items.push(JSON.parse(chunk));
          } catch {
          }
          startIndex = -1;
        }
      }
    }
  }
  return items;
}
function getStreamScore(item) {
  let score = 0;
  const qMatch = String(item.quality || "").match(/\d+/);
  if (qMatch) score += parseInt(qMatch[0], 10);
  if (item.url && item.url.includes("/stream/")) score += 1e4;
  if (item.url && item.url.includes("blob=")) score -= 5e3;
  return score;
}
async function getStream13(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey).catch(() => null);
  const title = args?.title || meta?.title || "";
  const year = args?.year || meta?.year || "";
  const runtime = args?.runtime || meta?.runtime || (isTv ? "24" : "90");
  const params = new URLSearchParams({
    tmdbId: String(id),
    type: isTv ? "tv" : "movie",
    title: title || String(id)
  });
  if (isTv) {
    params.set("seasonId", String(s || 1));
    params.set("episodeId", String(e || 1));
  }
  if (year) params.set("year", String(year));
  if (runtime) params.set("runtime", String(runtime));
  const referer = isTv ? `${BASE_URL10}/watch/tv/${id}/${s || 1}/${e || 1}` : `${BASE_URL10}/watch/movie/${id}`;
  const targetUrl = `${BASE_URL10}/api/streams?${params.toString()}`;
  try {
    const res = await fetch(targetUrl, {
      headers: {
        ...HEADERS7,
        Referer: referer
      },
      signal: AbortSignal.timeout(args?.config?.timeout || 25e3)
    });
    if (!res.ok) return null;
    const text = await res.text();
    const items = parseJsonStream(text);
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of items) {
      const streamUrl = item?.url;
      if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http")) {
        continue;
      }
      if (seen.has(streamUrl)) continue;
      seen.add(streamUrl);
      let quality = "Auto";
      if (item.quality) {
        const qStr = String(item.quality).trim();
        quality = /^\d+$/.test(qStr) ? `${qStr}p` : qStr;
      }
      const serverLabel = item.name ? `CineBros - ${item.name}` : `CineBros (${quality})`;
      const type = item.type || (streamUrl.includes(".m3u8") || streamUrl.includes("/stream/") ? "hls" : streamUrl.includes(".mpd") ? "dash" : "mp4");
      allUrls.push({
        url: streamUrl,
        server: serverLabel,
        quality,
        type,
        headers: PLAYBACK_HEADERS8
      });
    }
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => getStreamScore(b) - getStreamScore(a));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL10, HEADERS7, PLAYBACK_HEADERS8;
var init_cinebros = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/cinebros.js"() {
    init_helpers();
    BASE_URL10 = "https://cinebros.net";
    HEADERS7 = {
      "User-Agent": USER_AGENT,
      Accept: "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      Origin: BASE_URL10,
      Referer: `${BASE_URL10}/`
    };
    PLAYBACK_HEADERS8 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL10}/`,
      Origin: BASE_URL10
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/cinecat.js
var cinecat_exports = {};
__export(cinecat_exports, {
  getStream: () => getStream14
});
async function getStream14(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const url = isTv ? `${BASE_URL11}/cdn?tmdb=${id}&type=tv&season=${s}&episode=${e}` : `${BASE_URL11}/cdn?tmdb=${id}&type=movie`;
  try {
    const res = await fetchJson(url);
    if (!res || !res.ready || !res.url) return null;
    const headers = {
      Referer: "https://cinecat.eu/",
      Origin: "https://cinecat.eu"
    };
    const allUrls = [{
      url: res.url,
      server: "CineCat",
      quality: "Auto",
      type: res.url.includes(".m3u8") ? "hls" : "mp4",
      headers
    }];
    return {
      url: res.url,
      headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL11;
var init_cinecat = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/cinecat.js"() {
    init_helpers();
    BASE_URL11 = "https://zcdn3.c3204a347-edge.workers.dev";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/cinesrc.js
var cinesrc_exports = {};
__export(cinesrc_exports, {
  getStream: () => getStream15
});
async function solveStage1(challenge1, seed) {
  const K2 = [
    1187432225,
    1110491921,
    404896285,
    1446550439,
    3567808771,
    130784815,
    1929928605,
    3526978079,
    598629085,
    1179042959,
    256772355,
    2156879665,
    2503822855,
    2116259839,
    1665504735,
    3411952385
  ];
  const SCHEDULES = [
    [0, 7, 6, 3, 2, 1, 5, 4, 0, 2, 4, 6, 5, 1, 7, 3],
    [5, 2, 1, 3, 0, 4, 6, 7, 4, 1, 0, 7, 3, 6, 5, 2],
    [4, 0, 2, 1, 5, 7, 6, 3, 2, 6, 0, 7, 4, 3, 5, 1],
    [5, 4, 7, 0, 2, 3, 1, 6, 5, 1, 4, 0, 7, 2, 3, 6],
    [4, 7, 0, 2, 1, 6, 5, 3, 6, 1, 3, 2, 0, 7, 4, 5],
    [0, 7, 2, 6, 3, 4, 5, 1, 6, 5, 0, 2, 7, 1, 4, 3],
    [0, 4, 5, 3, 1, 7, 2, 6, 3, 7, 5, 6, 1, 0, 2, 4],
    [7, 6, 0, 4, 2, 5, 1, 3, 7, 5, 3, 4, 2, 6, 0, 1]
  ];
  const PERMUTATIONS = [
    [3, 5, 1, 0, 2, 4],
    [2, 0, 4, 5, 3, 1],
    [1, 4, 5, 3, 0, 2],
    [2, 0, 1, 5, 4, 3],
    [4, 2, 1, 0, 3, 5],
    [5, 0, 2, 1, 3, 4],
    [4, 5, 1, 0, 3, 2],
    [4, 0, 3, 5, 1, 2]
  ];
  const u32 = (x2) => x2 >>> 0;
  const rotl2 = (x2, n2) => u32(x2 << (n2 & 31) | x2 >>> 32 - (n2 & 31));
  const imul2 = (a, b) => {
    const ah = a >>> 16 & 65535;
    const al = a & 65535;
    const bh = b >>> 16 & 65535;
    const bl = b & 65535;
    return u32(ah * bl + al * bh << 16) + al * bl;
  };
  const b64dec = (s2) => {
    const bin = atob(s2.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };
  const c = b64dec(challenge1.w);
  const view = new DataView(c.buffer);
  const mode = c[21];
  const diffVal = c[22];
  const var_ = c[23];
  const rnd = c[24];
  const m_b = c[25];
  const s_i = c[26];
  const p_i = c[27];
  const w0 = view.getUint32(0, true);
  const w1 = view.getUint32(4, true);
  const w2 = view.getUint32(8, true);
  const w3 = view.getUint32(12, true);
  const w = [w0, w1, w2, w3];
  const size = 1 << m_b;
  const s = new Uint32Array(size);
  let x = u32(w[var_ & 3] ^ K2[s_i] ^ imul2(K2[8 + s_i], var_ + 1));
  let y = u32(w[var_ + 1 & 3] ^ K2[15 - s_i]);
  for (let i = 0; i < size; i++) {
    x = u32(w[i + s_i & 3] + x + imul2(K2[i + var_ & 15], i + 1));
    x = u32(x ^ x << 13);
    x = u32(x ^ x >>> 17);
    x = u32(x ^ x << 5);
    y = rotl2(imul2(K2[i + 9 & 15], i + 3) ^ y ^ x, i + var_ + s_i);
    s[i] = u32(imul2(K2[i + 5 & 15], i ^ var_) ^ rotl2(w[i + var_ & 3], i + s_i) ^ x ^ y);
  }
  const seedBytes = new Uint8Array(seed.match(/.{1,2}/g).map((byte) => parseInt(byte, 16)));
  const msg = new Uint8Array(88);
  msg.set(c.slice(0, 16), 24);
  const cfg = m_b ^ 27433;
  msg[48] = 4;
  msg[49] = mode;
  msg[50] = var_;
  msg[51] = s_i;
  msg[52] = p_i;
  msg[53] = rnd;
  msg[54] = cfg & 255;
  msg[55] = cfg >> 8;
  msg.set(seedBytes, 56);
  const mask = size - 1;
  const sch = SCHEDULES[s_i];
  const perm = PERMUTATIONS[p_i];
  let n = 0n;
  while (true) {
    const lo = Number(n & 0xffffffffn);
    const hi = Number(n >> 32n);
    let ma = u32(w[0] ^ K2[var_] ^ lo);
    let mb = u32(rotl2(lo, var_ + 7) ^ w[2]);
    let mc = u32(w[1] ^ K2[8 + s_i] ^ hi);
    let md = u32(rotl2(lo ^ hi, s_i + 11) ^ w[3]);
    let me = u32(K2[s_i + var_] ^ lo ^ hi);
    let mf = u32(K2[15 - var_] ^ w[s_i & 3]);
    for (let r = 0; r < rnd; r++) {
      const i1 = u32(rotl2(mb, r + 1) ^ imul2(K2[r & 15], mf) ^ me ^ ma) & mask;
      const v1 = s[i1];
      const i2 = u32(rotl2(me, var_ + r + 3) ^ imul2(K2[r + 7 & 15], md) ^ mc ^ v1) & mask;
      const op = sch[r];
      if (op === 0) {
        ma = rotl2(u32(ma + md + v1), 5);
        mc = u32(imul2(mc ^ mf ^ ma, 1187432225) + mb);
      } else if (op === 1) {
        mb = rotl2(mc ^ me ^ mb ^ v1, 11);
        md = u32(imul2(mb ^ ma, 1110491921) + md);
      } else if (op === 2) {
        mc = rotl2(u32(mc + mb + v1), 17);
        ma = u32(imul2(md ^ mf ^ mc, 404896285) ^ ma);
      } else if (op === 3) {
        md = rotl2(ma ^ md ^ v1, 23);
        mb = u32(imul2(mc ^ me ^ md, 1446550439) + mb);
      } else if (op === 4) {
        ma = u32(imul2(ma ^ me ^ v1, -727158525) + rotl2(mb, 7));
        md = u32(rotl2(u32(mc + mf + ma), 13) ^ md);
      } else if (op === 5) {
        mc = u32(imul2(u32(mc + mf + v1), 130784815) ^ rotl2(md, 9));
        mb = u32(rotl2(ma ^ me ^ mc, 19) + mb);
      } else if (op === 6) {
        mb = u32(imul2(mb ^ mf ^ v1, 1929928605) + rotl2(ma, 3));
        mc = u32(rotl2(u32(md + me + mb), 15) ^ mc);
      } else {
        md = u32(imul2(u32(md + me + v1), -767989217) ^ rotl2(mc, 21));
        ma = u32(rotl2(mb ^ mf ^ md, 27) + ma);
      }
      const v2 = s[i2];
      if (((mf ^ r ^ v1) & 1) === 0) {
        mf = rotl2(u32(v2 + mf + ma), r + 5);
        me = u32(imul2(K2[8 + op], v2 ^ me ^ mf) + md);
      } else {
        me = rotl2(v2 ^ me ^ mb, r + 9);
        mf = u32(imul2(K2[op + 11 & 15], u32(v2 + mf + me)) ^ mc);
      }
    }
    const mArr = [ma, mc, mb, md, mf, me];
    const v = perm.map((idx) => mArr[idx]);
    const msgView = new DataView(msg.buffer);
    msgView.setUint32(0, v[0], true);
    msgView.setUint32(4, v[1], true);
    msgView.setUint32(8, v[2], true);
    msgView.setUint32(12, v[3], true);
    msgView.setUint32(16, v[4], true);
    msgView.setUint32(20, v[5], true);
    msgView.setBigUint64(40, n, true);
    const hashBuf = await crypto.subtle.digest("SHA-256", msg);
    const hashBytes = new Uint8Array(hashBuf);
    const b = Math.floor(diffVal / 8);
    const rBits = diffVal % 8;
    let ok = true;
    for (let i = 0; i < b; i++) {
      if (hashBytes[i] !== 0) {
        ok = false;
        break;
      }
    }
    if (ok && (rBits === 0 || hashBytes[b] >> 8 - rBits === 0)) {
      return `m4.${n.toString(16)}`;
    }
    n++;
  }
}
async function solveStage2(data) {
  const target = data.pack[0].split("").reverse().join("");
  const salt = data.pack[3].split("").reverse().join("");
  const r = data.pack[4].split("").reverse().join("");
  const b64decStr = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
  const body = b64decStr(r.split(".")[1]);
  const payload = b64decStr(body.split(".")[1]);
  const difficulty = JSON.parse(payload).d;
  const width = Math.floor((difficulty + 3) / 4);
  const limit = 1 << difficulty;
  for (let counter = 0; counter < limit; counter++) {
    const key = counter.toString(16).padStart(width, "0");
    const msgUint8 = new TextEncoder().encode(salt + key);
    const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const digest = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    if (digest === target) {
      return key;
    }
  }
  throw new Error("no solution found");
}
async function getStream15(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const url = isTv ? `https://cinesrc.st/embed/tv/${id}?s=${s}&e=${e}` : `https://cinesrc.st/embed/movie/${id}`;
  const headers = {
    Origin: "https://cinesrc.st",
    Referer: "https://cinesrc.st/",
    "Content-Type": "text/plain;charset=UTF-8",
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.37 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.37"
  };
  const fields = [type, id, s ? String(s) : null, e ? String(e) : null];
  const encoded = btoa(JSON.stringify(fields).replace(/ /g, "")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const bootstrapHeaders = { ...headers, "x-cs-q": encoded };
  const bootstrap = await fetchJson("https://cinesrc.st/api/c/bootstrap", {
    method: "POST",
    headers: bootstrapHeaders,
    body: "{}"
  });
  const cookies = {
    "x-cs-b": "20261014-a",
    "x-cs-q": encoded,
    "x-cs-r": bootstrap.r,
    "x-cs-p": bootstrap.p
  };
  const challenge1 = await fetchJson("https://cinesrc.st/api/c/issue", {
    headers: { ...headers, ...cookies }
  });
  const payload1 = {
    data: {
      url,
      user_agent: headers["User-Agent"],
      challenge_data: challenge1
    },
    type: "seed"
  };
  const seedRes = await fetchJson(`${API}/enc-cinesrc`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload1)
  });
  const seedData = seedRes.result;
  const solution1 = await solveStage1(challenge1, seedData.seed);
  const challenge2 = await fetchJson("https://cinesrc.st/api/c/stage2/issue", {
    headers: { ...headers, ...cookies }
  });
  const solution2 = await solveStage2(challenge2);
  const payload2 = {
    data: {
      url,
      user_agent: headers["User-Agent"],
      challenge_data: {
        stage1: { challenge: challenge1, solution: solution1 },
        stage2: { challenge: challenge2, solution: solution2 }
      },
      state: seedData.state
    },
    type: "encrypt"
  };
  const encryptRes = await fetchJson(`${API}/enc-cinesrc`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload2)
  });
  const encData = encryptRes.result;
  const token = `${encData.token}::c3::${cookies["x-cs-r"]}`;
  const nextActions = encData.headers;
  const providersText = await fetchText(url, {
    method: "POST",
    headers: { ...headers, ...cookies, "Next-Action": nextActions.getProviderList },
    body: JSON.stringify([])
  });
  const lines = providersText.split("\n");
  let providers = null;
  for (const rawLine of lines) {
    const colonIndex = rawLine.indexOf(":");
    if (colonIndex !== -1) {
      const candidate = rawLine.slice(colonIndex + 1).trim();
      if (candidate.startsWith("[") && candidate.endsWith("]")) {
        try {
          providers = JSON.parse(candidate);
          break;
        } catch {
        }
      }
    }
  }
  if (!Array.isArray(providers) || providers.length === 0) return null;
  const allUrls = [];
  for (const providerObj of providers) {
    const provider = providerObj.id;
    const streamPayload = [
      id,
      isTv ? "show" : type,
      isTv ? String(s) : "$undefined",
      isTv ? String(e) : "$undefined",
      token,
      provider
    ];
    let streamRes;
    try {
      streamRes = await fetchText(url, {
        method: "POST",
        headers: { ...headers, ...cookies, "Next-Action": nextActions.getStream },
        body: JSON.stringify(streamPayload)
      });
    } catch {
      continue;
    }
    if (!streamRes || streamRes.includes('"status":500') || streamRes.includes("invalid_challenge") || streamRes.length < 10) continue;
    let decryptRes;
    try {
      decryptRes = await fetchJson(`${API}/dec-cinesrc`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: streamRes, state: encData.state })
      });
    } catch {
      continue;
    }
    if (decryptRes && decryptRes.status === 200 && decryptRes.result) {
      let resultData = decryptRes.result;
      if (typeof resultData === "string") {
        try {
          resultData = JSON.parse(resultData);
        } catch {
        }
      }
      let streamUrl = null;
      if (Array.isArray(resultData?.url)) {
        streamUrl = resultData.url[0]?.url;
      } else if (typeof resultData?.url === "string") {
        streamUrl = resultData.url;
      } else if (resultData?.file) {
        streamUrl = resultData.file;
      } else if (Array.isArray(resultData?.sources)) {
        streamUrl = resultData.sources[0]?.url;
      }
      if (streamUrl) {
        if (streamUrl.startsWith("/")) {
          streamUrl = `https://cinesrc.st${streamUrl}`;
        }
        allUrls.push({
          url: streamUrl,
          server: `CineSrc - ${providerObj.name || provider}`,
          quality: "Auto",
          type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
          headers: resultData.headers || {
            Referer: "https://cinesrc.st/",
            Origin: "https://cinesrc.st"
          }
        });
        break;
      }
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var API;
var init_cinesrc = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/cinesrc.js"() {
    init_helpers();
    API = "https://enc-dec.app/api";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/cno.js
var cno_exports = {};
__export(cno_exports, {
  getStream: () => getStream16
});
async function getStream16(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const serverIndices = Array.from({ length: 50 }, (_, i) => i + 1);
  const headers = {
    Accept: "application/json, text/plain, */*",
    Referer: `${BASE_URL12}/`,
    Origin: BASE_URL12,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
  };
  const promises = serverIndices.map(async (serverNum) => {
    const url = isTv ? `${BASE_URL12}/api/s/${serverNum}/tv/${id}/${s}/${e}` : `${BASE_URL12}/api/s/${serverNum}/movie/${id}?v=3`;
    try {
      const raw2 = await fetchText(url, { headers });
      if (!raw2 || raw2.includes('"error":')) return null;
      if (raw2.includes("#EXTM3U")) {
        const lines = raw2.split("\n");
        let streamUrl = null;
        let quality = "Auto";
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (line.startsWith("#EXT-X-STREAM-INF:")) {
            const resMatch = line.match(/RESOLUTION=(\d+x\d+)/);
            if (resMatch) quality = resMatch[1];
            const nextLine = lines[i + 1]?.trim();
            if (nextLine && !nextLine.startsWith("#")) {
              streamUrl = nextLine;
              break;
            }
          }
        }
        if (!streamUrl) {
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith("#")) {
              streamUrl = trimmed;
              break;
            }
          }
        }
        if (streamUrl) {
          if (streamUrl.startsWith("/")) {
            streamUrl = `${BASE_URL12}${streamUrl}`;
          }
          return {
            url: streamUrl,
            server: `Cno - Server ${serverNum} (${quality})`,
            quality,
            type: "hls",
            headers: {
              Referer: `${BASE_URL12}/`,
              Origin: BASE_URL12
            }
          };
        }
      }
      try {
        const json = JSON.parse(raw2);
        const jsonUrl = json.url || json.file || json.stream;
        if (jsonUrl && typeof jsonUrl === "string" && jsonUrl.startsWith("http")) {
          return {
            url: jsonUrl,
            server: `Cno - Server ${serverNum} (${json.quality || "Auto"})`,
            quality: json.quality || "Auto",
            type: jsonUrl.includes(".m3u8") ? "hls" : "mp4",
            headers: {
              Referer: `${BASE_URL12}/`,
              Origin: BASE_URL12
            }
          };
        }
      } catch {
      }
    } catch {
    }
    return null;
  });
  const results = await Promise.all(promises);
  const allUrls = results.filter(Boolean);
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL12;
var init_cno = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/cno.js"() {
    init_helpers();
    BASE_URL12 = "https://cno.to";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/flaxmovies.js
var flaxmovies_exports = {};
__export(flaxmovies_exports, {
  getStream: () => getStream17
});
async function getStream17(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const allUrls = [];
  const endpoints = [
    async () => {
      const url = isTv ? `https://themoviebox.uk/api/resolve?type=tv&id=${id}&season=${s}&episode=${e}` : `https://themoviebox.uk/api/resolve?type=movie&id=${id}`;
      const res = await fetchJson(url);
      if (res?.success && Array.isArray(res.sources)) {
        for (const item of res.sources) {
          const streamUrl = item.url || item.original_url;
          if (streamUrl) {
            allUrls.push({
              url: streamUrl,
              server: `TheMovieBox - ${item.server || item.provider || "Server"}`,
              quality: "Auto",
              type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
              headers: {
                Referer: "https://themoviebox.uk/",
                Origin: "https://themoviebox.uk"
              }
            });
          }
        }
      }
    },
    async () => {
      const url = isTv ? `https://pro2.nabilekson.workers.dev/tv/${id}/${s}/${e}` : `https://pro2.nabilekson.workers.dev/movie/${id}`;
      const res = await fetchJson(url);
      if (res?.success && Array.isArray(res.primarySources)) {
        for (const item of res.primarySources) {
          const streamUrl = item.url || item.originalUrl;
          if (streamUrl) {
            allUrls.push({
              url: streamUrl,
              server: `CineBros - ${item.name || item.quality || "Server"}`,
              quality: item.quality || "Auto",
              type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
              headers: item.headers || {
                Referer: "https://pro2.nabilekson.workers.dev/",
                Origin: "https://pro2.nabilekson.workers.dev"
              }
            });
          }
        }
      }
    },
    async () => {
      const url = isTv ? `https://praxi.nabilekson.workers.dev/tv/${id}/${s}/${e}` : `https://praxi.nabilekson.workers.dev/movie/${id}`;
      const res = await fetchJson(url);
      if (res?.success && Array.isArray(res.primarySources)) {
        for (const item of res.primarySources) {
          const streamUrl = item.url || item.originalUrl;
          if (streamUrl) {
            allUrls.push({
              url: streamUrl,
              server: `Praxi - ${item.name || item.providerName || "Server"}`,
              quality: "Auto",
              type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
              headers: item.headers || {
                Referer: "https://praxi.nabilekson.workers.dev/",
                Origin: "https://praxi.nabilekson.workers.dev"
              }
            });
          }
        }
      }
    },
    async () => {
      const url = isTv ? `https://freakyniki.elaxo.lol/?tmdb_id=${id}&season=${s}&episode=${e}` : `https://freakyniki.elaxo.lol/?tmdb_id=${id}`;
      const res = await fetchJson(url);
      if (Array.isArray(res?.streams)) {
        for (const item of res.streams) {
          const streamUrl = item.url || item.raw_url;
          if (streamUrl) {
            allUrls.push({
              url: streamUrl,
              server: `FreakyNiki - ${item.server || item.provider || "Server"}`,
              quality: "Auto",
              type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
              headers: {
                Referer: "https://freakyniki.elaxo.lol/",
                Origin: "https://freakyniki.elaxo.lol"
              }
            });
          }
        }
      }
    }
  ];
  await Promise.allSettled(endpoints.map((fn) => fn().catch(() => {
  })));
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var init_flaxmovies = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/flaxmovies.js"() {
    init_helpers();
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/fmovies4u.js
var fmovies4u_exports = {};
__export(fmovies4u_exports, {
  getStream: () => getStream18
});
function extractStreams(data, providerName) {
  const list = [];
  if (!data) return list;
  const rawList = Array.isArray(data) ? data : Array.isArray(data.sources) ? data.sources : Array.isArray(data.streams) ? data.streams : Array.isArray(data.data?.sources) ? data.data.sources : Array.isArray(data.result?.sources) ? data.result.sources : [];
  for (const item of rawList) {
    const streamUrl = item?.url || item?.file || item?.src || (typeof item === "string" ? item : null);
    if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http")) continue;
    let quality = item.quality || item.label || "Auto";
    if (/^\d+$/i.test(quality)) quality = `${quality}p`;
    const type = item.type || item.format || (streamUrl.includes(".m3u8") ? "hls" : streamUrl.includes(".mpd") ? "dash" : "mp4");
    const server = item.name || item.server || providerName;
    list.push({
      url: streamUrl,
      server: `Fmovies4U - ${server}`,
      quality,
      type,
      headers: PLAYBACK_HEADERS9
    });
  }
  const singleUrl = data.url || data.file || data.src || data.stream?.url || data.stream;
  if (typeof singleUrl === "string" && singleUrl.startsWith("http")) {
    const type = data.type || (singleUrl.includes(".m3u8") ? "hls" : singleUrl.includes(".mpd") ? "dash" : "mp4");
    list.push({
      url: singleUrl,
      server: `Fmovies4U - ${providerName}`,
      quality: data.quality || "Auto",
      type,
      headers: PLAYBACK_HEADERS9
    });
  }
  return list;
}
async function getStream18(args) {
  const { id, s, e, title, year, imdbId, audio } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const baseParams = new URLSearchParams({
    tmdbId: String(id),
    mediaType: isTv ? "tv" : "movie",
    title: String(title || ""),
    year: String(year || ""),
    imdbId: String(imdbId || ""),
    audioPreference: audio || "sub"
  });
  if (isTv) {
    baseParams.set("season", String(s));
    baseParams.set("episode", String(e));
    baseParams.set("seasonTitle", `Season ${s}`);
  }
  const responses = await Promise.allSettled(
    PROVIDERS.map(async (provider) => {
      const res = await fetch(`${BASE_URL13}/api/sources/${provider}?${baseParams.toString()}`, {
        headers: HEADERS8,
        signal: AbortSignal.timeout(1e4)
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return { provider, data };
    })
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const r of responses) {
    if (r.status !== "fulfilled" || !r.value?.data) continue;
    const provName = r.value.provider.charAt(0).toUpperCase() + r.value.provider.slice(1);
    const extracted = extractStreams(r.value.data, provName);
    for (const item of extracted) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push(item);
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL13, UA4, HEADERS8, PLAYBACK_HEADERS9, PROVIDERS;
var init_fmovies4u = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/fmovies4u.js"() {
    BASE_URL13 = "https://fmfau.com";
    UA4 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS8 = {
      "User-Agent": UA4,
      Referer: `${BASE_URL13}/`,
      Origin: BASE_URL13,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS9 = {
      "User-Agent": UA4,
      Referer: `${BASE_URL13}/`,
      Origin: BASE_URL13
    };
    PROVIDERS = [
      "moovie",
      "mapple",
      "anikoto",
      "anikototv",
      "anistream",
      "aniwave",
      "animex",
      "yenime",
      "otakutsu",
      "vidnest",
      "phantomflix",
      "movy",
      "cinetaro",
      "filmu",
      "streamingunity",
      "vaultplayer",
      "vixsrc",
      "ernax",
      "watchflux",
      "xtream",
      "rarefilmm"
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/framextv.js
var framextv_exports = {};
__export(framextv_exports, {
  getStream: () => getStream19
});
async function getStream19(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const framexQuery = isTv ? `type=tv&id=${id}&season=${s}&episode=${e}&codecs=hevc` : `type=movie&id=${id}&codecs=hevc`;
  const framexUrls = [
    `${FRAMEX_BASE}/api/stream?${framexQuery}`,
    `${FRAMEX_BASE}/api/stream?${framexQuery}&provider=sparky`,
    `${FRAMEX_BASE}/api/stream?${framexQuery}&provider=titan`
  ];
  const streamOsBaseQuery = isTv ? `id=${id}&season=${s}&episode=${e}&kind=tv` : `id=${id}&kind=movie`;
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  const framexPromises = Promise.all(
    framexUrls.map(
      (url) => fetch(url, { headers: FRAMEX_HEADERS }).then((r) => r.ok ? r.json() : null).catch(() => null)
    )
  );
  const streamOsChecks = Promise.all(
    STREAMOS_SERVERS.slice(0, 8).map(async (server) => {
      const serverParam = server === "auto" ? "" : `&server=${server}`;
      const url = `${STREAMOS_BASE}/api/relay/hls?${streamOsBaseQuery}${serverParam}`;
      try {
        const res = await fetch(url, { method: "HEAD", headers: STREAMOS_HEADERS });
        if (res.ok) {
          return {
            url,
            server: `StreamOS - ${server.toUpperCase()}`,
            quality: "1080p",
            type: "hls",
            headers: STREAMOS_HEADERS
          };
        }
      } catch {
      }
      return null;
    })
  );
  const [framexResults, streamOsResults] = await Promise.all([framexPromises, streamOsChecks]);
  for (const data of framexResults) {
    if (!data?.success || !Array.isArray(data.sources)) continue;
    for (const src of data.sources) {
      if (!src?.url || seen.has(src.url)) continue;
      seen.add(src.url);
      allUrls.push({
        url: src.url,
        server: `FrameX - ${src.server || data.provider || "Direct"}`,
        quality: src.quality || "Auto",
        type: src.type || (src.url.includes(".m3u8") ? "hls" : "mp4"),
        headers: {
          "User-Agent": UA5,
          Referer: "https://framextv.cc/",
          Origin: "https://framextv.cc"
        }
      });
    }
  }
  for (const stream of streamOsResults) {
    if (stream && !seen.has(stream.url)) {
      seen.add(stream.url);
      allUrls.push(stream);
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var FRAMEX_BASE, STREAMOS_BASE, UA5, FRAMEX_HEADERS, STREAMOS_HEADERS, STREAMOS_SERVERS;
var init_framextv = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/framextv.js"() {
    FRAMEX_BASE = "https://api.framextv.cc";
    STREAMOS_BASE = "https://api.streamos.top";
    UA5 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    FRAMEX_HEADERS = {
      "User-Agent": UA5,
      Referer: "https://framextv.cc/",
      Origin: "https://framextv.cc",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    STREAMOS_HEADERS = {
      "User-Agent": UA5,
      Referer: "https://streamos.top/",
      Origin: "https://streamos.top"
    };
    STREAMOS_SERVERS = [
      "auto",
      "miami",
      "boise",
      "vegas",
      "reno",
      "oakland",
      "seattle",
      "phoenix",
      "atlanta",
      "portland",
      "austin",
      "dallas",
      "tampa",
      "orlando",
      "munich",
      "berlin",
      "france",
      "india",
      "mexico",
      "delhi"
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/fsonline.js
var fsonline_exports = {};
__export(fsonline_exports, {
  getSources: () => getSources,
  getStream: () => getStream20
});
async function getStream20(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  if (!apiKey) return null;
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    if (!meta?.titles?.length) return null;
    const query = meta.titles[0] + (meta.year ? ` ${meta.year}` : "");
    const searchHtml = await fetchText(`${ORIGIN}/?s=${encodeURIComponent(query)}`, { headers: HEADERS9 });
    const typeFolder = isTv ? "seriale" : "film";
    const linkMatch = searchHtml.match(new RegExp(`href=["'](https?://www3\\.fsonline\\.app/${typeFolder}/([^"'/]+)/)["']`, "i"));
    if (!linkMatch) return null;
    const targetPageUrl = isTv ? `${ORIGIN}/episoade/${linkMatch[2].replace(/-\d{4}$/, "")}-sezonul-${s}-episodul-${e}/` : linkMatch[1];
    const pageHtml = await fetchText(targetPageUrl, { headers: HEADERS9 });
    const movieId = (pageHtml.match(/movie-id=['"]([^'"]+)['"]/) || pageHtml.match(/movie-id=([^ >]+)/))?.[1];
    if (!movieId) return null;
    const ajaxHtml = await fetchText(AJAX_URL, {
      method: "POST",
      headers: {
        ...HEADERS9,
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        Referer: targetPageUrl
      },
      body: `action=lazy_player&movieID=${movieId}`
    });
    const allUrls = [];
    let idx = 0;
    while ((idx = ajaxHtml.indexOf('data-vs="', idx)) !== -1) {
      const embedStart = idx + 9;
      const embedEnd = ajaxHtml.indexOf('"', embedStart);
      const embedUrl = ajaxHtml.slice(embedStart, embedEnd);
      const spanStart = ajaxHtml.indexOf("<span>", embedEnd);
      const spanEnd = ajaxHtml.indexOf("</span>", spanStart);
      const serverLabel = ajaxHtml.slice(spanStart + 6, spanEnd).trim().toLowerCase();
      if (serverLabel.includes("filesun")) {
        try {
          const rHtml = await fetchText(embedUrl, {
            headers: { Referer: ORIGIN, "User-Agent": USER_AGENT }
          });
          const m3u8Match = rHtml.match(/file:\s*["'](https?:\/\/[^"']+\.m3u8[^"']*)["']/) || rHtml.match(/["']?file["']?:\s*["'](https?:\/\/[^"']+)["']/);
          if (m3u8Match) {
            const streamUrl = m3u8Match[1].replace(/\\\//g, "/");
            allUrls.push({
              url: streamUrl,
              server: "FSOnline - FileSuN",
              quality: "Auto",
              type: "hls",
              headers: {
                Referer: embedUrl,
                Origin: "https://player.fsonline.app",
                "User-Agent": USER_AGENT
              }
            });
          }
        } catch {
        }
      }
      idx = spanEnd;
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
async function getSources(args) {
  const stream = await getStream20(args);
  return stream?.allUrls ? [...new Set(stream.allUrls.map((u) => u.server))] : [];
}
var ORIGIN, AJAX_URL, HEADERS9;
var init_fsonline = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/fsonline.js"() {
    init_helpers();
    ORIGIN = "https://www3.fsonline.app";
    AJAX_URL = `${ORIGIN}/wp-admin/admin-ajax.php`;
    HEADERS9 = {
      "User-Agent": USER_AGENT,
      Origin: ORIGIN,
      Referer: `${ORIGIN}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/hdhub.js
var hdhub_exports = {};
__export(hdhub_exports, {
  getStream: () => getStream21
});
async function getStream21(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "series" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  const imdb = await resolveImdbId(id, isTv, apiKey);
  if (!imdb) return null;
  const config = btoa(JSON.stringify({ torbox: "unset", qualities: "2160p,1080p,720p", sort: "desc", catalogs: "featured,popular" }));
  const url = `${BASE_URL14}/${config}/stream/${type}/${imdb}${isTv ? `:${s}:${e}` : ""}.json`;
  const res = await fetchJson(url).catch(() => null);
  if (!res || !Array.isArray(res.streams) || !res.streams.length) return null;
  const validStreams = res.streams.filter((st) => {
    if (!st.url || !st.url.trim()) return false;
    const lower = st.url.toLowerCase();
    if (lower.includes("hubcloud") || lower.includes("pixeldrain.dev") || lower.endsWith(".zip")) return false;
    return true;
  });
  if (!validStreams.length) return null;
  const allUrls = validStreams.map((st) => ({
    url: st.url,
    server: `HDHub - ${st.name || "Server"}`,
    quality: "Auto",
    type: st.url.includes(".m3u8") ? "hls" : "mp4",
    headers: st.behaviorHints?.proxyHeaders?.request || void 0,
    skipProxy: st.behaviorHints?.notWebReady === false
  }));
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL14;
var init_hdhub = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/hdhub.js"() {
    init_helpers();
    BASE_URL14 = "https://hdhub.thevolecitor.qzz.io";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/hexa.js
var hexa_exports = {};
__export(hexa_exports, {
  getStream: () => getStream22
});
import crypto3 from "node:crypto";
async function fetchCapToken() {
  if (cachedCapToken && tokenUseCount < 18) {
    tokenUseCount++;
    return cachedCapToken;
  }
  try {
    const chalRes = await fetch(`${CAP_URL}/challenge`, {
      method: "POST",
      headers: CHALLENGE_HEADERS,
      signal: AbortSignal.timeout(8e3)
    });
    if (!chalRes.ok) return null;
    const challengeData = await chalRes.json();
    const encRes = await fetch(`${DEC_API}/enc-hexa`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": UA6
      },
      body: JSON.stringify({ challenge_data: challengeData }),
      signal: AbortSignal.timeout(8e3)
    });
    if (!encRes.ok) return null;
    const encJson = await encRes.json();
    if (encJson?.status !== 200 || !encJson.result) return null;
    const redeemRes = await fetch(`${CAP_URL}/redeem`, {
      method: "POST",
      headers: CHALLENGE_HEADERS,
      body: JSON.stringify(encJson.result),
      signal: AbortSignal.timeout(8e3)
    });
    if (!redeemRes.ok) return null;
    const redeemJson = await redeemRes.json();
    if (redeemJson?.token) {
      cachedCapToken = redeemJson.token;
      tokenUseCount = 1;
      return cachedCapToken;
    }
  } catch {
    cachedCapToken = null;
  }
  return null;
}
function extractStreams2(result) {
  const list = [];
  if (!result) return list;
  const data = typeof result === "string" && (result.startsWith("{") || result.startsWith("[")) ? JSON.parse(result) : result;
  if (typeof data === "string" && /^https?:\/\//.test(data)) {
    list.push({
      url: data,
      server: "Hexa - Direct",
      quality: "Auto",
      type: data.includes(".m3u8") ? "hls" : data.includes(".mpd") ? "dash" : "mp4",
      headers: PLAYBACK_HEADERS10
    });
    return list;
  }
  const rawSources = Array.isArray(data) ? data : Array.isArray(data?.sources) ? data.sources : Array.isArray(data?.streams) ? data.streams : [];
  for (const item of rawSources) {
    const streamUrl = item?.url || item?.file || item?.src || (typeof item === "string" ? item : null);
    if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http")) continue;
    let quality = item.quality || item.label || "Auto";
    if (/^\d+$/i.test(quality)) quality = `${quality}p`;
    list.push({
      url: streamUrl,
      server: `Hexa - ${item.server || item.name || "Direct"}`,
      quality,
      type: item.type || (streamUrl.includes(".m3u8") ? "hls" : streamUrl.includes(".mpd") ? "dash" : "mp4"),
      headers: PLAYBACK_HEADERS10
    });
  }
  if (data?.url && typeof data.url === "string" && data.url.startsWith("http")) {
    list.push({
      url: data.url,
      server: `Hexa - ${data.server || "Direct"}`,
      quality: data.quality || "Auto",
      type: data.type || (data.url.includes(".m3u8") ? "hls" : data.url.includes(".mpd") ? "dash" : "mp4"),
      headers: PLAYBACK_HEADERS10
    });
  }
  return list;
}
async function getStream22(args) {
  const { id, s, e } = args || {};
  const idNum = parseInt(id, 10);
  if (!idNum) return null;
  const isTv = s != null && e != null;
  const path = isTv ? `/api/tmdb/tv/${idNum}/season/${s}/episode/${e}/images` : `/api/tmdb/movie/${idNum}/images`;
  const capToken = await fetchCapToken();
  if (!capToken) return null;
  const key = crypto3.randomBytes(32).toString("hex");
  const headers = {
    "User-Agent": UA6,
    Referer: "https://hexa.su/",
    Origin: "https://hexa.su",
    Accept: "text/plain",
    "X-Fingerprint-Lite": "e9136c41504646444",
    "X-Cap-Token": capToken,
    "X-Api-Key": key
  };
  try {
    const res = await fetch(`${BASE_URL15}${path}`, {
      headers,
      signal: AbortSignal.timeout(12e3)
    });
    if (!res.ok) {
      cachedCapToken = null;
      return null;
    }
    const encryptedText = (await res.text()).trim();
    if (!encryptedText) return null;
    const decRes = await fetch(`${DEC_API}/dec-hexa`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": UA6
      },
      body: JSON.stringify({ text: encryptedText, key }),
      signal: AbortSignal.timeout(1e4)
    });
    if (!decRes.ok) return null;
    const decJson = await decRes.json();
    if (decJson?.status !== 200 || !decJson.result) return null;
    const streams = extractStreams2(decJson.result);
    if (!streams.length) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of streams) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push(item);
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL15, CAP_URL, DEC_API, UA6, CHALLENGE_HEADERS, PLAYBACK_HEADERS10, cachedCapToken, tokenUseCount;
var init_hexa = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/hexa.js"() {
    BASE_URL15 = "https://theemoviedb.hexa.su";
    CAP_URL = "https://cap.hexa.su/15d2cf0395";
    DEC_API = "https://enc-dec.app/api";
    UA6 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    CHALLENGE_HEADERS = {
      "Content-Type": "application/json",
      Accept: "application/json",
      "Accept-Language": "en-US,en;q=0.9,ru;q=0.8,fr;q=0.7,bg;q=0.6,pl;q=0.5,id;q=0.4,zh-CN;q=0.3,zh;q=0.2,ja;q=0.1,es;q=0.1",
      Origin: "https://hexa.su",
      Referer: "https://hexa.su/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36 OPR/129.0.0.0 (Edition std-2)"
    };
    PLAYBACK_HEADERS10 = {
      "User-Agent": UA6,
      Referer: "https://hexa.su/",
      Origin: "https://hexa.su"
    };
    cachedCapToken = null;
    tokenUseCount = 0;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/hicine.js
var hicine_exports = {};
__export(hicine_exports, {
  getStream: () => getStream23
});
function normalizeTitle2(s) {
  return String(s || "").toLowerCase().replace(/^(the|a|an)\s+/i, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
}
function isTitleCompatible(foundTitle, expectedTitle) {
  if (!foundTitle || !expectedTitle) return true;
  const f = normalizeTitle2(foundTitle);
  const e = normalizeTitle2(expectedTitle);
  if (f === e) return true;
  if (f.startsWith(e + " ") || e.startsWith(f + " ")) return true;
  return false;
}
function extractQuality(text) {
  const s = String(text || "");
  const m = s.match(/\b(2160p|1440p|1080p|720p|480p|360p)\b/i) || s.match(/\b4k\b/i);
  if (!m) return "";
  const q = m[1] ? m[1].toLowerCase() : "4k";
  return q === "4k" ? "2160p" : q;
}
function extractSize(text) {
  const m = String(text || "").match(/([\d.]+)\s*(GB|MB)/i);
  return m ? `${m[1]} ${m[2].toUpperCase()}` : "";
}
function extractLanguages(text) {
  const s = String(text || "").toLowerCase();
  const map = [
    { key: "english", code: "ENG" },
    { key: "hindi", code: "HIN" },
    { key: "tamil", code: "TAM" },
    { key: "telugu", code: "TEL" },
    { key: "punjabi", code: "PAN" },
    { key: "urdu", code: "URD" },
    { key: "malayalam", code: "MAL" },
    { key: "kannada", code: "KAN" },
    { key: "marathi", code: "MAR" },
    { key: "bengali", code: "BEN" },
    { key: "japanese", code: "JPN" },
    { key: "korean", code: "KOR" },
    { key: "spanish", code: "SPA" },
    { key: "french", code: "FRA" },
    { key: "german", code: "GER" }
  ];
  const detected = [];
  if (/dual|dual audio|hindi-english|english-hindi/i.test(s)) {
    detected.push("ENG", "HIN");
  }
  for (const item of map) {
    if (s.includes(item.key) && !detected.includes(item.code)) {
      detected.push(item.code);
    }
  }
  return detected.length > 0 ? detected : ["ENG"];
}
function extractMediaMeta(text) {
  const s = String(text || "");
  const videoParts = [];
  const audioParts = [];
  if (/imax/i.test(s)) videoParts.push("IMAX");
  if (/dolby\s*vision|dovi/i.test(s)) videoParts.push("Dolby Vision");
  else if (/hdr10\+/i.test(s)) videoParts.push("HDR10+");
  else if (/hdr10/i.test(s)) videoParts.push("HDR10");
  else if (/hdr/i.test(s)) videoParts.push("HDR");
  if (/10bit|10\-bit/i.test(s)) videoParts.push("10-Bit");
  if (/hevc|x265|h265/i.test(s)) videoParts.push("HEVC");
  else if (/x264|h264/i.test(s)) videoParts.push("H.264");
  if (/truehd\s*7\.1/i.test(s)) audioParts.push("TrueHD 7.1");
  else if (/ddp\s*7\.1|dd\+\s*7\.1/i.test(s)) audioParts.push("DDP 7.1");
  else if (/ddp\s*5\.1|dd\+\s*5\.1/i.test(s)) audioParts.push("DDP 5.1");
  else if (/dd\s*5\.1|5\.1/i.test(s)) audioParts.push("DD 5.1");
  if (/atmos/i.test(s)) audioParts.push("Atmos");
  return {
    videoDetails: videoParts.join(" \xB7 "),
    audioDetails: audioParts.join(" \xB7 ")
  };
}
async function searchHicine(query) {
  const fetchQuery = async (q) => {
    try {
      const res = await fetch(`${API_BASE2}/api/search/${encodeURIComponent(q)}`, {
        headers: HEADERS10,
        signal: AbortSignal.timeout(4e3)
      });
      const d = await res.json();
      return Array.isArray(d?.data) ? d.data : Array.isArray(d) ? d : [];
    } catch {
      return [];
    }
  };
  let items = await fetchQuery(query);
  const words = query.toLowerCase().split(/[^a-z0-9]+/i).filter((w) => w.length > 1);
  if (items.length < 3 && words.length > 1) {
    const simplified = words.join(" ");
    if (simplified !== query.toLowerCase()) {
      const extra = await fetchQuery(simplified);
      items = [...items, ...extra];
    }
  }
  const seen = /* @__PURE__ */ new Set();
  return items.filter((it) => it?.record_id && !seen.has(it.record_id) && seen.add(it.record_id));
}
function rankMatches(results, { title, year, isTv }) {
  const norm = (s) => String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").trim();
  const normTarget = norm(title);
  const targetWords = normTarget.split(/\s+/).filter((w) => w.length > 1);
  const targetYear = year ? parseInt(year, 10) : null;
  const scored = [];
  for (const rec of results) {
    if (!rec || !rec.record_id) continue;
    const recCats = String(rec.categories || "").toLowerCase();
    const recType = String(rec.contentType || "").toLowerCase();
    const recIsTv = recType === "series" || recCats.includes("series");
    if (isTv && !recIsTv) continue;
    if (!isTv && recIsTv) continue;
    const rawTitle = rec.title || rec.name || "";
    const cleanRecTitle = norm(rawTitle.replace(/\((19\d{2}|20\d{2})\).*/, ""));
    let score = 0;
    if (cleanRecTitle === normTarget) {
      score += 100;
    } else if (cleanRecTitle.startsWith(normTarget) || normTarget.startsWith(cleanRecTitle)) {
      score += 65;
    } else if (cleanRecTitle.includes(normTarget) || normTarget.includes(cleanRecTitle)) {
      score += 45;
    } else if (targetWords.length > 0 && targetWords.every((w) => cleanRecTitle.includes(w))) {
      score += 35;
    } else {
      continue;
    }
    const titleYearMatch = rawTitle.match(/\b(19\d{2}|20\d{2})\b/);
    if (titleYearMatch && targetYear) {
      const y = parseInt(titleYearMatch[1], 10);
      if (Math.abs(y - targetYear) <= 1) {
        score += 50;
      } else {
        score -= 100;
      }
    } else if (targetYear) {
      const catYears = (recCats.match(/\b(19\d{2}|20\d{2})\b/g) || []).map((y) => parseInt(y, 10));
      if (catYears.includes(targetYear)) {
        score += 30;
      }
    }
    if (recCats.includes("hollywood")) score += 10;
    if (recCats.includes("dual audio")) score += 5;
    if (score > 0) {
      scored.push({ score, rec });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.rec);
}
function detectCollection(categories, isTv) {
  const cats = String(categories || "").toLowerCase();
  if (cats.includes("bollywood") && cats.includes("series")) return "bollywood_series";
  if (cats.includes("bollywood")) return "bollywood_movies";
  if (cats.includes("anime")) return "anime";
  return isTv ? "hollywood_series" : "hollywood_movies";
}
function extractTitleFromSeasonHeader(header) {
  const clean = String(header || "").replace(/^\[[^\]]*\]\s*/, "").trim();
  const m = clean.match(/^([^\(\n\r]+?)(?:\s*\((?:19\d{2}|20\d{2})\))?\s*Season\s*\d+/i);
  return m ? m[1].trim() : null;
}
function parseMovieTargets(linksField, expectedTitle = "") {
  const out = [];
  if (!linksField) return out;
  const lines = String(linksField).split(/\r?\n/);
  for (const line of lines) {
    const urlMatch = line.match(/https?:\/\/[^\s,]+/);
    if (!urlMatch) continue;
    const quality = extractQuality(line) || "1080p";
    const size = extractSize(line);
    const langs = extractLanguages(line);
    const meta = extractMediaMeta(line);
    out.push({
      workerUrl: urlMatch[0],
      quality,
      size,
      langs,
      expectedTitle,
      ...meta
    });
  }
  return out;
}
function parseSeriesTargets(seasonText, targetEpNum, expectedTitle = "") {
  const out = [];
  if (!seasonText) return out;
  const decoded = String(seasonText).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ");
  const lines = decoded.split(/\r?\n/);
  const headerTitle = extractTitleFromSeasonHeader(lines[0] || "");
  if (headerTitle && expectedTitle && !isTitleCompatible(headerTitle, expectedTitle)) {
    return out;
  }
  const seasonHeaderLang = extractLanguages(lines[0] || "");
  for (const line of lines) {
    const epMatch = line.match(/episode\s*(\d+)\s*[:\-]?\s*(.*)/i);
    if (!epMatch) continue;
    const num = parseInt(epMatch[1], 10);
    if (num !== targetEpNum) continue;
    const content = epMatch[2] || "";
    const re = /(https?:\/\/[^\s,]+(?:https?:\/\/[^\s,]+)?)([\s\S]*?)(?=(?:https?:\/\/[a-z0-9.-]+\.workers\.dev|$))/gi;
    let m;
    while ((m = re.exec(content)) !== null) {
      const url = m[1].replace(/,.*$/, "").trim();
      const tail = m[2] || "";
      const quality = extractQuality(tail) || "1080p";
      const size = extractSize(tail);
      const meta = extractMediaMeta(tail || line);
      out.push({
        workerUrl: url,
        quality,
        size,
        langs: seasonHeaderLang,
        expectedTitle,
        ...meta
      });
    }
  }
  return out;
}
async function resolveWorker(target) {
  const { workerUrl, quality, size, langs, expectedTitle, videoDetails, audioDetails } = target;
  const qi = workerUrl.indexOf("?");
  if (qi < 0) return [];
  let base = workerUrl.slice(0, qi).replace(/\/+$/, "");
  const urlObj = new URL(workerUrl);
  const vcloud = urlObj.searchParams.get("vcloud");
  if (!vcloud) return [];
  let hostname = "";
  try {
    hostname = new URL(base).hostname.toLowerCase();
  } catch {
  }
  if (KNOWN_DEAD_WORKERS.has(hostname) || hostname.endsWith(".rukoy.workers.dev")) {
    base = FALLBACK_WORKER_BASE;
  }
  let data;
  try {
    const res = await fetch(`${base}/api/links?vcloud=${encodeURIComponent(vcloud)}`, {
      headers: HEADERS10,
      signal: AbortSignal.timeout(15e3)
    });
    data = await res.json();
  } catch {
  }
  if ((!data || !data.tokens) && base !== FALLBACK_WORKER_BASE) {
    try {
      const fbRes = await fetch(`${FALLBACK_WORKER_BASE}/api/links?vcloud=${encodeURIComponent(vcloud)}`, {
        headers: HEADERS10,
        signal: AbortSignal.timeout(15e3)
      });
      const fbData = await fbRes.json();
      if (fbData?.tokens) {
        data = fbData;
        base = FALLBACK_WORKER_BASE;
      }
    } catch {
    }
  }
  if (!data) {
    return [{
      url: workerUrl,
      host: "Worker",
      serverLabel: "Worker (Direct)",
      quality,
      size,
      audioLanguages: langs,
      videoDetails,
      audioDetails
    }];
  }
  if (data?.title && expectedTitle) {
    const releaseMatch = String(data.title).match(/^([^\n\r]+?)\s+(?:S\d+|(?:\d{4}))/i);
    const releaseTitle = releaseMatch ? releaseMatch[1].trim() : "";
    if (releaseTitle && !isTitleCompatible(releaseTitle, expectedTitle)) {
      return [];
    }
  }
  const tokens = data?.tokens;
  if (!tokens || typeof tokens !== "object" || Object.keys(tokens).length === 0) {
    return [{
      url: workerUrl,
      host: "Worker",
      serverLabel: "Worker (Direct)",
      quality,
      size,
      audioLanguages: langs,
      videoDetails,
      audioDetails
    }];
  }
  const candidateKeys = ["fsl2", "fsl", "server1", "pixel"];
  const activeKeys = candidateKeys.filter((k) => tokens[k]?.ts && tokens[k]?.sig);
  const resolvedStreams = [];
  const exactSize = data?.size && String(data.size).trim() || size;
  for (const k of activeKeys) {
    const tk = tokens[k];
    const goUrl = `${base}/go?type=${encodeURIComponent(k)}&vcloud=${encodeURIComponent(vcloud)}&ts=${encodeURIComponent(tk.ts)}&sig=${encodeURIComponent(tk.sig)}`;
    if (k === "pixel") {
      try {
        const directRes = await fetch(goUrl, {
          headers: { "User-Agent": USER_AGENT, "Range": "bytes=0-0" },
          signal: AbortSignal.timeout(15e3),
          redirect: "manual"
        });
        const redirectedUrl = directRes.headers?.get("location") || directRes.url || "";
        const m = redirectedUrl.match(/^https?:\/\/(pixeldrain\.[a-z]+)\/(?:u|api\/file)\/([A-Za-z0-9]+)/);
        if (m) {
          resolvedStreams.push({
            url: `https://${m[1]}/api/file/${m[2]}`,
            host: "PixelDrain",
            serverLabel: "PixelDrain",
            quality,
            size: exactSize,
            audioLanguages: langs,
            videoDetails,
            audioDetails
          });
        }
      } catch {
      }
    } else {
      resolvedStreams.push({
        url: goUrl,
        host: "vCloud",
        serverLabel: "vCloud (R2)",
        quality,
        size: exactSize,
        audioLanguages: langs,
        videoDetails,
        audioDetails
      });
    }
  }
  return resolvedStreams;
}
async function getStream23(args) {
  const { id, s, e, sdk: sdk2, title: initialTitle, year: initialYear } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const seasonNum = parseInt(s, 10) || 1;
  const epNum = parseInt(e, 10) || 1;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey).catch(() => null);
  let searchTitle = initialTitle || meta?.title || "";
  let searchYear = initialYear || meta?.year || "";
  if (!searchTitle) {
    return null;
  }
  try {
    const searchResults = await searchHicine(searchTitle);
    if (!searchResults || searchResults.length === 0) {
      return null;
    }
    const candidates = rankMatches(searchResults, {
      title: searchTitle,
      year: searchYear,
      isTv
    });
    if (!candidates || candidates.length === 0) {
      return null;
    }
    let targets = [];
    for (const candidate of candidates) {
      let record = candidate;
      const needFetch = isTv ? !record[`season_${seasonNum}`] : !record.links;
      if (needFetch) {
        const collection = detectCollection(record.categories, isTv);
        try {
          const detailRes = await fetch(`${API_BASE2}/api/${collection}/${record.record_id}`, {
            headers: HEADERS10,
            signal: AbortSignal.timeout(4e3)
          });
          const detailData = await detailRes.json();
          if (detailData && !detailData.error) {
            record = { ...record, ...detailData };
          }
        } catch {
        }
      }
      const candidateTargets = isTv ? parseSeriesTargets(record[`season_${seasonNum}`], epNum, searchTitle) : parseMovieTargets(record.links, searchTitle);
      if (candidateTargets && candidateTargets.length > 0) {
        targets = candidateTargets;
        break;
      }
    }
    if (!targets || targets.length === 0) {
      return null;
    }
    const qRank = { "2160p": 4, "1440p": 3, "1080p": 2, "720p": 1, "480p": 0 };
    targets.sort((a, b) => (qRank[b.quality] || 0) - (qRank[a.quality] || 0));
    const topTargets = targets.slice(0, 3);
    const resolvePromises = topTargets.map(
      (target) => resolveWorker(target).catch(() => [])
    );
    const resolvedBatches = await Promise.allSettled(resolvePromises);
    const allCandidates = resolvedBatches.map((r) => r.status === "fulfilled" && Array.isArray(r.value) ? r.value : []).flat().filter(Boolean);
    const seenUrls = /* @__PURE__ */ new Set();
    const seenHostSize = /* @__PURE__ */ new Set();
    const allUrls = [];
    for (const item of allCandidates) {
      if (!item?.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      const dedupKey = `${item.host}|${item.size || ""}|${item.quality}`;
      if (item.size && seenHostSize.has(dedupKey)) continue;
      if (item.size) seenHostSize.add(dedupKey);
      const serverLabel = item.serverLabel || "Hicine";
      const quality = item.quality || "Auto";
      const type = item.url.includes(".m3u8") ? "hls" : "mp4";
      allUrls.push({
        url: item.url,
        server: serverLabel,
        quality,
        type,
        headers: PLAYBACK_HEADERS11
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var API_BASE2, FALLBACK_WORKER_BASE, KNOWN_DEAD_WORKERS, HEADERS10, PLAYBACK_HEADERS11;
var init_hicine = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/hicine.js"() {
    init_helpers();
    API_BASE2 = "https://api.hicine.sbs";
    FALLBACK_WORKER_BASE = "https://quiet-lab-41f9.yolku.workers.dev";
    KNOWN_DEAD_WORKERS = /* @__PURE__ */ new Set([
      "snowy-sea-35bf.rukoy.workers.dev"
    ]);
    HEADERS10 = {
      "User-Agent": USER_AGENT,
      Accept: "application/json"
    };
    PLAYBACK_HEADERS11 = {
      "User-Agent": USER_AGENT
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/hyper.js
var hyper_exports = {};
__export(hyper_exports, {
  getStream: () => getStream24
});
async function getStream24(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const path = isTv ? `/local/stream/series/tmdb:${id}:${s}:${e}.json` : `/local/stream/movie/tmdb:${id}.json`;
  const url = `${BASE_URL16}${path}`;
  const res = await fetchJson(url).catch(() => null);
  if (!res || !Array.isArray(res.streams)) return null;
  const validStreams = res.streams.filter((item) => {
    if (!item.url || item.externalUrl) return false;
    if (typeof item.title === "string" && item.title.includes("\u{1F512}")) return false;
    return true;
  });
  if (!validStreams.length) return null;
  const allUrls = validStreams.map((item) => ({
    url: item.url,
    server: `Hyper - ${item.title?.replace(/[^\x20-\x7E]+/g, "").trim() || "Server"}`,
    quality: "Auto",
    type: item.url.includes(".m3u8") ? "hls" : "mp4",
    headers: item.behaviorHints?.proxyHeaders?.request || {
      Referer: `${DEFAULT_ORIGIN}/`,
      Accept: "*/*"
    },
    skipProxy: item.behaviorHints?.notWebReady === false
  }));
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL16, DEFAULT_ORIGIN;
var init_hyper = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/hyper.js"() {
    init_helpers();
    BASE_URL16 = "https://hyper.stravo.site";
    DEFAULT_ORIGIN = "https://mzfi.me";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/kickassanime.js
var kickassanime_exports = {};
__export(kickassanime_exports, {
  getSources: () => getSources2,
  getStream: () => getStream25
});
async function kaaSearch(query) {
  const res = await fetchJson(`${BASE_URL17}/api/fsearch`, {
    method: "POST",
    headers: { ...HEADERS11, "Content-Type": "application/json" },
    body: JSON.stringify({ page: 1, query })
  }).catch(() => null);
  return Array.isArray(res?.result) ? res.result : [];
}
async function kaaShowInfo(showSlug) {
  return fetchJson(`${BASE_URL17}/api/show/${showSlug}`, { headers: HEADERS11 }).catch(() => null);
}
async function kaaEpisodePage(showSlug, ep) {
  return fetchJson(`${BASE_URL17}/api/show/${showSlug}/episodes?ep=${ep}&lang=ja-JP`, { headers: HEADERS11 }).catch(() => null);
}
async function kaaAllEpisodes(showSlug) {
  const first = await kaaEpisodePage(showSlug, 1);
  if (!first) return [];
  const pages = Array.isArray(first.pages) ? first.pages : [];
  const all = Array.isArray(first.result) ? [...first.result] : [];
  if (pages.length > 1) {
    const rest = await Promise.all(
      pages.slice(1).map(async (pg) => {
        const startEp = pg.eps?.[0];
        if (!startEp) return [];
        const d = await kaaEpisodePage(showSlug, startEp);
        return Array.isArray(d?.result) ? d.result : [];
      })
    );
    for (const batch of rest) all.push(...batch);
  }
  return all;
}
async function kaaEpisodeServers(showSlug, fullEpSlug) {
  return fetchJson(`${BASE_URL17}/api/show/${showSlug}/episode/${fullEpSlug}`, { headers: HEADERS11 }).catch(() => null);
}
async function getStream25(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const epNum = e ? Number(e) : 1;
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    const titles = meta?.titles || [];
    if (!titles.length) return null;
    let showSlug = null;
    for (const title of titles) {
      const results = await kaaSearch(title);
      if (results.length) {
        showSlug = results[0].slug;
        break;
      }
    }
    if (!showSlug) return null;
    const showInfo = await kaaShowInfo(showSlug);
    let fullEpSlug = null;
    if (showInfo?.type === "movie") {
      const m = (showInfo.watch_uri || "").match(/\/(ep-(\d+)-([a-f0-9]+))$/i);
      if (m) fullEpSlug = m[1];
    } else {
      const episodes = await kaaAllEpisodes(showSlug);
      const epItem = episodes.find((item) => item.episode_number === epNum);
      if (epItem) fullEpSlug = `ep-${epItem.episode_number}-${epItem.slug}`;
    }
    if (!fullEpSlug) return null;
    const episodeData = await kaaEpisodeServers(showSlug, fullEpSlug);
    const servers = Array.isArray(episodeData?.servers) ? episodeData.servers : [];
    const allUrls = [];
    for (const srv of servers) {
      if (!srv.src) continue;
      const m = srv.src.match(/[?&]id=([^&]+)/);
      if (m) {
        allUrls.push({
          url: `${HLS_BASE}/${m[1]}/master.m3u8`,
          server: `KickAssAnime (${srv.name || "Server"})`,
          quality: "Auto",
          type: "hls",
          headers: HEADERS11
        });
      }
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
async function getSources2(args) {
  const stream = await getStream25(args);
  return stream?.allUrls ? [...new Set(stream.allUrls.map((u) => u.server))] : ["KickAssAnime"];
}
var BASE_URL17, HLS_BASE, HEADERS11;
var init_kickassanime = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/kickassanime.js"() {
    init_helpers();
    BASE_URL17 = "https://kaa.lt";
    HLS_BASE = "https://hls.krussdomi.com/manifest";
    HEADERS11 = { "User-Agent": USER_AGENT, Accept: "application/json" };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/kisskh.js
var kisskh_exports = {};
__export(kisskh_exports, {
  getStream: () => getStream26
});
async function encKey(episodeId, type) {
  try {
    const data = await fetchJson(`${ENC_API}/enc-kisskh?text=${episodeId}&type=${type}`, { signal: AbortSignal.timeout(6e3) });
    return data?.status === 200 ? data.result : null;
  } catch {
    return null;
  }
}
async function getStream26(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    if (!meta?.titles?.length) return null;
    let drama = null;
    let bestScore = -1;
    const searchTitles = meta.titles.length > 1 ? [...meta.titles].reverse() : meta.titles;
    for (const title of searchTitles) {
      const results = await fetchJson(`${BASE_URL18}/api/DramaList/Search?q=${encodeURIComponent(title)}`, {
        headers: HEADERS12,
        signal: AbortSignal.timeout(6e3)
      }).catch(() => []);
      const targetClean = cleanTitle(title);
      for (const item of results) {
        const parts = (item.title || "").split(/\s*-\s*/).map(cleanTitle);
        let score = 0;
        if (parts.some((p) => p === targetClean)) score += 5;
        else if (parts.some((p) => p.includes(targetClean) || targetClean.includes(p))) score += 3;
        else continue;
        if (score > bestScore) {
          bestScore = score;
          drama = item;
        }
      }
      if (drama && bestScore >= 5) break;
    }
    if (!drama) return null;
    const detail = await fetchJson(`${BASE_URL18}/api/DramaList/Drama/${drama.id}`, {
      headers: HEADERS12,
      signal: AbortSignal.timeout(8e3)
    });
    const episodeId = detail?.episodes?.find((ep) => Math.floor(ep.number) === Number(e || 1))?.id;
    if (!episodeId) return null;
    const vidKey = await encKey(episodeId, "vid");
    if (!vidKey) return null;
    const videoData = await fetchJson(`${BASE_URL18}/api/DramaList/Episode/${episodeId}.png?err=false&ts=&time=&kkey=${vidKey}`, {
      headers: HEADERS12,
      signal: AbortSignal.timeout(1e4)
    });
    if (!videoData?.Video) return null;
    const streamUrl = videoData.Video;
    const allUrls = [{
      url: streamUrl,
      type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
      server: "KissKH",
      quality: "Auto",
      headers: HEADERS12,
      skipProxy: false
    }];
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var ENC_API, BASE_URL18, HEADERS12;
var init_kisskh = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/kisskh.js"() {
    init_helpers();
    ENC_API = "https://enc-dec.app/api";
    BASE_URL18 = "https://kisskh.do";
    HEADERS12 = { "User-Agent": USER_AGENT, Accept: "application/json" };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/lmscript.js
var lmscript_exports = {};
__export(lmscript_exports, {
  getStream: () => getStream27
});
async function getStream27(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  if (isTv) return null;
  const apiKey = resolveTmdbKey(args, sdk2);
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    const titles = meta?.titles || [];
    if (!titles.length) return null;
    let movie = null;
    for (const title of titles) {
      const url = `${BASE_URL19}/v1/movies?filters[q]=${encodeURIComponent(title)}&expand=streams`;
      const data = await fetchJson(url).catch(() => null);
      if (!data) continue;
      const found = data.items?.find((item) => {
        const tmdbPrefixMatch = `${item.tmdb_prefix}` === `${id}`;
        const tmdbIdMatch = `${item.tmdb_id}` === `${id}`;
        const titleMatch = item.title?.toLowerCase() === title.toLowerCase();
        return tmdbPrefixMatch || tmdbIdMatch || titleMatch;
      });
      if (found) {
        movie = found;
        break;
      }
    }
    if (!movie) return null;
    const streams = movie.streams || {};
    const sourceOrder = ["1080p", "720p", "480p", "360p"];
    const sortedStreams = Object.keys(streams).sort((a, b) => {
      const idxA = sourceOrder.indexOf(a);
      const idxB = sourceOrder.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return 0;
    });
    const headers = {
      Referer: REFERER,
      "User-Agent": USER_AGENT
    };
    const allUrls = sortedStreams.map((res) => ({
      url: streams[res],
      quality: res,
      server: `LookMovie - ${res}`,
      type: streams[res].includes(".m3u8") ? "hls" : "mp4",
      headers
    }));
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL19, REFERER;
var init_lmscript = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/lmscript.js"() {
    init_helpers();
    BASE_URL19 = "https://lmscript.xyz";
    REFERER = "https://lookmovie2.to/";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/lookmovie.js
var lookmovie_exports = {};
__export(lookmovie_exports, {
  getStream: () => getStream28
});
async function searchLookMovie(type, title, year, clientIP) {
  for (const base of LM_DOMAINS) {
    try {
      const headers = { ...HEADERS_BASE, "Accept": "application/json", "Referer": `${base}/`, "X-Requested-With": "XMLHttpRequest", ...clientIP && { "X-Forwarded-For": clientIP } };
      const data = await fetchJson(`${base}/api/v1/${type}/do-search/?q=${encodeURIComponent(title)}`, { headers, signal: AbortSignal.timeout(4e3) });
      const results = data?.result;
      if (results?.length) {
        const match2 = results.find((r) => String(r.year) === String(year)) ?? results.find((r) => r.title?.toLowerCase() === title.toLowerCase()) ?? results[0];
        if (match2) return { match: match2, base };
      }
    } catch {
    }
  }
  return null;
}
function getEpisodeIdFast(html, s, e) {
  const sMatch = html.match(STORAGE_RE);
  if (sMatch) {
    const block = sMatch[1], sm = block.match(SEASONS_RE);
    if (sm) {
      try {
        const seasons = JSON.parse(sm[1]);
        const season = seasons.find((x) => String(x?.season ?? x?.meta?.season) === String(s));
        if (season) {
          const ep = Array.isArray(season.episodes) ? season.episodes.find((x) => String(x.episode) === String(e)) : season.episodes?.[String(e)] || Object.values(season.episodes || {}).find((x) => String(x.episode) === String(e));
          if (ep) return String(ep.id_episode ?? ep.id);
        }
      } catch {
      }
    }
  }
  const parts = html.split(/id_episode['"]?\s*[:=]\s*['"]?(\d+)['"]?/i);
  for (let i = 1; i < parts.length; i += 2) {
    const context = parts[i - 1].slice(-300) + parts[i + 1].slice(0, 300);
    if (context.match(new RegExp(`['"]?episode['"]?\\s*[:=]\\s*['"]?${e}['"]?`, "i")) && context.match(new RegExp(`['"]?season['"]?\\s*[:=]\\s*['"]?${s}['"]?`, "i"))) return parts[i];
  }
  const am = html.match(new RegExp(`data-season=["']${s}["'][^>]*?data-episode=["']${e}["'][^>]*?data-id=["'](\\d+)["']`, "i")) || html.match(new RegExp(`data-episode=["']${e}["'][^>]*?data-season=["']${s}["'][^>]*?data-id=["'](\\d+)["']`, "i"));
  return am ? am[1] : null;
}
async function getStream28(args) {
  const { id, s, e, sdk: sdk2, clientIP } = args || {};
  const apiKey = sdk2?.tmdbApiKey;
  if (!apiKey) return null;
  const isTv = s != null && e != null;
  const typeStr = isTv ? "shows" : "movies";
  try {
    const tmdbData = await fetchJson(`${TMDB_BASE}/${isTv ? "tv" : "movie"}/${id}?api_key=${apiKey}`, { signal: AbortSignal.timeout(3e3) });
    const title = tmdbData?.title || tmdbData?.name;
    const year = (tmdbData?.first_air_date || tmdbData?.release_date || "").slice(0, 4);
    if (!title) return null;
    const searchRes = await searchLookMovie(typeStr, title, year, clientIP);
    if (!searchRes?.match?.slug) return null;
    const { match: match2, base } = searchRes;
    const headers = { ...HEADERS_BASE, "Accept": "text/html", "Referer": `${base}/`, ...clientIP && { "X-Forwarded-For": clientIP } };
    const html = await fetchText(`${base}/${typeStr}/play/${match2.slug}`, { headers, signal: AbortSignal.timeout(8e3) });
    const storageMatch = html.match(STORAGE_RE);
    if (!storageMatch) return null;
    const hashMatch = storageMatch[1].match(/hash\s*:\s*['"]([^'"]+)['"]/);
    const expiresMatch = storageMatch[1].match(/expires\s*:\s*(\d+)/);
    if (!hashMatch || !expiresMatch) return null;
    const streamId = isTv ? getEpisodeIdFast(html, s, e) : match2.id_movie || match2.id || html.match(ID_MOVIE_RE)?.[1];
    if (!streamId) return null;
    const accessHeaders = { ...HEADERS_BASE, "Accept": "application/json", "Referer": `${base}/`, "X-Requested-With": "XMLHttpRequest", ...clientIP && { "X-Forwarded-For": clientIP } };
    const data = await fetchJson(`${base}/api/v1/security/${isTv ? "episode" : "movie"}-access?id_${isTv ? "episode" : "movie"}=${streamId}&hash=${hashMatch[1]}&expires=${expiresMatch[1]}`, { headers: accessHeaders, signal: AbortSignal.timeout(8e3) });
    const streams = data?.streams ?? data?.result?.streams ?? data?.data?.streams ?? data;
    const allUrls = Object.entries(streams || {}).filter(([, v]) => typeof v === "string" && v.includes(".m3u8")).map(([quality, url]) => ({
      url,
      server: `LookMovie - ${quality}`,
      quality,
      type: "hls",
      headers: accessHeaders
    }));
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var TMDB_BASE, LM_DOMAINS, HEADERS_BASE, STORAGE_RE, ID_MOVIE_RE, SEASONS_RE;
var init_lookmovie = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/lookmovie.js"() {
    init_helpers();
    TMDB_BASE = "https://api.themoviedb.org/3";
    LM_DOMAINS = ["https://www.lookmovie2.to", "https://lookmovie2.to", "https://lookmovie.foundation"];
    HEADERS_BASE = { "User-Agent": USER_AGENT, "Accept-Language": "en-US,en;q=0.9" };
    STORAGE_RE = /window\[['"](?:movie|show)_storage['"]\]\s*=\s*\{([^}]+)\}/s;
    ID_MOVIE_RE = /['"]?(?:id_movie|movieId)['"]?\s*[:=]\s*['"]?(\d+)['"]?/i;
    SEASONS_RE = /seasons\s*:\s*(\[[\s\S]+?\])\s*[,}]/;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/mapple.js
var mapple_exports = {};
__export(mapple_exports, {
  getStream: () => getStream29
});
function sha256Compress(state, schedule, data, offset) {
  let i, pos, a, b, c, d, e, f, g, h, temp1, sum0, sum1, choice, majority, w15, w2;
  for (i = 0; i < 16; i++) {
    pos = offset + i * 4;
    schedule[i] = data[pos] << 24 | data[pos + 1] << 16 | data[pos + 2] << 8 | data[pos + 3];
  }
  for (i = 16; i < 64; i++) {
    w15 = schedule[i - 15];
    w2 = schedule[i - 2];
    schedule[i] = schedule[i - 16] + ((w15 >>> 7 | w15 << 25) ^ (w15 >>> 18 | w15 << 14) ^ w15 >>> 3) + schedule[i - 7] + ((w2 >>> 17 | w2 << 15) ^ (w2 >>> 19 | w2 << 13) ^ w2 >>> 10) | 0;
  }
  a = state[0];
  b = state[1];
  c = state[2];
  d = state[3];
  e = state[4];
  f = state[5];
  g = state[6];
  h = state[7];
  for (i = 0; i < 64; i += 8) {
    sum1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
    choice = e & f ^ ~e & g;
    temp1 = h + sum1 + choice + SHA256_K[i + 0] + schedule[i + 0] | 0;
    sum0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
    majority = a & b ^ a & c ^ b & c;
    d = d + temp1 | 0;
    h = temp1 + sum0 + majority | 0;
    sum1 = (d >>> 6 | d << 26) ^ (d >>> 11 | d << 21) ^ (d >>> 25 | d << 7);
    choice = d & e ^ ~d & f;
    temp1 = g + sum1 + choice + SHA256_K[i + 1] + schedule[i + 1] | 0;
    sum0 = (h >>> 2 | h << 30) ^ (h >>> 13 | h << 19) ^ (h >>> 22 | h << 10);
    majority = h & a ^ h & b ^ a & b;
    c = c + temp1 | 0;
    g = temp1 + sum0 + majority | 0;
    sum1 = (c >>> 6 | c << 26) ^ (c >>> 11 | c << 21) ^ (c >>> 25 | c << 7);
    choice = c & d ^ ~c & e;
    temp1 = f + sum1 + choice + SHA256_K[i + 2] + schedule[i + 2] | 0;
    sum0 = (g >>> 2 | g << 30) ^ (g >>> 13 | g << 19) ^ (g >>> 22 | g << 10);
    majority = g & h ^ g & a ^ h & a;
    b = b + temp1 | 0;
    f = temp1 + sum0 + majority | 0;
    sum1 = (b >>> 6 | b << 26) ^ (b >>> 11 | b << 21) ^ (b >>> 25 | b << 7);
    choice = b & c ^ ~b & d;
    temp1 = e + sum1 + choice + SHA256_K[i + 3] + schedule[i + 3] | 0;
    sum0 = (f >>> 2 | f << 30) ^ (f >>> 13 | f << 19) ^ (f >>> 22 | f << 10);
    majority = f & g ^ f & h ^ g & h;
    a = a + temp1 | 0;
    e = temp1 + sum0 + majority | 0;
    sum1 = (a >>> 6 | a << 26) ^ (a >>> 11 | a << 21) ^ (a >>> 25 | a << 7);
    choice = a & b ^ ~a & c;
    temp1 = d + sum1 + choice + SHA256_K[i + 4] + schedule[i + 4] | 0;
    sum0 = (e >>> 2 | e << 30) ^ (e >>> 13 | e << 19) ^ (e >>> 22 | e << 10);
    majority = e & f ^ e & g ^ f & g;
    h = h + temp1 | 0;
    d = temp1 + sum0 + majority | 0;
    sum1 = (h >>> 6 | h << 26) ^ (h >>> 11 | h << 21) ^ (h >>> 25 | h << 7);
    choice = h & a ^ ~h & b;
    temp1 = c + sum1 + choice + SHA256_K[i + 5] + schedule[i + 5] | 0;
    sum0 = (d >>> 2 | d << 30) ^ (d >>> 13 | d << 19) ^ (d >>> 22 | d << 10);
    majority = d & e ^ d & f ^ e & f;
    g = g + temp1 | 0;
    c = temp1 + sum0 + majority | 0;
    sum1 = (g >>> 6 | g << 26) ^ (g >>> 11 | g << 21) ^ (g >>> 25 | g << 7);
    choice = g & h ^ ~g & a;
    temp1 = b + sum1 + choice + SHA256_K[i + 6] + schedule[i + 6] | 0;
    sum0 = (c >>> 2 | c << 30) ^ (c >>> 13 | c << 19) ^ (c >>> 22 | c << 10);
    majority = c & d ^ c & e ^ d & e;
    f = f + temp1 | 0;
    b = temp1 + sum0 + majority | 0;
    sum1 = (f >>> 6 | f << 26) ^ (f >>> 11 | f << 21) ^ (f >>> 25 | f << 7);
    choice = f & g ^ ~f & h;
    temp1 = a + sum1 + choice + SHA256_K[i + 7] + schedule[i + 7] | 0;
    sum0 = (b >>> 2 | b << 30) ^ (b >>> 13 | b << 19) ^ (b >>> 22 | b << 10);
    majority = b & c ^ b & d ^ c & d;
    e = e + temp1 | 0;
    a = temp1 + sum0 + majority | 0;
  }
  state[0] = state[0] + a | 0;
  state[1] = state[1] + b | 0;
  state[2] = state[2] + c | 0;
  state[3] = state[3] + d | 0;
  state[4] = state[4] + e | 0;
  state[5] = state[5] + f | 0;
  state[6] = state[6] + g | 0;
  state[7] = state[7] + h | 0;
}
function hasLeadingZeroBits(state, requiredBits) {
  let remaining = requiredBits;
  for (let i = 0; i < 8; i++) {
    if (remaining <= 0) return true;
    if (state[i] === 0) {
      remaining -= 32;
      continue;
    }
    return Math.clz32(state[i]) >= remaining;
  }
  return true;
}
function solveProofOfWork(challenge, difficulty) {
  const prefix = new TextEncoder().encode(String(challenge));
  const prefixLength = prefix.length;
  const state = new Int32Array(8);
  const midState = new Int32Array(8);
  const schedule = new Int32Array(64);
  const firstDynamicBlock = Math.floor(prefixLength / 64);
  for (let digits = 1; digits <= 8; digits++) {
    const rangeStart = digits === 1 ? 0 : Math.pow(10, digits - 1);
    const rangeEnd = Math.min(Math.pow(10, digits), 2e7);
    const messageLength = prefixLength + digits;
    const paddedLength = Math.ceil((messageLength + 9) / 64) * 64;
    const buffer = new Uint8Array(paddedLength);
    buffer.set(prefix, 0);
    buffer[messageLength] = 128;
    const bitLength = messageLength * 8;
    buffer[paddedLength - 4] = bitLength >>> 24 & 255;
    buffer[paddedLength - 3] = bitLength >>> 16 & 255;
    buffer[paddedLength - 2] = bitLength >>> 8 & 255;
    buffer[paddedLength - 1] = bitLength & 255;
    midState.set(SHA256_IS);
    for (let block = 0; block < firstDynamicBlock; block++) {
      sha256Compress(midState, schedule, buffer, block * 64);
    }
    for (let nonce = rangeStart; nonce < rangeEnd; nonce++) {
      let remainder = nonce;
      for (let pos = messageLength - 1; pos >= prefixLength; pos--) {
        buffer[pos] = 48 + remainder % 10;
        remainder = remainder / 10 | 0;
      }
      state.set(midState);
      for (let offset = firstDynamicBlock * 64; offset < paddedLength; offset += 64) {
        sha256Compress(state, schedule, buffer, offset);
      }
      if (hasLeadingZeroBits(state, difficulty)) return String(nonce);
    }
  }
  return null;
}
function createCookieJar() {
  const cookies = {};
  return {
    update(response) {
      let rawCookies = [];
      try {
        if (response && response.headers && typeof response.headers.getSetCookie === "function") {
          rawCookies = response.headers.getSetCookie() || [];
        } else if (response && response.headers) {
          const header = response.headers.get("set-cookie");
          if (header) rawCookies = [header];
        }
      } catch {
      }
      rawCookies.forEach((cookie) => {
        const pair = cookie.split(";")[0].split("=");
        if (pair.length >= 2) cookies[pair[0].trim()] = pair.slice(1).join("=").trim();
      });
    },
    serialize() {
      return Object.keys(cookies).map((name) => `${name}=${cookies[name]}`).join("; ");
    }
  };
}
function resolvePlaylistUrl(entry, playlistUrl) {
  if (/^https?:\/\//i.test(entry)) return entry;
  const cleanUrl = playlistUrl.split("#")[0].split("?")[0];
  if (entry.charAt(0) === "/") {
    const origin = cleanUrl.match(/^(https?:\/\/[^\/]+)/i);
    return `${origin ? origin[1] : ""}${entry}`;
  }
  return `${cleanUrl.slice(0, cleanUrl.lastIndexOf("/") + 1)}${entry}`;
}
async function createSession(tmdbId, mediaType, tvSlug, referer, timeout = 25e3) {
  try {
    const jar = createCookieJar();
    const homeRes = await fetch(`${BASE_URL20}/`, {
      headers: { "User-Agent": MBILE_UA, Accept: "text/html" },
      signal: AbortSignal.timeout(timeout)
    });
    jar.update(homeRes);
    const tokenRes = await fetch(`${BASE_URL20}/api/ui/session`, {
      method: "POST",
      headers: {
        "User-Agent": MBILE_UA,
        Accept: "*/*",
        Origin: BASE_URL20,
        Referer: referer,
        "Content-Type": "application/json",
        Cookie: jar.serialize()
      },
      body: "",
      signal: AbortSignal.timeout(timeout)
    });
    jar.update(tokenRes);
    const tokenData = await tokenRes.json().catch(() => null);
    const requestToken = tokenData?.token;
    if (!requestToken) return null;
    const payload = {
      mediaId: Number(tmdbId),
      mediaType,
      tv_slug: tvSlug,
      requestToken
    };
    const initPlayback = async (body) => {
      const res = await fetch(`${BASE_URL20}/api/playback-init`, {
        method: "POST",
        headers: {
          "User-Agent": MBILE_UA,
          Accept: "*/*",
          Origin: BASE_URL20,
          Referer: referer,
          "Content-Type": "application/json",
          Cookie: jar.serialize()
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout)
      });
      jar.update(res);
      return await res.json().catch(() => null);
    };
    let result = await initPlayback(payload);
    if (result?.success && result.token) {
      return { requestToken, playbackToken: result.token, jar, referer };
    }
    if (result?.requiresPow && result.pow) {
      const nonce = solveProofOfWork(result.pow.challenge, result.pow.difficulty || 18);
      if (nonce === null) return null;
      result = await initPlayback({
        ...payload,
        pow: { challengeId: result.pow.challengeId, nonce }
      });
      if (result?.token) {
        return { requestToken, playbackToken: result.token, jar, referer };
      }
    }
    return null;
  } catch {
    return null;
  }
}
async function parseMasterPlaylist(playlistUrl, headers) {
  try {
    const res = await fetch(playlistUrl, {
      headers,
      signal: AbortSignal.timeout(5e3)
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.includes("#EXT-X-STREAM-INF")) return null;
    const lines = text.split("\n");
    const variants = [];
    let currentQuality = "1080p";
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith("#EXT-X-STREAM-INF")) {
        const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
        if (resMatch) {
          currentQuality = `${resMatch[1]}p`;
        }
      } else if (line && !line.startsWith("#")) {
        const streamUrl = resolvePlaylistUrl(line, playlistUrl);
        variants.push({
          url: streamUrl,
          quality: currentQuality
        });
        currentQuality = "1080p";
      }
    }
    return variants.length ? variants : null;
  } catch {
    return null;
  }
}
async function fetchServerStreams(server, tmdbId, mediaType, tvSlug, session, timeout = 25e3) {
  const sourceKey = server.source || server.key;
  try {
    const encryptRes = await fetch(`${BASE_URL20}/api/encrypt`, {
      method: "POST",
      headers: {
        "User-Agent": MBILE_UA,
        Accept: "*/*",
        Origin: BASE_URL20,
        Referer: session.referer,
        "Content-Type": "application/json",
        Cookie: session.jar.serialize()
      },
      body: JSON.stringify({
        data: {
          mediaId: Number(tmdbId),
          mediaType,
          tv_slug: tvSlug,
          source: sourceKey
        },
        endpoint: "stream-encrypted",
        requestToken: session.requestToken
      }),
      signal: AbortSignal.timeout(timeout)
    });
    const encrypted = await encryptRes.json().catch(() => null);
    if (!encrypted?.url) return [];
    const streamEndpoint = `${BASE_URL20}${encrypted.url}&requestToken=${encodeURIComponent(session.requestToken)}&token=${encodeURIComponent(session.playbackToken)}`;
    const streamRes = await fetch(streamEndpoint, {
      headers: {
        "User-Agent": MBILE_UA,
        Accept: "*/*",
        Origin: BASE_URL20,
        Referer: session.referer,
        Cookie: session.jar.serialize()
      },
      signal: AbortSignal.timeout(timeout)
    });
    const streamData = await streamRes.json().catch(() => null);
    const streamUrl = streamData?.data?.stream_url;
    if (!streamUrl || String(streamUrl).includes("playback-unavailable")) return [];
    const variants = await parseMasterPlaylist(streamUrl, PLAYBACK_HEADERS12);
    if (variants && variants.length > 0) {
      return variants.map((v) => ({
        url: v.url,
        quality: v.quality,
        serverName: server.name
      }));
    }
    return [{ url: streamUrl, quality: "Auto", serverName: server.name }];
  } catch {
    return [];
  }
}
async function getStream29(args) {
  const { id, s, e } = args || {};
  if (!id || !/^\d+$/.test(String(id))) return null;
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const tvSlug = isTv ? `${Number(s || 1)}-${Number(e || 1)}` : "";
  const referer = isTv ? `${BASE_URL20}/tv/${id}/${Number(s || 1)}/${Number(e || 1)}` : `${BASE_URL20}/movie/${id}`;
  const session = await createSession(id, type, tvSlug, referer, args?.config?.timeout);
  if (!session) return null;
  const serverPromises = SERVERS.map(
    (server) => fetchServerStreams(server, id, type, tvSlug, session, args?.config?.timeout)
  );
  const settled = await Promise.allSettled(serverPromises);
  const allUrls = [];
  const seenUrls = /* @__PURE__ */ new Set();
  for (const res of settled) {
    if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
    for (const item of res.value) {
      if (!item.url || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      allUrls.push({
        url: item.url,
        server: `Mapple - ${item.serverName}`,
        quality: item.quality || "Auto",
        type: item.url.includes(".m3u8") ? "hls" : "mp4",
        headers: PLAYBACK_HEADERS12
      });
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL20, DSKTP_UA, MBILE_UA, SERVERS, SHA256_K, SHA256_IS, PLAYBACK_HEADERS12;
var init_mapple = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/mapple.js"() {
    BASE_URL20 = "https://mapple.fun";
    DSKTP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    MBILE_UA = "Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    SERVERS = [
      { name: "Zeus", source: "mapple" },
      { name: "Poseidon", source: "s25" },
      { name: "Aphrodite", source: "s6" },
      { name: "Hephaestus", source: "s15" },
      { name: "Prometheus", source: "s10" },
      { name: "Atlas", source: "s1" }
    ];
    SHA256_K = new Int32Array([
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580,
      3835390401,
      4022224774,
      264347078,
      604807628,
      770255983,
      1249150122,
      1555081692,
      1996064986,
      2554220882,
      2821834349,
      2952996808,
      3210313671,
      3336571891,
      3584528711,
      113926993,
      338241895,
      666307205,
      773529912,
      1294757372,
      1396182291,
      1695183700,
      1986661051,
      2177026350,
      2456956037,
      2730485921,
      2820302411,
      3259730800,
      3345764771,
      3516065817,
      3600352804,
      4094571909,
      275423344,
      430227734,
      506948616,
      659060556,
      883997877,
      958139571,
      1322822218,
      1537002063,
      1747873779,
      1955562222,
      2024104815,
      2227730452,
      2361852424,
      2428436474,
      2756734187,
      3204031479,
      3329325298
    ]);
    SHA256_IS = new Int32Array([
      1779033703,
      3144134277,
      1013904242,
      2773480762,
      1359893119,
      2600822924,
      528734635,
      1541459225
    ]);
    PLAYBACK_HEADERS12 = {
      "User-Agent": DSKTP_UA,
      Origin: BASE_URL20,
      Referer: `${BASE_URL20}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/meowtv.js
var meowtv_exports = {};
__export(meowtv_exports, {
  getStream: () => getStream30
});
async function decryptMeow(data) {
  try {
    const res = await fetch(`${DEC_API2}/dec-meowtv`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": UA7
      },
      body: JSON.stringify({ data })
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.status === 200 ? json.result : null;
  } catch {
    return null;
  }
}
function extractUrls(result) {
  const urls = [];
  if (!result) return urls;
  if (typeof result === "string" && /^https?:\/\//.test(result)) {
    urls.push({ url: result, quality: "Auto", type: result.includes(".m3u8") ? "hls" : "mp4" });
  } else if (result?.url && typeof result.url === "string") {
    urls.push({
      url: result.url,
      quality: result.quality || "Auto",
      type: result.type || (result.url.includes(".m3u8") ? "hls" : "mp4")
    });
  } else if (Array.isArray(result?.sources)) {
    for (const s of result.sources) {
      if (s?.url) {
        urls.push({
          url: s.url,
          quality: s.quality || "Auto",
          type: s.type || (s.url.includes(".m3u8") ? "hls" : "mp4")
        });
      }
    }
  } else if (result?.stream) {
    const sUrl = typeof result.stream === "string" ? result.stream : result.stream?.url;
    if (sUrl) {
      urls.push({
        url: sUrl,
        quality: result.stream?.quality || "Auto",
        type: sUrl.includes(".m3u8") ? "hls" : "mp4"
      });
    }
  }
  return urls;
}
async function getStream30(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const ticketRes = await fetch(`${BASE_URL21}/streams/ticket`, {
    method: "POST",
    headers: HEADERS13
  }).then((r) => r.ok ? r.json() : null).catch(() => null);
  const ticket = ticketRes?.ticket;
  if (!ticket) return null;
  const requestHeaders = {
    ...HEADERS13,
    "X-Stream-Ticket": ticket
  };
  const targetServers = isTv ? SERVERS2.filter((srv) => !srv.movieOnly) : SERVERS2;
  const responses = await Promise.allSettled(
    targetServers.map(async (server) => {
      const url = isTv ? `${BASE_URL21}/streams/tv/${id}/${s}/${e}?s=${encodeURIComponent(server.id)}` : `${BASE_URL21}/streams/movie/${id}?s=${encodeURIComponent(server.id)}`;
      const res = await fetch(url, { headers: requestHeaders });
      if (!res.ok) return null;
      const data = await res.json();
      const decrypted = await decryptMeow(data);
      return { server, decrypted };
    })
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const res of responses) {
    if (res.status !== "fulfilled" || !res.value?.decrypted) continue;
    const { server, decrypted } = res.value;
    const found = extractUrls(decrypted);
    for (const item of found) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push({
        url: item.url,
        server: `MeowTV - ${server.label}`,
        quality: item.quality || "Auto",
        type: item.type || (item.url.includes(".m3u8") ? "hls" : "mp4"),
        headers: {
          Referer: "https://meowtv.ru/",
          Origin: "https://meowtv.ru",
          "User-Agent": UA7
        }
      });
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL21, DEC_API2, UA7, HEADERS13, SERVERS2;
var init_meowtv = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/meowtv.js"() {
    BASE_URL21 = "https://api.meowtv.ru";
    DEC_API2 = "https://enc-dec.app/api";
    UA7 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS13 = {
      "User-Agent": UA7,
      Origin: "https://meowtv.ru",
      Referer: "https://meowtv.ru/",
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    SERVERS2 = [
      { id: "acme", label: "Acme" },
      { id: "dcloud", label: "Dcloud" },
      { id: "tik", label: "TCloud" },
      { id: "ipcloud", label: "IPcloud" },
      { id: "turkce", label: "T\xFCrk\xE7e", movieOnly: true },
      { id: "hindi", label: "Hindi" },
      { id: "english", label: "English" }
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/movenerds.js
var movenerds_exports = {};
__export(movenerds_exports, {
  getStream: () => getStream31
});
function mapSource(source) {
  if (!source || !source.url) return null;
  if (source.type !== "hls" && source.type !== "mp4") return null;
  if (!/^https?:\/\//.test(source.url)) return null;
  return {
    url: source.url,
    headers: {
      "User-Agent": source.headers?.["User-Agent"] || getUA(),
      Referer: source.headers?.Referer || `${BASE_URL22}/`,
      Origin: source.headers?.Origin || BASE_URL22
    },
    server: source.name || source.providerName || "MoverNerds",
    quality: source.quality || "1080p",
    type: source.type,
    skipProxy: true
  };
}
async function getStream31(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  if (!meta?.title) return null;
  const params = new URLSearchParams({
    tmdbId: String(id),
    type: isTv ? "tv" : "movie",
    title: meta.title
  });
  if (meta.year) params.set("year", String(meta.year));
  if (isTv) {
    params.set("season", String(s));
    params.set("episode", String(e));
    params.set("language", "en");
  }
  const url = `${API_BASE3}/stream?${params.toString()}`;
  const headers = {
    "User-Agent": getUA(),
    Accept: "application/json",
    Referer: `${BASE_URL22}/`,
    Origin: BASE_URL22
  };
  try {
    const res = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(2e4)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const primary = Array.isArray(data?.primarySources) ? data.primarySources : [];
    if (!primary.length) return null;
    const allUrls = primary.map(mapSource).filter(Boolean);
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL22, API_BASE3;
var init_movenerds = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/movenerds.js"() {
    init_helpers();
    BASE_URL22 = "https://movenerds.space";
    API_BASE3 = "https://api.movenerds.space/api";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/moviebox.js
var moviebox_exports = {};
__export(moviebox_exports, {
  getStream: () => getStream32
});
function formatSize(sizeBytes) {
  if (!sizeBytes || typeof sizeBytes !== "number") return "";
  const gb = sizeBytes / (1024 * 1024 * 1024);
  return gb >= 1 ? `${gb.toFixed(2)} GB` : `${Math.round(sizeBytes / (1024 * 1024))} MB`;
}
async function getStream32(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const season = isTv ? parseInt(s, 10) || 1 : 1;
  const episode = isTv ? parseInt(e, 10) || 1 : 1;
  const apiUrl = isTv ? `${BASE_URL23}/api/embed-tmdb/${id}?type=tv&se=${season}&ep=${episode}` : `${BASE_URL23}/api/embed-tmdb/${id}?type=movie`;
  try {
    const payload = await fetchJson(apiUrl, {
      headers: HEADERS14,
      signal: AbortSignal.timeout(8e3)
    });
    if (!payload || !payload.ok || payload.noSource) return null;
    const streamList = Array.isArray(payload.streams) && payload.streams.length > 0 ? payload.streams : payload.mp4 ? [{ url: payload.mp4, resolution: payload.resolution || 720 }] : [];
    if (!streamList.length) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const item of streamList) {
      const streamUrl = item?.url;
      if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http") || seen.has(streamUrl)) {
        continue;
      }
      seen.add(streamUrl);
      const resolution = item.resolution ? `${item.resolution}p` : "720p";
      const sizeStr = item.size ? formatSize(parseInt(item.size, 10)) : "";
      const sizeLabel = sizeStr ? ` [${sizeStr}]` : "";
      allUrls.push({
        url: streamUrl,
        server: `MovieBox ${resolution}${sizeLabel}`,
        quality: resolution,
        type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
        headers: PLAYBACK_HEADERS13
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL23, PLAYBACK_REFERER, HEADERS14, PLAYBACK_HEADERS13;
var init_moviebox = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/moviebox.js"() {
    init_helpers();
    BASE_URL23 = "https://net79.cc";
    PLAYBACK_REFERER = "https://mzfi.me/";
    HEADERS14 = {
      Accept: "application/json",
      Referer: `${BASE_URL23}/`,
      Origin: BASE_URL23,
      "User-Agent": USER_AGENT
    };
    PLAYBACK_HEADERS13 = {
      Referer: PLAYBACK_REFERER
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/movienerds.js
var movienerds_exports = {};
__export(movienerds_exports, {
  getStream: () => getStream33
});
function isBadUrl(url) {
  if (!url) return true;
  const lower = String(url).toLowerCase();
  let decoded = "";
  try {
    decoded = decodeURIComponent(lower);
  } catch {
  }
  return BAD_PATTERNS.some((p) => lower.includes(p) || decoded.includes(p));
}
function isValidSource(src) {
  if (!src || !src.url) return false;
  const url = String(src.url).toLowerCase();
  const rawUrl = String(src.rawUrl || "").toLowerCase();
  if (url.includes("unavailable") || rawUrl.includes("unavailable")) return false;
  if (!url.startsWith("http://") && !url.startsWith("https://")) return false;
  return !isBadUrl(url) && !isBadUrl(rawUrl);
}
async function getStream33(args) {
  const { id, s, e, config } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const params = new URLSearchParams({
    tmdbId: String(id),
    type: isTv ? "tv" : "movie",
    lang: "en"
  });
  if (isTv) {
    params.set("season", String(s));
    params.set("episode", String(e));
  }
  try {
    const res = await fetch(`${API_BASE4}/api/stream?${params.toString()}`, {
      headers: API_HEADERS2,
      signal: AbortSignal.timeout(config?.timeout || 35e3)
    });
    if (!res.ok) return null;
    const data = await res.json();
    const sources = Array.isArray(data?.sources) ? data.sources.filter(isValidSource) : [];
    const direct = sources.filter((src) => src.type !== "embed" && src.isDirect !== false);
    const embed = sources.filter((src) => src.type === "embed" || src.isDirect === false);
    const sorted = direct.length ? [...direct, ...embed] : embed;
    if (!sorted.length) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const src of sorted) {
      if (seen.has(src.url)) continue;
      seen.add(src.url);
      const rawUrl = String(src.url);
      const type = src.type === "embed" ? "hls" : rawUrl.includes(".m3u8") ? "hls" : rawUrl.includes(".mpd") ? "dash" : "mp4";
      const quality = src.quality ? /^\d+$/.test(String(src.quality)) ? `${src.quality}p` : String(src.quality) : "Auto";
      const serverName = src.server || src.name || "Direct";
      allUrls.push({
        url: rawUrl,
        server: `MovieNerds - ${serverName}`,
        quality,
        type,
        headers: PLAYBACK_HEADERS14
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var API_BASE4, STREAM_ORIGIN, API_HEADERS2, PLAYBACK_HEADERS14, BAD_PATTERNS;
var init_movienerds = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/movienerds.js"() {
    init_helpers();
    API_BASE4 = "https://api.movienerds.online";
    STREAM_ORIGIN = "https://vidrock.net";
    API_HEADERS2 = {
      Accept: "application/json",
      "x-client-app": "movienerds",
      "x-app-key": "mn_sec_2026_stream_auth"
    };
    PLAYBACK_HEADERS14 = {
      "User-Agent": USER_AGENT,
      Referer: `${STREAM_ORIGIN}/`,
      Origin: STREAM_ORIGIN
    };
    BAD_PATTERNS = [
      "apopheniaatlas.site",
      "lifestylefreedomlab.site",
      "aoneroom.com/other",
      "/other/202",
      "mb=1",
      "b164fbfb4347792950bdfbfb563d39d9",
      "dummy",
      "teaser",
      "trailer",
      "promo",
      "sample",
      "fastcloud.live",
      "bigtits",
      "tiktokcdn.com",
      "tiktokcdn",
      "tos-alisg",
      "tos-maliva",
      "byteoversea",
      "ibytedtos",
      "ibyteimg",
      "bytedance",
      "staticreverie.site",
      "staticreverie"
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/movy.js
var movy_exports = {};
__export(movy_exports, {
  getStream: () => getStream34
});
function scramble(e) {
  e >>>= 0;
  e ^= e >>> 16;
  e = Math.imul(e, 2246822507) >>> 0;
  e ^= e >>> 13;
  e = Math.imul(e, 3266489909) >>> 0;
  return (e ^ e >>> 16) >>> 0;
}
function rotl(e, a) {
  e >>>= 0;
  a &= 31;
  return a === 0 ? e >>> 0 : (e << a | e >>> 32 - a) >>> 0;
}
function initCipherState(keyStr, seedStr) {
  let keyLen = keyStr.length;
  if ((keyLen * (keyLen + 1) & 1) === 1) {
    const S2 = new Array(256);
    for (let i = 0; i < 256; i++) S2[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = j + S2[i] + keyStr.charCodeAt(i % keyStr.length) & 255;
      const tmp = S2[i];
      S2[i] = S2[j];
      S2[j] = tmp;
    }
    let acc = 1732584193;
    for (let i = 0; i < keyStr.length; i++) {
      acc = rotl((acc ^ Math.imul(keyStr.charCodeAt(i), K[15 & i])) >>> 0, 5);
    }
    return { S: S2, acc: scramble(acc) };
  }
  const S = new Array(61);
  let hash = 2166136261;
  for (let i = 0; i < keyStr.length; i++) {
    hash = Math.imul(hash ^ keyStr.charCodeAt(i), 16777619) >>> 0;
  }
  let n = scramble(scramble(hash) ^ scramble(seedStr >>> 0 ^ 2654435769)) >>> 0;
  for (let i = 0; i < 8; i++) {
    if (isEven(i)) {
      const idx = n % 61;
      n = rotl(n + 2654435769 >>> 0, 7 + (7 & i));
      S[idx] = (n ^ scramble(n)) >>> 0;
      n = scramble(n + idx >>> 0);
    } else {
      S[i] = K[15 & i];
    }
  }
  return {
    S,
    acc: scramble(2779096485 ^ n) >>> 0
  };
}
function nextKeystreamWord(state, step) {
  const S = state.S;
  let acc = state.acc;
  const idx = acc % 61;
  const hasIdx = 0 - Number(idx in S);
  const sVal = S[idx] >>> 0;
  const c = Math.imul(2654435769, step + 1) >>> 0;
  let b = ((acc ^ (sVal ^ c) >>> 0) >>> 0 | (acc & (sVal ^ c) & hasIdx) >>> 0) >>> 0;
  b = (rotl(b + acc >>> 0, 31 & idx) ^ rotl(acc, 31 & Math.imul(idx, 7))) >>> 0;
  acc = scramble(b + 2654435769 >>> 0);
  S[idx] = acc >>> 0;
  state.acc = acc;
  return acc >>> 0;
}
function decodeBase64Url(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/").padEnd(4 * Math.ceil(str.length / 4), "=");
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function decryptPayload2(ciphertext, seed, mediaId) {
  const rawBytes = decodeBase64Url(ciphertext);
  const totalLen = rawBytes.length;
  const state = initCipherState(seed, mediaId);
  const keystream = new Uint8Array(totalLen);
  let byteIdx = 0;
  let step = 0;
  while (byteIdx < totalLen) {
    const word = nextKeystreamWord(state, step++);
    keystream[byteIdx++] = 255 & word;
    if (byteIdx < totalLen) keystream[byteIdx++] = word >>> 8 & 255;
    if (byteIdx < totalLen) keystream[byteIdx++] = word >>> 16 & 255;
    if (byteIdx < totalLen) keystream[byteIdx++] = word >>> 24 & 255;
  }
  for (let i = 0; i < totalLen; i++) {
    rawBytes[i] ^= keystream[i];
  }
  for (let i = 0; i < MAGIC.length; i++) {
    if (rawBytes[i] !== MAGIC[i]) {
      throw new Error("decrypt failed: bad seed or tampered payload");
    }
  }
  const payload = rawBytes.subarray(MAGIC.length);
  return new TextDecoder("utf-8").decode(payload);
}
async function getStream34(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  const headers = {
    Accept: "*/*",
    Origin: "https://www.movy.sx",
    Referer: "https://www.movy.sx/",
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
  };
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  const title = meta?.title || "";
  const year = meta?.year ? String(meta.year) : "";
  const imdbId = meta?.imdbId || "";
  if (!title) return null;
  const seedRes = await fetchJson(`https://api.wecollege.net/seed?mediaId=${id}`, { headers }).catch(() => null);
  const seed = seedRes?.seed;
  if (!seed) return null;
  const servers = ["miami", "boise", "vegas", "chicago", "reno", "seattle"];
  const allUrls = [];
  for (const srv of servers) {
    const params = new URLSearchParams({
      title,
      mediaType: type,
      year: String(year),
      episodeId: String(e || 1),
      seasonId: String(s || 1),
      tmdbId: String(id),
      imdbId: String(imdbId || ""),
      enc: "2",
      seed
    });
    const url = `https://api.wecollege.net/${srv}/sources?${params.toString()}`;
    const rawEnc = await fetchText(url, { headers }).catch(() => null);
    if (!rawEnc || rawEnc.length < 20 || rawEnc.startsWith("{") || rawEnc.startsWith("<")) continue;
    try {
      const dec = decryptPayload2(rawEnc.trim(), seed, id);
      const parsed = JSON.parse(dec);
      if (Array.isArray(parsed?.sources)) {
        for (const src of parsed.sources) {
          if (src?.url) {
            allUrls.push({
              url: src.url,
              server: `Movy - ${srv.toUpperCase()} (${src.quality || "Auto"})`,
              quality: src.quality || "Auto",
              type: src.url.includes(".m3u8") ? "hls" : "mp4",
              headers: {
                Referer: "https://www.movy.sx/",
                Origin: "https://www.movy.sx"
              }
            });
          }
        }
      }
    } catch {
    }
    if (allUrls.length) break;
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var K, MAGIC, isEven;
var init_movy = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/movy.js"() {
    init_helpers();
    K = [
      1116352408,
      1899447441,
      3049323471,
      3921009573,
      961987163,
      1508970993,
      2453635748,
      2870763221,
      3624381080,
      310598401,
      607225278,
      1426881987,
      1925078388,
      2162078206,
      2614888103,
      3248222580
    ];
    MAGIC = [109, 118, 109, 49];
    isEven = (e) => (e * (e + 1) & 1) === 0;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/mynimeku.js
var mynimeku_exports = {};
__export(mynimeku_exports, {
  getStream: () => getStream35
});
function titleOk(post, title, year) {
  const nt = normText(post);
  const short = normText(headTitle(title));
  const words = short.split(/\s+/).filter((w) => w.length >= 2);
  if (!words.length) return false;
  let hit = words.every((w) => new RegExp(`\\b${w}\\b`).test(nt));
  if (!hit) {
    const compact = short.replace(/[^a-z0-9]+/g, "");
    hit = compact.length >= 8 && nt.replace(/[^a-z0-9]+/g, "").includes(compact);
  }
  if (!hit) return false;
  return words.length === 1 ? year != null && new RegExp(`\\b${year}\\b`).test(nt) : true;
}
function seasonOk(post, season) {
  const nth = post.match(/(\d+)(?:st|nd|rd|th)\s+season/i);
  const m = post.match(/season\s*(\d+)/i);
  const n = nth ? Number(nth[1]) : m ? Number(m[1]) : null;
  return n == null ? season === 1 : n === season;
}
async function searchSeries(title, season, year) {
  const q = headTitle(title);
  const run = async (query) => {
    const r = await fetchPage(`${BASE}/?s=${encodeURIComponent(query)}`);
    if (!r || !r.ok) return [];
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const a of extractAnchors(r.text, BASE)) {
      const href = a.href.split("?")[0];
      if (!href.includes("/series/") || seen.has(href) || !a.text) continue;
      seen.add(href);
      if (titleOk(a.text, title, year) && seasonOk(a.text, season)) out.push(href);
    }
    return out;
  };
  const res = await run(q);
  return res.length || q === title ? res : run(title);
}
function extractFiles(html) {
  const h1 = html.match(/<h1[^>]*class="[^"]*(?:entry-title|mynimeku-episode-head__title)[^"]*"[^>]*>([\s\S]*?)<\/h1>/i);
  const title = (h1 ? stripTags(h1[1]) : "").replace(INDO_RE, "").replace(/\s+/g, " ").trim();
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const a of extractAnchors(html)) {
    const m = a.href.match(FILE_RE);
    if (!m) continue;
    const u = `https://file.mydriveku.my.id/${m[1].toLowerCase()}/${m[2]}`;
    if (seen.has(u)) continue;
    seen.add(u);
    const name = title || a.text || "download";
    out.push({ url: u, name, tags: ["Indonesian", ...extractTags(name, a.text)] });
  }
  return out;
}
function findEpisodeUrl(html, ep) {
  for (const a of extractAnchors(html, `${BASE}/`)) {
    if (!a.href.includes("/episode/")) continue;
    if (new RegExp(`episode-0*${ep}(?:\\D|$)`, "i").test(a.href) || new RegExp(`episode\\s*0*${ep}\\b`, "i").test(a.text)) {
      return a.href;
    }
  }
  return null;
}
async function getStream35(args) {
  const meta = await resolveContentMeta(args);
  if (!meta) return null;
  const { title, year, isTv, s, e } = meta;
  if (isTv && e == null) return null;
  const posts = await searchSeries(title, isTv ? s : 1, year);
  if (!posts.length) return null;
  const r = await fetchPage(posts[0]);
  if (!r || !r.ok) return null;
  if (!isTv) {
    const epUrl2 = findEpisodeUrl(r.text, 1);
    if (!epUrl2) return toStreamResult(extractFiles(r.text), "Mynimeku");
    const r22 = await fetchPage(epUrl2);
    return r22 && r22.ok ? toStreamResult(extractFiles(r22.text), "Mynimeku") : null;
  }
  const epUrl = findEpisodeUrl(r.text, e);
  if (!epUrl) return null;
  const r2 = await fetchPage(epUrl);
  return r2 && r2.ok ? toStreamResult(extractFiles(r2.text), "Mynimeku") : null;
}
var BASE, FILE_RE, INDO_RE, headTitle;
var init_mynimeku = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/mynimeku.js"() {
    init_helpers();
    BASE = "https://www.mynimeku.com";
    FILE_RE = /file\.mydriveku\.my\.id\/api\/v1\/(public|private)\/([^/?&]+)/i;
    INDO_RE = /\bsubtitle\s+indonesia\b|\bsub(?:title)?\s*indo(?:nesia)?\b/i;
    headTitle = (title) => (title || "").trim().split(/\s+-/)[0].replace(/^[\s-:]+|[\s-:]+$/g, "") || (title || "").trim();
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/net79.js
var net79_exports = {};
__export(net79_exports, {
  getStream: () => getStream36
});
async function getStream36(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const url = isTv ? `${BASE_URL24}/api/embed-tmdb/${id}?type=tv&se=${s}&ep=${e}` : `${BASE_URL24}/api/embed-tmdb/${id}?type=movie`;
  const headers = {
    Accept: "application/json",
    Referer: `${BASE_URL24}/`,
    Origin: BASE_URL24,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
  };
  const res = await fetchJson(url, { headers }).catch(() => null);
  if (!res || !res.ok || res.noSource) return null;
  const allUrls = [];
  if (Array.isArray(res.streams) && res.streams.length > 0) {
    for (const stream of res.streams) {
      if (stream?.url) {
        allUrls.push({
          url: stream.url,
          quality: stream.resolution ? `${stream.resolution}p` : "Auto",
          server: `Net79 - ${stream.resolution ? `${stream.resolution}p` : "MP4"}`,
          type: stream.url.includes(".m3u8") ? "hls" : "mp4",
          headers: {
            Referer: `${BASE_URL24}/`,
            Origin: BASE_URL24
          }
        });
      }
    }
  } else if (res.mp4) {
    allUrls.push({
      url: res.mp4,
      quality: res.resolution ? `${res.resolution}p` : "Auto",
      server: `Net79 - ${res.resolution ? `${res.resolution}p` : "MP4"}`,
      type: res.mp4.includes(".m3u8") ? "hls" : "mp4",
      headers: {
        Referer: `${BASE_URL24}/`,
        Origin: BASE_URL24
      }
    });
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL24;
var init_net79 = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/net79.js"() {
    init_helpers();
    BASE_URL24 = "https://net79.cc";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/netplayz.js
var netplayz_exports = {};
__export(netplayz_exports, {
  getStream: () => getStream37
});
import crypto4 from "node:crypto";
function decrypt(raw2) {
  const decipher = crypto4.createDecipheriv("aes-128-cbc", KEY, KEY);
  const decoded = Buffer.from(raw2, "base64");
  return Buffer.concat([decipher.update(decoded), decipher.final()]).toString("utf8");
}
function parseDecrypted(raw2) {
  const text = decrypt(raw2).trim();
  const quoted = text.replace(/(?<=[:\[,]\s*)(\d{16,})(?=\s*[,\]}])/g, '"$1"');
  return JSON.parse(quoted);
}
async function hwnouFetch(url, { method = "GET", body = null, signal } = {}) {
  try {
    const headers = {
      Accept: "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      "User-Agent": OKHTTP_UA
    };
    if (body) headers["Content-Type"] = "application/json;charset=utf-8";
    const res = await fetch(url, { method, body, headers, signal });
    if (!res.ok) return null;
    const text = await res.text();
    if (!text) return null;
    return parseDecrypted(text);
  } catch {
    return null;
  }
}
function pickBestVideo(ep) {
  const videos = (ep?.videos || []).filter((v) => v && v.premiumProPermission === false);
  if (!videos.length) return (ep?.videos || [])[0] || null;
  videos.sort((a, b) => (b.resolution || 0) - (a.resolution || 0));
  return videos[0];
}
function pickLanguageId(ep) {
  const tracks = ep?.tracks || [];
  const pref = tracks.find((t) => t && t.languageId === 1003);
  return (pref || tracks[0] || {}).languageId || null;
}
function normalizeTitle3(title) {
  return String(title).toLowerCase().replace(/ /g, "+");
}
async function getStream37(args) {
  const { id, s, e, sdk: sdk2, signal } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const episodeNum = isTv ? parseInt(e, 10) || 1 : 1;
  let title = args?.title;
  if (!title) {
    try {
      const meta = await getTmdbMetadata(id, isTv, resolveTmdbKey(args, sdk2));
      title = meta?.title;
    } catch {
    }
  }
  if (!title) return null;
  try {
    const searchUrl = `${API_BASE5}/film-api/v2.1.2/movie/searchByKeyword?keyword=${encodeURIComponent(normalizeTitle3(title))}&page=1&size=20&mode=1&secure=0&channel=IndiaA&appMarket=GuanWang&packageName=com.external.castle&clientType=1`;
    const searchData = await hwnouFetch(searchUrl, { signal });
    const rows = searchData?.data?.rows || [];
    if (!rows.length) return null;
    const wantMovie = !isTv;
    const candidates = rows.filter((r) => r.movieType === 2 === wantMovie);
    if (!candidates.length) return null;
    const exact = candidates.find((r) => String(r.title || "").toLowerCase() === String(title).toLowerCase());
    const match2 = exact || candidates[0];
    const movieId = match2.id;
    if (!movieId) return null;
    const detailsUrl = `${API_BASE5}/film-api/v2.1.2/movie?movieId=${movieId}&packageName=com.external.castle&clientType=1`;
    const detailsData = await hwnouFetch(detailsUrl, { signal });
    const episodes = detailsData?.data?.episodes || [];
    if (!episodes.length) return null;
    const ep = isTv ? episodes.find((x) => Number(x.number) === episodeNum) || episodes[0] : episodes[0];
    const video = pickBestVideo(ep);
    if (!video) return null;
    const languageId = pickLanguageId(ep);
    const streamApiUrl = `${API_BASE5}/film-api/v2.0.7/movie/getVideo2?clientType=1&packageName=PKG&channel=CHANNEL&lang=en-US`;
    const streamBody = JSON.stringify({
      appMarket: "GuanWang",
      woolUser: "false",
      isp: "Android",
      useVipCdn: "false",
      movieId,
      episodeId: ep.id,
      isNewUser: "true",
      resolution: video.resolution,
      mode: "1",
      clientType: "1",
      apkSignKey: APK_SIGN_KEY2,
      androidVersion: "11",
      networkType: "NETWORK_WIFI",
      packageName: "com.external.castle",
      languageId
    });
    const streamData = await hwnouFetch(streamApiUrl, { method: "POST", body: streamBody, signal });
    const videoUrl = streamData?.data?.videoUrl;
    if (!videoUrl) return null;
    const quality = video.resolutionDescription || (video.resolution ? `${video.resolution}p` : "Auto");
    const type = videoUrl.includes(".m3u8") ? "hls" : videoUrl.includes(".mpd") ? "dash" : "mp4";
    const allUrls = [{
      url: videoUrl,
      server: `NetPlayz - ${quality}`,
      quality,
      type,
      headers: STREAM_HEADERS
    }];
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var API_BASE5, KEY, OKHTTP_UA, APK_SIGN_KEY2, STREAM_HEADERS;
var init_netplayz = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/netplayz.js"() {
    init_helpers();
    API_BASE5 = "https://api.hwnou.com";
    KEY = Buffer.from("fJATm*kgfJT!BgJB", "utf8");
    OKHTTP_UA = "okhttp/3.2.0";
    APK_SIGN_KEY2 = "ED0955EB04E67A1D9F3305B95454FED485261475";
    STREAM_HEADERS = {
      "User-Agent": USER_AGENT,
      Referer: "https://thugtv.online/",
      Origin: "https://thugtv.online"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/peestream.js
var peestream_exports = {};
__export(peestream_exports, {
  getSources: () => getSources3,
  getStream: () => getStream38
});
async function getStream38(args) {
  const { id, s, e, server, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  let title = args?.title || "";
  let releaseYear = args?.year || "";
  let imdbId = args?.imdbId || "";
  let seasonTmdbId = args?.seasonTmdbId || "";
  let episodeTmdbId = args?.episodeTmdbId || "";
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    if (meta) {
      title = title || meta.title || "";
      if (!releaseYear && meta.year) releaseYear = String(meta.year);
      if (!imdbId && meta.imdbId) imdbId = meta.imdbId;
      if (isTv) {
        if (!seasonTmdbId && Array.isArray(meta.seasons)) {
          const matchedSeason = meta.seasons.find((item) => item.season_number === Number(s));
          if (matchedSeason) seasonTmdbId = String(matchedSeason.id);
        }
        if (!episodeTmdbId && apiKey) {
          try {
            const seasonData = await fetchJson(`https://api.themoviedb.org/3/tv/${id}/season/${s}?api_key=${apiKey}`);
            if (seasonData?.episodes) {
              const matchedEp = seasonData.episodes.find((ep) => ep.episode_number === Number(e));
              if (matchedEp) episodeTmdbId = String(matchedEp.id);
            }
          } catch {
          }
        }
      }
    }
  } catch {
  }
  const queryParams = new URLSearchParams({
    type,
    tmdbId: String(id),
    title: title || String(id)
  });
  if (releaseYear) queryParams.set("releaseYear", String(releaseYear));
  if (imdbId) queryParams.set("imdbId", String(imdbId));
  if (isTv) {
    queryParams.set("seasonNumber", String(s));
    queryParams.set("episodeNumber", String(e));
    if (seasonTmdbId) queryParams.set("seasonTmdbId", String(seasonTmdbId));
    if (episodeTmdbId) queryParams.set("episodeTmdbId", String(episodeTmdbId));
  }
  const allUrls = [];
  try {
    const scrapeUrl = `${BASE_URL25}/scrape?${queryParams.toString()}`;
    const res = await fetch(scrapeUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/event-stream",
        Referer: `${BASE_URL25}/`
      },
      signal: AbortSignal.timeout(2e4)
    });
    if (res.ok) {
      const text = await res.text();
      const events = text.split("\n\n");
      for (const ev of events) {
        if (ev.includes("event: completed")) {
          const dataMatch = ev.match(/data:\s*(.+)/);
          if (dataMatch) {
            try {
              const parsed = JSON.parse(dataMatch[1].trim());
              const stream = parsed.stream;
              const streamUrl = stream?.playlist || stream?.url || stream?.file;
              if (streamUrl) {
                const sourceName = PROVIDERS2[parsed.sourceId] || parsed.sourceId || "Poseidon";
                allUrls.push({
                  url: streamUrl,
                  server: `PeeStream - ${sourceName}`,
                  quality: "Auto",
                  type: stream.type === "hls" || streamUrl.includes(".m3u8") ? "hls" : "mp4",
                  headers: stream.headers || {
                    "User-Agent": USER_AGENT
                  }
                });
              }
            } catch {
            }
          }
        }
      }
    }
  } catch {
  }
  if (server && server !== "all") {
    const clean = server.toLowerCase().replace("peestream - ", "").trim();
    const filtered = allUrls.filter((u) => u.server.toLowerCase().includes(clean));
    if (filtered.length) return { url: filtered[0].url, headers: filtered[0].headers, allUrls: filtered };
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
async function getSources3() {
  return Object.values(PROVIDERS2).map((name) => `PeeStream - ${name}`);
}
var BASE_URL25, PROVIDERS2;
var init_peestream = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/peestream.js"() {
    init_helpers();
    BASE_URL25 = "https://providers.peestream.in";
    PROVIDERS2 = {
      purstream: "Athena",
      vidrock: "Thor",
      vaplayer: "Poseidon",
      netmirror: "Ra"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/pengu.js
var pengu_exports = {};
__export(pengu_exports, {
  getStream: () => getStream39
});
async function getStream39(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const apiKey = resolveTmdbKey(args, sdk2);
  const manifest = sdk2?.penguManifest || null;
  if (!apiKey || !manifest || !manifest.endsWith("manifest.json")) return null;
  const baseUrl = manifest.split("/manifest.json")[0];
  if (!baseUrl) return null;
  try {
    const imdbId = await resolveImdbId(id, isTv, apiKey);
    if (!imdbId) return null;
    const path = isTv ? `/stream/series/${imdbId}:${s}:${e}.json` : `/stream/movie/${imdbId}.json`;
    const res = await fetchJson(`${baseUrl}${path}`);
    if (!res?.streams?.length) return null;
    const allUrls = res.streams.map((stream) => {
      if (!stream.url) return null;
      const headers = stream.behaviorHints?.proxyHeaders?.request || {};
      return {
        url: stream.url,
        server: `Pengu - ${stream.name || "Server"}`,
        quality: "Auto",
        type: stream.url.includes(".m3u8") ? "hls" : "mp4",
        headers: Object.keys(headers).length > 0 ? headers : void 0,
        skipProxy: stream.behaviorHints?.notWebReady === false
      };
    }).filter(Boolean);
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var init_pengu = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/pengu.js"() {
    init_helpers();
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/purstream.js
var purstream_exports = {};
__export(purstream_exports, {
  getStream: () => getStream40
});
async function getStream40(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  try {
    const meta = await getTmdbMetadata(id, isTv, apiKey);
    if (!meta?.titles?.length) return null;
    const title = meta.titles[0];
    const searchUrl = `${API_BASE6}/search-bar/search/${encodeURIComponent(title)}`;
    const searchData = await fetchJson(searchUrl, {
      headers: HEADERS15,
      signal: AbortSignal.timeout(1e4)
    });
    const items = searchData?.data?.items?.movies?.items || [];
    const lowerTitle = title.toLowerCase();
    let match2 = items.find(
      (item) => item.type === type && item.title?.toLowerCase() === lowerTitle && (!meta.year || item.release_date?.startsWith(String(meta.year)))
    );
    if (!match2) {
      match2 = items.find((item) => item.type === type);
    }
    if (!match2?.id) return null;
    const streamUrl = isTv ? `${API_BASE6}/stream/${match2.id}/episode?season=${s}&episode=${e}` : `${API_BASE6}/stream/${match2.id}`;
    const json = await fetchJson(streamUrl, {
      headers: HEADERS15,
      signal: AbortSignal.timeout(1e4)
    });
    const sources = json?.data?.items?.sources;
    if (json?.type !== "success" || !Array.isArray(sources) || !sources.length) return null;
    const chosen = sources.find((src) => src.stream_url);
    if (!chosen?.stream_url) return null;
    const streamHeaders = {
      "User-Agent": USER_AGENT,
      Referer: `${DOMAIN}/`
    };
    const allUrls = [{
      url: chosen.stream_url,
      headers: streamHeaders,
      server: "purstream",
      quality: chosen.source_name || "Auto",
      type: chosen.format || "hls",
      skipProxy: true
    }];
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var DOMAIN, API_BASE6, HEADERS15;
var init_purstream = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/purstream.js"() {
    init_helpers();
    DOMAIN = "https://purstream.ad";
    API_BASE6 = "https://api.purstream.ad/api/v1";
    HEADERS15 = {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/plain, */*",
      Referer: `${DOMAIN}/`,
      Origin: DOMAIN,
      "X-Requested-With": "XMLHttpRequest",
      "Sec-Fetch-Dest": "empty",
      "Sec-Fetch-Mode": "cors",
      "Sec-Fetch-Site": "same-site"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/rivestream.js
var rivestream_exports = {};
__export(rivestream_exports, {
  getSources: () => getSources4,
  getStream: () => getStream41
});
function generateRiveSecretKey(e) {
  if (e === void 0 || e === null) return "rive";
  try {
    let t, n;
    const r = String(e);
    if (isNaN(Number(e))) {
      const sum = r.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      t = C_ARRAY[sum % C_ARRAY.length] || Buffer.from(r).toString("base64");
      n = Math.floor(sum % r.length / 2);
    } else {
      const i2 = Number(e);
      t = C_ARRAY[i2 % C_ARRAY.length] || Buffer.from(r).toString("base64");
      n = Math.floor(i2 % r.length / 2);
    }
    const i = r.slice(0, n) + t + r.slice(n);
    const o = (function(str) {
      const t2 = String(str);
      let n2 = 3735928559 ^ t2.length;
      for (let e2 = 0; e2 < t2.length; e2++) {
        const r2 = t2.charCodeAt(e2);
        const rXor = (131 * e2 + 89 ^ r2 << e2 % 5) & 255;
        const r22 = r2 ^ rXor;
        n2 = (n2 << 7 | n2 >>> 25) >>> 0 ^ r22;
        const idx = (65535 & n2) * 60205;
        const o2 = (n2 >>> 16) * 60205 << 16;
        n2 = idx + o2 >>> 0;
        n2 ^= n2 >>> 11;
      }
      n2 ^= n2 >>> 15;
      n2 = (65535 & n2) * 49842 + ((n2 >>> 16) * 49842 << 16) >>> 0;
      n2 ^= n2 >>> 13;
      n2 = (65535 & n2) * 40503 + ((n2 >>> 16) * 40503 << 16) >>> 0;
      n2 ^= n2 >>> 16;
      n2 = (65535 & n2) * 10196 + ((n2 >>> 16) * 10196 << 16) >>> 0;
      return (n2 ^= n2 >>> 15).toString(16).padStart(8, "0");
    })(
      (function(str) {
        const s = String(str);
        let t2 = 0;
        for (let n2 = 0; n2 < s.length; n2++) {
          const r2 = s.charCodeAt(n2);
          const i2 = ((t2 = r2 + (t2 << 6) + (t2 << 16) - t2 >>> 0) << n2 % 5 | t2 >>> 32 - n2 % 5) >>> 0;
          t2 ^= (i2 ^ (r2 << n2 % 7 | r2 >>> 8 - n2 % 7)) >>> 0;
          t2 = t2 + (t2 >>> 11 ^ t2 << 3) >>> 0;
        }
        t2 ^= t2 >>> 15;
        t2 = (65535 & t2) * 49842 + (((t2 >>> 16) * 49842 & 65535) << 16) >>> 0;
        t2 ^= t2 >>> 13;
        t2 = (65535 & t2) * 40503 + (((t2 >>> 16) * 40503 & 65535) << 16) >>> 0;
        return (t2 ^= t2 >>> 16).toString(16).padStart(8, "0");
      })(i)
    );
    return Buffer.from(o, "utf-8").toString("base64");
  } catch {
    return "topSecret";
  }
}
async function fetchRiveServices() {
  try {
    const secretKey = generateRiveSecretKey();
    const url = `https://www.rivestream.app/api/backendfetch?requestID=VideoProviderServices&secretKey=${encodeURIComponent(secretKey)}`;
    const res = await fetchJson(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Referer: "https://www.rivestream.app/",
        Accept: "application/json, text/plain, */*"
      },
      signal: AbortSignal.timeout(6e3)
    });
    return Array.isArray(res?.data) && res.data.length ? res.data : DEFAULT_SERVICES;
  } catch {
    return DEFAULT_SERVICES;
  }
}
async function fetchServiceStreams(service, isMovie, id, s, e, secretKey, referer) {
  try {
    const cb = service === "primevids" || service === "citadel" ? `&cb=${Math.floor(Date.now() / 3e6)}` : "";
    const reqID = isMovie ? "movieVideoProvider" : "tvVideoProvider";
    const params = isMovie ? `requestID=${reqID}&id=${encodeURIComponent(id)}&service=${service}${cb}&secretKey=${encodeURIComponent(secretKey)}` : `requestID=${reqID}&id=${encodeURIComponent(id)}&season=${encodeURIComponent(s)}&episode=${encodeURIComponent(e)}&service=${service}${cb}&secretKey=${encodeURIComponent(secretKey)}`;
    const url = `https://www.rivestream.app/api/backendfetch?${params}`;
    const res = await fetchJson(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Referer: referer,
        Accept: "application/json, text/plain, */*"
      },
      signal: AbortSignal.timeout(1e4)
    });
    if (!res?.data?.sources || !Array.isArray(res.data.sources)) return [];
    const streams = [];
    for (const item of res.data.sources) {
      if (!item || !item.url) continue;
      const format = String(item.format || "").toLowerCase();
      const urlStr = String(item.url || "").toLowerCase();
      const isM3U8 = format === "hls" || format === "m3u8" || urlStr.includes(".m3u8") || urlStr.includes(".txt");
      streams.push({
        url: item.url,
        server: `Rive (${item.source || service})`,
        quality: String(item.quality || "Auto"),
        type: isM3U8 ? "hls" : "mp4",
        headers: {
          "User-Agent": USER_AGENT,
          Referer: referer
        }
      });
    }
    return streams;
  } catch {
    return [];
  }
}
async function getStream41(args) {
  const { id, s, e, server } = args || {};
  const isTv = s != null && e != null;
  const isMovie = !isTv;
  const secretKey = generateRiveSecretKey(id);
  const referer = isMovie ? `https://www.rivestream.app/watch?type=movie&id=${id}` : `https://www.rivestream.app/watch?type=tv&id=${id}&season=${s}&episode=${e}`;
  let services = await fetchRiveServices();
  if (server && server !== "all") {
    const clean = server.toLowerCase().replace("rive (", "").replace(")", "").replace("rive", "").trim();
    services = services.filter((srv) => srv.toLowerCase().includes(clean));
    if (!services.length) services = await fetchRiveServices();
  }
  const settled = await Promise.allSettled(
    services.map((srv) => fetchServiceStreams(srv, isMovie, id, s, e, secretKey, referer))
  );
  const allUrls = [];
  for (const r of settled) {
    if (r.status === "fulfilled" && Array.isArray(r.value)) {
      allUrls.push(...r.value);
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
async function getSources4() {
  const services = await fetchRiveServices();
  return services.map((s) => `Rive (${s})`);
}
var C_ARRAY, DEFAULT_SERVICES;
var init_rivestream = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/rivestream.js"() {
    init_helpers();
    C_ARRAY = [
      "4Z7lUo",
      "gwIVSMD",
      "PLmz2elE2v",
      "Z4OFV0",
      "SZ6RZq6Zc",
      "zhJEFYxrz8",
      "FOm7b0",
      "axHS3q4KDq",
      "o9zuXQ",
      "4Aebt",
      "wgjjWwKKx",
      "rY4VIxqSN",
      "kfjbnSo",
      "2DyrFA1M",
      "YUixDM9B",
      "JQvgEj0",
      "mcuFx6JIek",
      "eoTKe26gL",
      "qaI9EVO1rB",
      "0xl33btZL",
      "1fszuAU",
      "a7jnHzst6P",
      "wQuJkX",
      "cBNhTJlEOf",
      "KNcFWhDvgT",
      "XipDGjST",
      "PCZJlbHoyt",
      "2AYnMZkqd",
      "HIpJh",
      "KH0C3iztrG",
      "W81hjts92",
      "rJhAT",
      "NON7LKoMQ",
      "NMdY3nsKzI",
      "t4En5v",
      "Qq5cOQ9H",
      "Y9nwrp",
      "VX5FYVfsf",
      "cE5SJG",
      "x1vj1",
      "HegbLe",
      "zJ3nmt4OA",
      "gt7rxW57dq",
      "clIE9b",
      "jyJ9g",
      "B5jXjMCSx",
      "cOzZBZTV",
      "FTXGy",
      "Dfh1q1",
      "ny9jqZ2POI",
      "X2NnMn",
      "MBtoyD",
      "qz4Ilys7wB",
      "68lbOMye",
      "3YUJnmxp",
      "1fv5Imona",
      "PlfvvXD7mA",
      "ZarKfHCaPR",
      "owORnX",
      "dQP1YU",
      "dVdkx",
      "qgiK0E",
      "cx9wQ",
      "5F9bGa",
      "7UjkKrp",
      "Yvhrj",
      "wYXez5Dg3",
      "pG4GMU",
      "MwMAu",
      "rFRD5wlM"
    ];
    DEFAULT_SERVICES = [
      "apex",
      "pulse",
      "solstice",
      "quasar",
      "horizon",
      "primevids",
      "flowcast",
      "asiacloud",
      "citadel",
      "hindicast",
      "guru"
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/streamaggregator.js
var streamaggregator_exports = {};
__export(streamaggregator_exports, {
  getStream: () => getStream42
});
async function getStream42(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const mediaType = isTv ? "tv" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  const ua = getUA();
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  const title = meta?.title || String(id);
  const year = meta?.year ? String(meta.year) : "";
  const formattedTitle = encodeURIComponent(title).replaceAll("%20", "+");
  const params = new URLSearchParams({
    type: mediaType,
    stream: "true"
  });
  if (year) params.set("year", String(year));
  if (isTv) {
    params.set("season", String(s));
    params.set("episode", String(e));
  }
  const scrapeUrl = `${BASE_URL26}/api/scrape?title=${formattedTitle}&${params.toString()}`;
  const res = await fetch(scrapeUrl, {
    headers: {
      "User-Agent": ua,
      Referer: `${BASE_URL26}/`,
      Origin: BASE_URL26,
      Accept: "text/event-stream, application/x-ndjson, text/plain, */*"
    },
    signal: AbortSignal.timeout(9e4)
  });
  if (!res.ok) return null;
  const lines = [];
  if (res.body?.getReader) {
    const reader = res.body.getReader();
    const decoder2 = new TextDecoder("utf-8");
    let buffer = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder2.decode(value, { stream: true });
        const parts = buffer.split("\n");
        buffer = parts.pop() || "";
        for (const part of parts) {
          const trimmed = part.trim();
          if (trimmed) lines.push(trimmed);
        }
      }
    } catch {
    }
    if (buffer.trim()) lines.push(buffer.trim());
  } else {
    const text = await res.text();
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (trimmed) lines.push(trimmed);
    }
  }
  const seenUrls = /* @__PURE__ */ new Set();
  const allUrls = [];
  for (const line of lines) {
    try {
      const raw2 = line.startsWith("data:") ? line.slice(5).trim() : line;
      if (!raw2 || raw2 === "[DONE]") continue;
      const item = JSON.parse(raw2);
      const streamUrl = String(item?.url || "").trim();
      if (!streamUrl || !streamUrl.startsWith("http") || seenUrls.has(streamUrl)) continue;
      seenUrls.add(streamUrl);
      const serverName = item.server || item.providerKey || "Stream";
      const quality = item.quality ? ` \xB7 ${item.quality}` : "";
      const size = item.size ? ` (${item.size})` : "";
      const label = `${serverName}${quality}${size}`;
      const headers = {
        "User-Agent": ua,
        ...item.headers && typeof item.headers === "object" ? item.headers : {}
      };
      if (item.referer) {
        headers.Referer = item.referer;
      }
      allUrls.push({
        url: streamUrl,
        label,
        server: serverName,
        quality: item.quality || "Auto",
        type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
        headers
      });
    } catch {
    }
  }
  if (allUrls.length === 0) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL26;
var init_streamaggregator = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/streamaggregator.js"() {
    init_helpers();
    BASE_URL26 = "https://streamaggregator.in";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/streamrip.js
var streamrip_exports = {};
__export(streamrip_exports, {
  getStream: () => getStream43
});
function qualityWeight2(q) {
  const s = String(q).toLowerCase();
  if (s.includes("4k") || s.includes("2160")) return 2160;
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
async function getStream43(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const targetUrl = isTv ? `${BASE_URL27}/tv/${id}/${s}/${e}` : `${BASE_URL27}/movie/${id}`;
  try {
    const html = await fetchText(targetUrl, {
      headers: HEADERS16,
      signal: AbortSignal.timeout(1e4)
    });
    if (!html || !html.includes("/get?t=")) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    const linkRegex = /<a[^>]+href=["'](\/get\?t=[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match2;
    while ((match2 = linkRegex.exec(html)) !== null) {
      const rawHref = match2[1];
      const inner = match2[2];
      const fullUrl = rawHref.startsWith("http") ? rawHref : `${BASE_URL27}${rawHref}`;
      if (seen.has(fullUrl)) continue;
      seen.add(fullUrl);
      const resMatch = inner.match(/font-extrabold[^>]*>([^<]+)<\/span>/i);
      const serverMatch = inner.match(/font-semibold[^>]*>([^<]+)<\/span>/i);
      const sizeMatch = inner.match(/(\d+(?:\.\d+)?\s*(?:GB|MB|KB)|Size unknown)/i);
      const langMatch = inner.match(/line-clamp-2[^>]*>([^<]+)<\/span>/i);
      const quality = resMatch ? resMatch[1].trim() : "Auto";
      const serverName = serverMatch ? serverMatch[1].trim() : "Streamrip";
      const size = sizeMatch ? sizeMatch[1].trim() : "";
      const lang = langMatch ? langMatch[1].trim() : "";
      let serverLabel = `Streamrip - ${serverName}`;
      if (quality && quality !== "Auto") serverLabel += ` ${quality}`;
      if (lang) serverLabel += ` (${lang})`;
      if (size && size !== "Size unknown") serverLabel += ` [${size}]`;
      allUrls.push({
        url: fullUrl,
        server: serverLabel,
        quality,
        type: "mp4",
        headers: PLAYBACK_HEADERS15
      });
    }
    if (!allUrls.length) {
      const tokenRegex = /["'](\/get\?t=[a-zA-Z0-9_-]+)["']/g;
      let tokenMatch;
      while ((tokenMatch = tokenRegex.exec(html)) !== null) {
        const fullUrl = `${BASE_URL27}${tokenMatch[1]}`;
        if (seen.has(fullUrl)) continue;
        seen.add(fullUrl);
        allUrls.push({
          url: fullUrl,
          server: "Streamrip",
          quality: "Auto",
          type: "mp4",
          headers: PLAYBACK_HEADERS15
        });
      }
    }
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => qualityWeight2(b.quality) - qualityWeight2(a.quality));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL27, HEADERS16, PLAYBACK_HEADERS15;
var init_streamrip = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/streamrip.js"() {
    init_helpers();
    BASE_URL27 = "https://streamrip.fun";
    HEADERS16 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL27}/`,
      Origin: BASE_URL27,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS15 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL27}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/subsl.js
var subsl_exports = {};
__export(subsl_exports, {
  getStream: () => getStream44
});
async function getApiBase() {
  if (cachedApi) return cachedApi;
  const r = await fetchPage(SITE);
  if (!r || !r.ok) return null;
  const chunks = [...new Set(r.text.match(/\/_next\/static\/chunks\/[^"']+\.js/g) || [])];
  for (const ch of chunks) {
    const js = await fetchPage(`${SITE}${ch}`);
    if (!js || !js.ok) continue;
    const m1 = js.text.match(/let r="(https:\/\/[^"]+)",a=\{getTrendingMovies/);
    if (m1) {
      cachedApi = m1[1].replace(/\/$/, "");
      return cachedApi;
    }
    const m2 = js.text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (m2) {
      cachedApi = m2[0].replace(/\/$/, "");
      return cachedApi;
    }
  }
  return null;
}
async function headSize(url) {
  try {
    const h = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(1e4) });
    const cl = h.headers.get("content-length");
    return cl && /^\d+$/.test(cl) ? formatBytes(Number(cl)) : "";
  } catch {
    return "";
  }
}
async function getStream44(args) {
  const meta = await resolveContentMeta(args);
  if (!meta) return null;
  const { title, year, tmdbId, imdbId, isTv, s, e } = meta;
  if (isTv && e == null) return null;
  const api = await getApiBase();
  if (!api) return null;
  const wt = normText(title);
  if (!isTv) {
    const r2 = await fetchPage(`${api}/movies/search/?title=${encodeURIComponent(title)}`);
    if (!r2 || !r2.ok) return null;
    let movies = [];
    try {
      movies = JSON.parse(r2.text)?.movies || [];
    } catch {
      return null;
    }
    const movie = movies.find((m) => imdbId && (m.imdb_code || "").toLowerCase() === imdbId.toLowerCase()) || movies.find((m) => normText(m.title) === wt && (!year || String(m.year) === String(year))) || movies.find((m) => normText(m.title).includes(wt) && (!year || String(m.year) === String(year)));
    if (!movie) return null;
    const out = [];
    for (const link of movie.movie_links || []) {
      if (!link?.url) continue;
      const name = `${title} ${link.quality || ""}`.trim();
      const sz = await headSize(link.url);
      out.push({ url: link.url, name, tags: extractTags(name, sz) });
    }
    return toStreamResult(out, "SubSL");
  }
  const r = await fetchPage(`${api}/tvshows/search/?title=${encodeURIComponent(title)}`);
  if (!r || !r.ok) return null;
  let shows = [];
  try {
    shows = JSON.parse(r.text)?.tv_shows || [];
  } catch {
    return null;
  }
  const show = shows.find((sh) => {
    const code = (sh.imdb_code || "").toLowerCase();
    return imdbId && code === imdbId.toLowerCase() || tmdbId && (code === `tv${tmdbId}` || code === String(tmdbId));
  }) || shows.find((sh) => normText(sh.title) === wt && (!year || String(sh.year) === String(year)));
  if (!show) return null;
  let seasons = show.seasons || [];
  if (!seasons.length && show.id) {
    const r2 = await fetchPage(`${api}/tvshows/${show.id}`);
    if (r2 && r2.ok) {
      try {
        seasons = JSON.parse(r2.text)?.seasons || [];
      } catch {
      }
    }
  }
  for (const sea of seasons) {
    if (Number(sea.season_number || 0) !== s) continue;
    const ep = (sea.episodes || []).find((epItem) => Number(epItem.episode_number || 0) === e);
    if (ep?.video_link) {
      const name = `${title} S${String(s).padStart(2, "0")}E${String(e).padStart(2, "0")}`;
      const sz = await headSize(ep.video_link);
      return toStreamResult([{ url: ep.video_link, name, tags: extractTags(name, sz) }], "SubSL");
    }
  }
  return null;
}
var SITE, cachedApi;
var init_subsl = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/subsl.js"() {
    init_helpers();
    SITE = "https://subsl.top";
    cachedApi = null;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/taroflix.js
var taroflix_exports = {};
__export(taroflix_exports, {
  getStream: () => getStream45
});
import crypto5 from "node:crypto";
async function getScheme(force = false) {
  if (!force && schemeCache && Date.now() - schemeAt < 12e4) {
    return schemeCache;
  }
  try {
    const res = await fetch(`${BACKEND_BASE}/api/scheme`, {
      headers: HEADERS17,
      signal: AbortSignal.timeout(5e3)
    });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data.v === "number") {
        schemeCache = data;
        schemeAt = Date.now();
        return schemeCache;
      }
    }
  } catch {
  }
  schemeCache = FALLBACK_SCHEME;
  schemeAt = Date.now();
  return schemeCache;
}
async function loadWasm() {
  if (wasmExports) return wasmExports;
  const res = await fetch(`${BACKEND_BASE}/decrypt.wasm`, {
    headers: HEADERS17,
    signal: AbortSignal.timeout(8e3)
  });
  if (!res.ok) throw new Error(`Failed to load decrypt.wasm: ${res.status}`);
  const bytes = await res.arrayBuffer();
  const env = { abort: () => {
  } };
  const { instance } = await WebAssembly.instantiate(bytes, { env });
  wasmExports = instance.exports;
  return wasmExports;
}
function deriveKey(pub, sch) {
  const basis = sch.v >= 2 ? `${pub}|${sch.v}|${sch.salt}` : `${pub}${sch.salt}`;
  return new Uint8Array(crypto5.createHash("sha256").update(basis, "utf8").digest());
}
function untransform(out, pub, sch) {
  if (sch.transform === "reverse") {
    return out.slice().reverse();
  }
  if (sch.transform === "xor2") {
    const basis = `${sch.xk}|${sch.v}|${pub}`;
    const k2 = new Uint8Array(crypto5.createHash("sha256").update(basis, "utf8").digest());
    const copy = new Uint8Array(out);
    for (let i = 0; i < copy.length; i++) {
      copy[i] ^= k2[i % 32];
    }
    return copy;
  }
  return out;
}
async function decWith(raw2, pub, sch) {
  const [key, exports] = await Promise.all([
    deriveKey(pub, sch),
    loadWasm()
  ]);
  const { memory, allocBuffer, freeBuffer, normalizeBuffer } = exports;
  const binary = Buffer.from(raw2.enc, "base64");
  const encBytes = new Uint8Array(binary);
  const encPtr = allocBuffer(encBytes.length);
  const keyPtr = allocBuffer(32);
  const outPtr = allocBuffer(encBytes.length);
  try {
    let view = new Uint8Array(memory.buffer);
    view.set(encBytes, encPtr);
    view.set(key, keyPtr);
    const len = normalizeBuffer(encPtr, encBytes.length, keyPtr, outPtr);
    view = new Uint8Array(memory.buffer);
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      out[i] = view[outPtr + i];
    }
    const untransformed = untransform(out, pub, sch);
    return JSON.parse(new TextDecoder().decode(untransformed));
  } finally {
    freeBuffer(encPtr);
    freeBuffer(keyPtr);
    freeBuffer(outPtr);
  }
}
async function decryptResponse(raw2, pub) {
  if (!raw2 || !raw2.enc) return raw2;
  try {
    const sch = await getScheme();
    if (sch.mode === "kill") return null;
    try {
      return await decWith(raw2, pub, sch);
    } catch {
      const fresh = await getScheme(true);
      if (fresh && fresh.mode !== "kill" && fresh.v !== sch.v) {
        return await decWith(raw2, pub, fresh);
      }
      return null;
    }
  } catch {
    return null;
  }
}
function parseStreamData(data, srv) {
  if (!data) return [];
  const type = srv.responseType || "stream";
  const serverName = srv.name || "Default";
  const urls = [];
  const add = (url, quality = "Auto", isPrimary = false) => {
    if (!url || typeof url !== "string" || !url.startsWith("http")) return;
    const cleanUrl = url.replace(/#\.mp4$/i, "");
    let qStr = String(quality || "Auto").trim();
    if (/^\d+$/.test(qStr)) qStr = `${qStr}p`;
    urls.push({
      url: cleanUrl,
      server: `TaroFlix - ${serverName}`,
      quality: qStr,
      type: cleanUrl.includes(".m3u8") || cleanUrl.includes("workers.dev") ? "hls" : cleanUrl.includes(".mpd") ? "dash" : "mp4",
      headers: PLAYBACK_HEADERS16,
      isPrimary
    });
  };
  if (type === "vidly" && Array.isArray(data.streams)) {
    for (const s of data.streams) {
      if (s?.url) {
        add(s.url, s.quality || s.label || "Auto", true);
      }
    }
  } else if (type === "vidlink") {
    if (typeof data.combinedPlaylistUrl === "string" && data.combinedPlaylistUrl) {
      add(data.combinedPlaylistUrl, "Auto", true);
    }
    if (data.stream?.playlist) {
      add(data.stream.playlist, "Auto", false);
    }
  } else if (type === "cipher") {
    const bigbang = (data.servers || []).find((s) => s && s.name === "BigBang");
    add(bigbang?.url || data.url);
  } else if (type === "xpass" && Array.isArray(data.sources)) {
    const sel = data.sources.find((s) => s.server === data.selectedServer || s.label === data.selectedServer) || data.sources[0];
    add(sel?.file);
  } else if (type === "qualities" && Array.isArray(data.qualities)) {
    for (const q of data.qualities) {
      add(q.url, q.quality);
    }
  } else if (type === "sources" && Array.isArray(data.sources)) {
    for (const s of data.sources) {
      add(s.url, s.name || (s.resolution ? `${s.resolution}p` : "Auto"));
    }
  } else if (type === "lordflix") {
    if (typeof data.playlist === "string") add(data.playlist);
    else if (Array.isArray(data.stream) && data.stream.length) {
      const prim = data.stream.find((s) => s.id === "primary") || data.stream[0];
      add(prim?.playlist);
    }
  } else if (type === "vidnest") {
    const vd = data.data;
    if (vd?.url) add(vd.url);
    else if (Array.isArray(vd?.streams)) {
      for (const s of vd.streams) {
        add(s.url, s.resolution || s.language || "Auto");
      }
    }
  } else {
    const fallback = data.url || data.stream || data.streamUrl;
    if (fallback) add(fallback);
  }
  return urls;
}
function scoreStream(item) {
  let score = 0;
  if (item.url?.includes("workers.dev")) score += 5e4;
  if (item.url?.includes("/v1.")) score += 3e4;
  if (item.isPrimary) score += 2e4;
  if (item.server?.includes("Hemlic") || item.server?.includes("Siddle")) score += 15e3;
  if (item.server?.includes("Tyler")) score += 1e4;
  if (item.type === "hls") score += 1e3;
  return score;
}
async function getStream45(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const queryType = isTv ? `series&season=${s}&episode=${e}` : "movie";
  const referer = isTv ? `${BACKEND_BASE}/api/cinero/series/${id}/${s}/${e}` : `${BACKEND_BASE}/api/cinero/movie/${id}`;
  const requestHeaders = {
    ...HEADERS17,
    Referer: referer
  };
  const candidateBatch = ACTIVE_SERVERS.slice(0, 5);
  const settled = await Promise.allSettled(
    candidateBatch.map(async (srv) => {
      const apiUrl = `${BACKEND_BASE}/api/proxy?server=${encodeURIComponent(srv.name)}&tmdb=${id}&type=${queryType}`;
      const res = await fetch(apiUrl, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(1e4)
      });
      if (!res.ok) return null;
      const raw2 = await res.json().catch(() => null);
      if (!raw2) return null;
      const decrypted = await decryptResponse(raw2, String(id));
      return parseStreamData(decrypted, srv);
    })
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const res of settled) {
    if (res.status !== "fulfilled" || !Array.isArray(res.value)) continue;
    for (const item of res.value) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push(item);
    }
  }
  if (!allUrls.length) return null;
  allUrls.sort((a, b) => scoreStream(b) - scoreStream(a));
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BACKEND_BASE, FALLBACK_SCHEME, HEADERS17, PLAYBACK_HEADERS16, ACTIVE_SERVERS, wasmExports, schemeCache, schemeAt;
var init_taroflix = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/taroflix.js"() {
    init_helpers();
    BACKEND_BASE = "https://starkio.cyou";
    FALLBACK_SCHEME = {
      v: 1,
      salt: "c1n3t4r-0bf5c4t10n-s4lt-v1-2024-09",
      xk: "c1n3t4r-0uter-xk-v1",
      transform: "none",
      mode: "on"
    };
    HEADERS17 = {
      "User-Agent": USER_AGENT,
      Accept: "*/*",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: `${BACKEND_BASE}/`,
      Origin: BACKEND_BASE
    };
    PLAYBACK_HEADERS16 = {
      "User-Agent": USER_AGENT,
      Referer: `${BACKEND_BASE}/`,
      Origin: BACKEND_BASE
    };
    ACTIVE_SERVERS = [
      { name: "Hemlic [Multi]", responseType: "vidly" },
      { name: "Siddle", responseType: "vidly" },
      { name: "Tyler", responseType: "vidlink" },
      { name: "Cipher [Multi]", responseType: "cipher" },
      { name: "Eternal", responseType: "xpass" },
      { name: "Posiden", responseType: "qualities", quality: "1080p" },
      { name: "Helix", responseType: "sources", quality: "1080p" },
      { name: "Rimora", responseType: "vidnest", quality: "1080p" }
    ];
    wasmExports = null;
    schemeCache = null;
    schemeAt = 0;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/tattooin.js
var tattooin_exports = {};
__export(tattooin_exports, {
  getStream: () => getStream46
});
function titleHit(name, title, year, needYear) {
  const want = tok(title);
  const have = tok(name);
  if (!want.length || have.length < want.length) return false;
  if (needYear && year && !have.includes(String(year))) return false;
  const yearOk = !year || have.includes(String(year));
  for (let i = 0; i <= have.length - want.length; i++) {
    if (!want.every((w, j) => have[i + j] === w)) continue;
    if (i && !NEXT_RE.test(have[i - 1])) continue;
    if (i + want.length >= have.length || NEXT_RE.test(have[i + want.length]) || year != null && yearOk) return true;
  }
  return false;
}
function getSeasons(name) {
  const set = /* @__PURE__ */ new Set();
  for (const m of name.matchAll(/(?:^|[^a-z0-9])s(\d{1,2})(?!\d)/gi)) set.add(Number(m[1]));
  for (const m of name.matchAll(/season\s*(\d{1,2})\b/gi)) set.add(Number(m[1]));
  return set;
}
function isSingleEp(name) {
  if (/s\d{1,2}[\s._-]*e\d{1,3}[\s._-]*(?:-|–|to)[\s._-]*e?\d/i.test(name)) return false;
  return /s\d{1,2}[\s._-]*e\d{1,3}/i.test(name) || /(?<![a-z0-9])\d{1,2}x\d{2,3}(?![a-z0-9])/i.test(name);
}
async function fetchDir(url) {
  const r = await fetchPage(url);
  if (!r || r.status !== 200) return [];
  const base = url.endsWith("/") ? url : `${url}/`;
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const a of extractAnchors(r.text, base)) {
    if (a.text === ".." || a.text === "Parent Directory" || a.href.includes("?") || a.href.includes("/_h5ai/")) continue;
    if (a.href.length <= base.length || seen.has(a.href)) continue;
    seen.add(a.href);
    const name = a.text || decodeURIComponent(a.href.replace(/\/$/, "").split("/").pop() || "");
    out.push({ name, url: a.href, isDir: a.href.endsWith("/") });
  }
  return out;
}
async function getStream46(args) {
  const meta = await resolveContentMeta(args);
  if (!meta) return null;
  const { title, year, isTv, s, e } = meta;
  const rootEntries = await fetchDir(ROOT);
  const hits = rootEntries.filter((it) => {
    if (!titleHit(it.name, title, year, !isTv && year != null)) return false;
    const seas = getSeasons(it.name);
    if (!isTv) return seas.size === 0;
    if (seas.size && !seas.has(s)) return false;
    return seas.size > 0 || it.isDir;
  });
  const out = [];
  const isVideo = (n) => VIDEO_EXT.test(n) && !SKIP_FILE.test(n);
  const epHit = (n) => new RegExp(`(?:^|[^a-z0-9])(?:s0*${s}[\\s._-]*e0*${e}|0*${s}x0*${e})(?:[^a-z0-9]|$)`, "i").test(n);
  for (const h of hits) {
    const files = h.isDir ? (await fetchDir(h.url)).filter((x) => !x.isDir && isVideo(x.name)) : isVideo(h.name) ? [h] : [];
    for (const f of files) {
      if (isTv && e == null && isSingleEp(f.name)) continue;
      if (isTv && e != null && !epHit(f.name)) continue;
      out.push({ url: f.url, name: f.name, tags: extractTags(f.name) });
    }
  }
  return toStreamResult(out, "Tattooin");
}
var BASE2, ROOT, VIDEO_EXT, SKIP_FILE, NEXT_RE, tok;
var init_tattooin = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/tattooin.js"() {
    init_helpers();
    BASE2 = "https://tattooin.ru";
    ROOT = `${BASE2}/ftp/upload/`;
    VIDEO_EXT = /\.(mkv|mp4|avi|m4v|ts|iso|m2ts)$/i;
    SKIP_FILE = /(^|[._-])sample([._-]|$)/i;
    NEXT_RE = /^(?:(?:19|20)\d{2}|s\d{1,2}(?:e\d{1,3})?|\d{1,2}x\d{2,3}|\d{3,4}p|4k|uhd|hdr\d*|sdr|hlg|dv|dovi?|web|webdl|webrip|bluray|blu|bdrip|brrip|bdremux|remux|hdtv|hdrip|x265|x264|h265|h264|hevc|avc|av1|season|complete|extended|uncut|hybrid|proper|repack|truehd|atmos|dts)$/;
    tok = (s) => decodeURIComponent(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/thugtv.js
var thugtv_exports = {};
__export(thugtv_exports, {
  getStream: () => getStream47
});
async function getStream47(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const path = isTv ? `/stream/tv/${id}/${s}/${e}` : `/stream/movie/${id}`;
  const mainUrl = `${API_BASE7}${path}`;
  const headers = {
    Accept: "application/json",
    Referer: `${BASE_URL28}/`,
    Origin: BASE_URL28,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
  };
  const res = await fetchJson(mainUrl, { headers }).catch(() => null);
  if (!res || !Array.isArray(res.sources) || !res.sources.length) return null;
  const allUrls = [];
  for (const src of res.sources) {
    if (src.type === "embed") continue;
    if (src.url && src.url.startsWith("http")) {
      allUrls.push({
        url: src.url,
        server: `ThugTV - ${src.name || src.label || "Direct"} (${src.quality || "Auto"})`,
        quality: src.quality || "Auto",
        type: src.url.includes(".m3u8") ? "hls" : "mp4",
        headers: {
          Referer: `${BASE_URL28}/`,
          Origin: BASE_URL28
        }
      });
      continue;
    }
    if (src.resolvePath) {
      const cleanPath = src.resolvePath.startsWith("/") ? src.resolvePath : `/${src.resolvePath}`;
      const resolveUrl = `${BASE_URL28}/api${cleanPath}`;
      try {
        const resolved = await fetchJson(resolveUrl, { headers });
        const directUrl = resolved?.source?.url;
        if (directUrl && directUrl.startsWith("http")) {
          allUrls.push({
            url: directUrl,
            server: `ThugTV - ${resolved.source.name || resolved.source.label || src.name || "Direct"}`,
            quality: resolved.source.quality || src.quality || "Auto",
            type: directUrl.includes(".m3u8") ? "hls" : "mp4",
            headers: {
              Referer: `${BASE_URL28}/`,
              Origin: BASE_URL28
            }
          });
        }
      } catch {
      }
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL28, API_BASE7;
var init_thugtv = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/thugtv.js"() {
    init_helpers();
    BASE_URL28 = "https://thugtv.online";
    API_BASE7 = "https://api.thugtv.online/api";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/todaytvseries.js
var todaytvseries_exports = {};
__export(todaytvseries_exports, {
  getStream: () => getStream48
});
async function searchSeries2(title) {
  const r = await fetchPage(`${BASE3}/search-series?tmpl=raw&type=json&searchphrase=all&searchword=${encodeURIComponent(title)}`, {
    headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" }
  }, 25e3);
  if (r && r.status === 200) {
    try {
      const results = JSON.parse(r.text)?.results || [];
      const items = results.filter((row) => row.url && row.title).map((row) => ({ title: row.title.trim(), url: new URL(row.url, `${BASE3}/`).href }));
      if (items.length) return items;
    } catch {
    }
  }
  for (const q of [title, `"${title}"`]) {
    const r2 = await fetchPage(`${BASE3}/search-series?searchword=${encodeURIComponent(q)}&searchphrase=all`, {}, 25e3);
    if (!r2 || r2.status !== 200) continue;
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const a of extractAnchors(r2.text, `${BASE3}/`)) {
      if (!a.href.includes("/tv-series/") || !a.text || seen.has(a.href)) continue;
      seen.add(a.href);
      out.push({ title: a.text, url: a.href });
    }
    if (out.length) return out;
  }
  return [];
}
async function getStream48(args) {
  const meta = await resolveContentMeta(args);
  if (!meta || !meta.isTv || meta.e == null) return null;
  const { title, s, e } = meta;
  const items = await searchSeries2(title);
  if (!items.length) return null;
  const wt = normText(title);
  const url = items.find((it) => normText(it.title) === wt)?.url || items.find((it) => {
    const nt = normText(it.title);
    return nt.includes(wt) || wt.includes(nt) || wt.split(/\s+/).some((w) => w.length > 2 && nt.includes(w));
  })?.url;
  if (!url) return null;
  const r = await fetchPage(url, {}, 25e3);
  if (!r || r.status !== 200 || r.text.includes("Just a moment")) return null;
  const secMatch = r.text.match(new RegExp(`Download\\s+Season\\s*0*${s}\\s*</h[0-9]>([\\s\\S]*?)(?=Download\\s+Season\\s*\\d+\\s*</h[0-9]>|$)`, "i"));
  const chunk = secMatch ? secMatch[1] : r.text;
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  for (const row of chunk.matchAll(/cell2">\s*(S\d+E\d+)\s*<\/div>[\s\S]*?href="(https?:\/\/[^"]+)"/gi)) {
    if (!new RegExp(`S0*${s}E0*${e}\\b`, "i").test(row[1]) || seen.has(row[2])) continue;
    seen.add(row[2]);
    const fname = decodeURIComponent(row[2].replace(/\/$/, "").split("/").pop() || "");
    const name = fname && fname.includes(".") ? fname : row[1];
    out.push({ url: row[2], name, tags: extractTags(name, row[2], row[0]) });
  }
  if (!out.length) {
    for (const a of extractAnchors(chunk)) {
      if (!a.href.startsWith("http") || !new RegExp(`S0*${s}E0*${e}\\b`, "i").test(a.href) || seen.has(a.href)) continue;
      seen.add(a.href);
      const fname = decodeURIComponent(a.href.replace(/\/$/, "").split("/").pop() || "");
      out.push({ url: a.href, name: fname, tags: extractTags(fname, a.href) });
    }
  }
  return toStreamResult(out, "TodayTVSeries");
}
var BASE3;
var init_todaytvseries = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/todaytvseries.js"() {
    init_helpers();
    BASE3 = "https://www.todaytvseries1.com";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/torrentio.js
var torrentio_exports = {};
__export(torrentio_exports, {
  getStream: () => getStream49
});
import https from "node:https";
async function getStream49(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const requestPath = isTv ? `/v1/sources/stream?type=tv&id=${id}&s=${s}&e=${e}` : `/v1/sources/stream?type=movie&id=${id}`;
  return new Promise((resolve) => {
    const options = {
      hostname: "s.torrentio.to",
      port: 443,
      path: requestPath,
      method: "GET",
      headers: {
        "Accept": "text/event-stream",
        "Accept-Language": "en-US,en;q=0.9",
        "Origin": "https://stream.vidplay.to",
        "Referer": "https://stream.vidplay.to/",
        "Sec-CH-UA": '"Not-A.Brand";v="99", "Microsoft Edge";v="157", "Chromium";v="157"',
        "Sec-CH-UA-Mobile": "?0",
        "Sec-CH-UA-Platform": '"Windows"',
        "Sec-Fetch-Dest": "empty",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "cross-site",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 Edg/157.0.0.0",
        "Connection": "keep-alive"
      },
      timeout: 25e3
    };
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    let buffer = "";
    let resolved = false;
    const done = (result) => {
      if (resolved) return;
      resolved = true;
      try {
        req.destroy();
      } catch {
      }
      resolve(result);
    };
    const req = https.request(options, (res) => {
      if (res.statusCode !== 200) {
        return done(null);
      }
      res.setEncoding("utf8");
      res.on("data", (chunk) => {
        buffer += chunk;
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith("data: ")) {
            try {
              const data = JSON.parse(trimmed.slice(6));
              if (Array.isArray(data?.sources)) {
                for (const src of data.sources) {
                  if (!src?.url || seen.has(src.url)) continue;
                  seen.add(src.url);
                  const provName = src.provider?.name || data.provider?.name || "Server";
                  const rawQ = src.quality ? String(src.quality).trim() : "Auto";
                  const quality = /^\d+$/i.test(rawQ) ? `${rawQ}p` : rawQ;
                  const type = src.type || (src.url.includes(".m3u8") ? "hls" : "mp4");
                  allUrls.push({
                    url: src.url,
                    server: `Torrentio - ${provName}`,
                    quality,
                    type,
                    headers: PLAYBACK_HEADERS17
                  });
                }
              }
            } catch {
            }
            if (allUrls.length > 0) {
              return done({
                url: allUrls[0].url,
                headers: allUrls[0].headers,
                allUrls
              });
            }
          }
        }
      });
      res.on("end", () => {
        if (allUrls.length > 0) {
          done({
            url: allUrls[0].url,
            headers: allUrls[0].headers,
            allUrls
          });
        } else {
          done(null);
        }
      });
      res.on("error", () => {
        done(allUrls.length ? { url: allUrls[0].url, headers: allUrls[0].headers, allUrls } : null);
      });
    });
    req.on("timeout", () => {
      done(allUrls.length ? { url: allUrls[0].url, headers: allUrls[0].headers, allUrls } : null);
    });
    req.on("error", () => {
      done(allUrls.length ? { url: allUrls[0].url, headers: allUrls[0].headers, allUrls } : null);
    });
    req.end();
  });
}
var PLAYBACK_HEADERS17;
var init_torrentio = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/torrentio.js"() {
    PLAYBACK_HEADERS17 = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 Edg/157.0.0.0",
      "Referer": "https://stream.vidplay.to/",
      "Origin": "https://stream.vidplay.to"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/trendimovies.js
var trendimovies_exports = {};
__export(trendimovies_exports, {
  getStream: () => getStream50
});
function deepUnwrap(value) {
  if (Array.isArray(value)) {
    if (value.length === 2 && (value[0] === 0 || value[0] === 1)) {
      return deepUnwrap(value[1]);
    }
    return value.map(deepUnwrap);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, deepUnwrap(v)])
    );
  }
  return value;
}
function detectFileType(url, item) {
  const ext = item?.format || item?.extension || item?.ext || item?.type;
  if (ext) return String(ext).toLowerCase().replace(/^\./, "");
  const lower = String(url).toLowerCase();
  if (lower.includes(".m3u8")) return "hls";
  if (lower.includes(".mpd")) return "dash";
  if (lower.includes(".mp4")) return "mp4";
  if (lower.includes(".avi")) return "avi";
  return "mkv";
}
function qualityWeight3(q) {
  const s = String(q || "").toLowerCase();
  if (s.includes("4k") || s.includes("2160")) return 2160;
  const m = s.match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function toStreamLinks(raw2) {
  if (!Array.isArray(raw2)) return [];
  const seen = /* @__PURE__ */ new Set();
  const links = [];
  for (const item of raw2) {
    const url = item?.url ?? item?.file_url ?? item?.link;
    if (!url || typeof url !== "string" || !url.startsWith("http")) continue;
    if (seen.has(url)) continue;
    seen.add(url);
    let quality = item.quality ?? item.resolution ?? "Auto";
    if (/^\d+$/.test(String(quality).trim())) {
      quality = `${quality}p`;
    }
    const size = item.file_size ?? item.size ?? null;
    const language = item.language ?? null;
    const type = detectFileType(url, item);
    let serverLabel = `TrendiMovies - ${quality}`;
    if (language) serverLabel += ` (${language})`;
    if (size) serverLabel += ` [${size}]`;
    links.push({
      url,
      server: serverLabel,
      quality,
      type,
      headers: PLAYBACK_HEADERS18
    });
  }
  return links;
}
function parseAstroIslands(html) {
  const results = [];
  if (!html) return results;
  const regex = /<astro-island[^>]*props="([^"]+)"/g;
  let match2;
  while ((match2 = regex.exec(html)) !== null) {
    try {
      const decoded = match2[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      const unwrapped = deepUnwrap(JSON.parse(decoded));
      if (unwrapped) results.push(unwrapped);
    } catch {
    }
  }
  return results;
}
async function fetchMovieStreams(tmdbId, timeout) {
  try {
    const html = await fetchText(`${BASE4}/movie/${tmdbId}`, {
      headers: HEADERS18,
      signal: AbortSignal.timeout(timeout)
    });
    const islands = parseAstroIslands(html);
    for (const island of islands) {
      const raw2 = island?.links ?? island?.movie?.downloads ?? island?.downloads ?? island?.movie?.links;
      const streams = toStreamLinks(raw2);
      if (streams.length) return streams;
    }
  } catch {
  }
  return [];
}
async function fetchTvStreams(tmdbId, s, e, timeout) {
  let html = null;
  try {
    html = await fetchText(`${BASE4}/tv/${tmdbId}`, {
      headers: HEADERS18,
      signal: AbortSignal.timeout(timeout)
    });
  } catch {
  }
  if (!html) {
    try {
      html = await fetchText(`${BASE4}/show/${tmdbId}`, {
        headers: HEADERS18,
        signal: AbortSignal.timeout(timeout)
      });
    } catch {
    }
  }
  if (!html) return [];
  const islands = parseAstroIslands(html);
  let episodesBySeason = null;
  let downloadsByEpisode = null;
  for (const island of islands) {
    episodesBySeason = island?.episodesBySeason ?? island?.show?.episodes ?? island?.episodes ?? episodesBySeason;
    downloadsByEpisode = island?.downloadsByEpisode ?? island?.downloads ?? downloadsByEpisode;
    if (episodesBySeason && downloadsByEpisode) break;
  }
  if (!episodesBySeason || !downloadsByEpisode) return [];
  const seasonEpisodes = episodesBySeason[String(s)];
  if (!Array.isArray(seasonEpisodes)) return [];
  const ep = seasonEpisodes.find((item) => String(item.episode_number) === String(e));
  if (!ep || ep.id == null) return [];
  const raw2 = downloadsByEpisode[String(ep.id)];
  return toStreamLinks(raw2);
}
async function getStream50(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const timeout = args?.config?.timeout || 25e3;
  const allUrls = isTv ? await fetchTvStreams(id, s, e, timeout) : await fetchMovieStreams(id, timeout);
  if (!allUrls.length) return null;
  allUrls.sort((a, b) => qualityWeight3(b.quality) - qualityWeight3(a.quality));
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE4, HEADERS18, PLAYBACK_HEADERS18;
var init_trendimovies = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/trendimovies.js"() {
    init_helpers();
    BASE4 = "https://trendimovies.com";
    HEADERS18 = {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: `${BASE4}/`
    };
    PLAYBACK_HEADERS18 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE4}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidapi.js
var vidapi_exports = {};
__export(vidapi_exports, {
  VERIFY_HEADERS: () => VERIFY_HEADERS,
  getStream: () => getStream51,
  proxyStream: () => proxyStream
});
function parseHostToken(text) {
  if (text == null) return "";
  const t = String(text).trim();
  if (!t) return "";
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      const j = JSON.parse(t);
      if (typeof j === "string") return j;
      if (j && typeof j === "object") return j.token || j.data || j.string || j.result || "";
    } catch {
    }
  }
  return t;
}
function applyHostToken(url, token) {
  if (!token) return url;
  if (url.includes("__TOKEN__")) return url.split("__TOKEN__").join(token);
  return `${url}${url.includes("?") ? "&" : "?"}token=${token}`;
}
async function getWasmModule(va, headers) {
  const cacheKey = va.wasm_url ? `u:${va.w ?? va.wasm_url}` : `b:${va.w ?? "inline"}`;
  if (wasmModuleCache.has(cacheKey)) {
    return wasmModuleCache.get(cacheKey);
  }
  const promise = (async () => {
    let bytes;
    if (va.wasm_url) {
      const res = await fetch(va.wasm_url, {
        headers,
        signal: AbortSignal.timeout(8e3)
      });
      if (!res.ok) throw new Error(`WASM HTTP ${res.status}`);
      bytes = await res.arrayBuffer();
    } else if (va.wasm) {
      bytes = Buffer.from(va.wasm, "base64");
    } else {
      return null;
    }
    return await WebAssembly.compile(bytes);
  })().catch((err) => {
    wasmModuleCache.delete(cacheKey);
    throw err;
  });
  wasmModuleCache.set(cacheKey, promise);
  return promise;
}
async function decryptStreamUrls(encB64, va, headers) {
  const mod = await getWasmModule(va, headers);
  if (!mod) return [];
  const inst = await WebAssembly.instantiate(mod, {});
  const ex = inst.exports;
  const enc = new Uint8Array(Buffer.from(encB64, "base64"));
  const ptr = ex.alloc(enc.length);
  new Uint8Array(ex.memory.buffer, ptr, enc.length).set(enc);
  const outLen = ex.decrypt(ptr, enc.length);
  if (!outLen || outLen <= 0) return [];
  const txt = new TextDecoder().decode(new Uint8Array(ex.memory.buffer, ptr + 12, outLen));
  return txt.split("\n").map((s) => s.trim()).filter((s) => /^https?:\/\//i.test(s));
}
async function fetchEmbedSrc(embedPath) {
  const vaSrcUrl = `${VA_EMBED_BASE}/embed/va_src.php?path=${encodeURIComponent(embedPath)}`;
  const baseHeaders = {
    "User-Agent": USER_AGENT,
    Accept: "*/*",
    Referer: `${VA_EMBED_BASE}/`
  };
  try {
    const res = await fetch(vaSrcUrl, {
      headers: baseHeaders,
      signal: AbortSignal.timeout(8e3)
    });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data?.src) return data.src;
    }
  } catch {
  }
  try {
    const pageRes = await fetch(`${VA_EMBED_BASE}${embedPath}`, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        Referer: `${VA_EMBED_BASE}/`
      },
      signal: AbortSignal.timeout(8e3)
    });
    const rawCookies = typeof pageRes.headers.getSetCookie === "function" ? pageRes.headers.getSetCookie() : [pageRes.headers.get("set-cookie")].filter(Boolean);
    const cookie = rawCookies.map((c) => c.split(";")[0].trim()).filter(Boolean).join("; ");
    const res = await fetch(vaSrcUrl, {
      headers: {
        ...baseHeaders,
        ...cookie ? { Cookie: cookie } : {}
      },
      signal: AbortSignal.timeout(8e3)
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.src || null;
  } catch {
    return null;
  }
}
async function getStream51(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const embedPath = isTv ? `/embed/tv/${id}/${s}/${e}` : `/embed/movie/${id}`;
  try {
    const rawSrc = await fetchEmbedSrc(embedPath);
    if (!rawSrc) return null;
    const embedUrl = rawSrc.startsWith("http") ? rawSrc : `${VA_EMBED_BASE}${rawSrc}`;
    const embedOrigin = new URL(embedUrl).origin;
    const embedRes = await fetch(embedUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        Referer: `${VA_EMBED_BASE}/`
      },
      signal: AbortSignal.timeout(8e3)
    });
    if (!embedRes.ok) return null;
    const html = await embedRes.text();
    const tokenMatch = html.match(/"apiToken"\s*:\s*"([^"]+)"/) || html.match(/'apiToken'\s*:\s*'([^']+)'/);
    const apiToken = tokenMatch?.[1];
    if (!apiToken) return null;
    const apiUrlMatch = html.match(/"streamDataApiUrl"\s*:\s*"([^"]+)"/);
    const apiBase = apiUrlMatch?.[1] ? apiUrlMatch[1].replace(/\\\//g, "/") : DEFAULT_API_BASE;
    const apiHeaders = {
      Accept: "application/json",
      Origin: embedOrigin,
      Referer: `${embedOrigin}/`,
      "User-Agent": USER_AGENT
    };
    const dataUrl = `${apiBase}?tmdb=${encodeURIComponent(id)}&type=${type}${isTv ? `&season=${encodeURIComponent(s)}&episode=${encodeURIComponent(e)}` : ""}&stream_urls&api_token=${encodeURIComponent(apiToken)}`;
    const apiRes = await fetch(dataUrl, {
      headers: apiHeaders,
      signal: AbortSignal.timeout(1e4)
    });
    if (!apiRes.ok) return null;
    const payload = await apiRes.json().catch(() => null);
    if (!payload || !payload.data) return null;
    let rawStreams = [];
    const va = payload.vp || payload.va;
    if (Array.isArray(payload.data.stream_urls)) {
      rawStreams = payload.data.stream_urls;
    } else if (typeof payload.data.stream_urls === "string" && va) {
      rawStreams = await decryptStreamUrls(payload.data.stream_urls, va, apiHeaders);
    }
    if (!rawStreams.length) return null;
    const origins = [...new Set(rawStreams.map((u) => {
      try {
        return new URL(u).origin;
      } catch {
        return "";
      }
    }).filter(Boolean))];
    const originTokens = /* @__PURE__ */ new Map();
    await Promise.allSettled(
      origins.map(async (origin) => {
        try {
          const tokRes = await fetch(`${origin}/generate.php?api_token=${encodeURIComponent(apiToken)}`, {
            headers: {
              Accept: "*/*",
              Origin: embedOrigin,
              Referer: `${embedOrigin}/`,
              "User-Agent": USER_AGENT
            },
            signal: AbortSignal.timeout(6e3)
          });
          if (!tokRes.ok) return;
          const tokText = await tokRes.text();
          const token = parseHostToken(tokText);
          if (token) originTokens.set(origin, token);
        } catch {
        }
      })
    );
    const playbackHeaders = {
      "User-Agent": USER_AGENT,
      Referer: `${embedOrigin}/`,
      Origin: embedOrigin
    };
    const seen = /* @__PURE__ */ new Set();
    const allUrls = [];
    for (let i = 0; i < rawStreams.length; i++) {
      const rawUrl = String(rawStreams[i] || "").trim();
      if (!/^https?:\/\//i.test(rawUrl)) continue;
      let origin = "";
      try {
        origin = new URL(rawUrl).origin;
      } catch {
      }
      const stampedUrl = applyHostToken(rawUrl, originTokens.get(origin) || "");
      if (seen.has(stampedUrl)) continue;
      seen.add(stampedUrl);
      let streamType = "mp4";
      if (stampedUrl.includes(".mpd")) streamType = "dash";
      else if (stampedUrl.includes(".m3u8")) streamType = "hls";
      allUrls.push({
        url: stampedUrl,
        server: rawStreams.length > 1 ? `VidAPI - Server ${i + 1}` : "VidAPI",
        quality: "Auto",
        type: streamType,
        headers: playbackHeaders,
        skipProxy: false
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
async function proxyStream({ url, res, proxyUtils: { fetchUpstream, rewriteM3u8 } }) {
  try {
    const upstream = await fetchUpstream(url, 0, VERIFY_HEADERS);
    if (!upstream) return res.end();
    const ct = (upstream.headers?.["content-type"] || "").toLowerCase();
    const isM3u8 = ct.includes("mpegurl") || ct.includes("m3u8") || /\.m3u8?(\?|$)/i.test(url);
    if (isM3u8) {
      const chunks = [];
      for await (const c of upstream) chunks.push(c);
      let body = Buffer.concat(chunks).toString("utf8");
      res.setHeader("Content-Type", "application/vnd.apple.mpegurl");
      res.setHeader("Access-Control-Allow-Origin", "*");
      return res.end(rewriteM3u8(body, url, "&va=1&tt=1"));
    }
    res.setHeader("Content-Type", ct || "application/octet-stream");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=3600");
    upstream.pipe(res);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 502;
      res.end();
    }
  }
}
var VA_EMBED_BASE, DEFAULT_API_BASE, EMBED_ORIGIN, VERIFY_HEADERS, wasmModuleCache;
var init_vidapi = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidapi.js"() {
    init_helpers();
    VA_EMBED_BASE = "https://vaplayer.ru";
    DEFAULT_API_BASE = "https://streamdata.vaplayer.ru/api.php";
    EMBED_ORIGIN = "https://nextgencloudfabric.com";
    VERIFY_HEADERS = {
      "User-Agent": USER_AGENT,
      Referer: `${EMBED_ORIGIN}/`,
      Origin: EMBED_ORIGIN
    };
    wasmModuleCache = /* @__PURE__ */ new Map();
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidbolt.js
var vidbolt_exports = {};
__export(vidbolt_exports, {
  getStream: () => getStream52
});
async function getStream52(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const targetUrl = isTv ? `${BASE_URL29}/api/resolve?type=tv&id=${encodeURIComponent(id)}&season=${encodeURIComponent(s)}&episode=${encodeURIComponent(e)}` : `${BASE_URL29}/api/resolve?type=movie&id=${encodeURIComponent(id)}`;
  try {
    const res = await fetch(targetUrl, {
      headers: HEADERS19,
      signal: AbortSignal.timeout(args?.config?.timeout || 25e3)
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data?.stream) return null;
    const serverName = data.stream.server ? data.stream.server.charAt(0).toUpperCase() + data.stream.server.slice(1) : "Direct";
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    if (Array.isArray(data.stream.sources)) {
      for (const item of data.stream.sources) {
        if (!item?.url || seen.has(item.url)) continue;
        seen.add(item.url);
        let quality = item.quality ? String(item.quality).trim() : "Auto";
        if (/^\d+$/i.test(quality)) quality = `${quality}p`;
        const type = item.kind || (item.url.includes(".m3u8") ? "hls" : item.url.includes(".mpd") ? "dash" : "mp4");
        allUrls.push({
          url: item.url,
          server: `VidBolt - ${serverName}`,
          quality,
          type,
          headers: PLAYBACK_HEADERS19
        });
      }
    }
    if (data.stream.url && !seen.has(data.stream.url)) {
      seen.add(data.stream.url);
      const type = data.stream.kind || (data.stream.url.includes(".m3u8") ? "hls" : data.stream.url.includes(".mpd") ? "dash" : "mp4");
      allUrls.push({
        url: data.stream.url,
        server: `VidBolt - ${serverName}`,
        quality: data.stream.quality || "Auto",
        type,
        headers: PLAYBACK_HEADERS19
      });
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL29, UA8, HEADERS19, PLAYBACK_HEADERS19;
var init_vidbolt = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidbolt.js"() {
    BASE_URL29 = "https://vidbolt.xyz";
    UA8 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS19 = {
      "User-Agent": UA8,
      Referer: `${BASE_URL29}/`,
      Origin: BASE_URL29,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS19 = {
      "User-Agent": UA8,
      Referer: `${BASE_URL29}/`,
      Origin: BASE_URL29
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidcore.js
var vidcore_exports = {};
__export(vidcore_exports, {
  getStream: () => getStream53
});
async function getStream53(args) {
  const { id, s, e } = args || {};
  return await scrapeVidcoreFamily({
    id,
    s,
    e,
    baseUrl: BASE_URL30,
    apiName: "vidcore",
    serverLabel: "VidCore"
  });
}
var BASE_URL30;
var init_vidcore = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidcore.js"() {
    init_helpers();
    BASE_URL30 = "https://vidcore.io";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidfast.js
var vidfast_exports = {};
__export(vidfast_exports, {
  getStream: () => getStream54
});
async function getStream54(args) {
  const { id, s, e } = args || {};
  return await scrapeVidcoreFamily({
    id,
    s,
    e,
    baseUrl: BASE_URL31,
    apiName: "vidfast",
    serverLabel: "VidFast"
  });
}
var BASE_URL31;
var init_vidfast = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidfast.js"() {
    init_helpers();
    BASE_URL31 = "https://vidfast.vc";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidflix.js
var vidflix_exports = {};
__export(vidflix_exports, {
  getStream: () => getStream55
});
async function getStream55(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const path = isTv ? `/api/vidora/v1/tv/${id}/${s}/${e}` : `/api/vidora/v1/movie/${id}`;
  const referer = isTv ? `${BASE_URL32}/tv/${id}/${s}/${e}` : `${BASE_URL32}/movie/${id}`;
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "*/*",
    "Accept-Language": "en-US,en;q=0.9",
    Referer: referer,
    Origin: BASE_URL32,
    "x-player-key": PLAYER_KEY
  };
  const responses = await Promise.allSettled(
    SERVERS3.map(async (server) => {
      const data = await fetchJson(`${BASE_URL32}${path}?source=${server.key}`, {
        headers,
        signal: AbortSignal.timeout(args?.config?.timeout || 25e3)
      });
      return { server, data };
    })
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const res of responses) {
    if (res.status !== "fulfilled" || !res.value?.data?.result) continue;
    const { server, data } = res.value;
    const sources = Array.isArray(data.sources) ? data.sources : [];
    for (const sourceItem of sources) {
      if (Array.isArray(sourceItem.qualities) && sourceItem.qualities.length > 0) {
        for (const q of sourceItem.qualities) {
          if (!q?.url || seen.has(q.url)) continue;
          seen.add(q.url);
          const qLabel = q.height ? `${q.height}p` : "Auto";
          allUrls.push({
            url: q.url,
            server: `VidFlix - ${server.label} (${qLabel})`,
            quality: qLabel,
            type: q.url.includes(".mpd") ? "dash" : q.url.includes(".m3u8") ? "hls" : "mp4",
            headers: PLAYBACK_HEADERS20
          });
        }
      }
      const streamUrl = sourceItem.url;
      if (streamUrl && typeof streamUrl === "string" && streamUrl.startsWith("http") && !seen.has(streamUrl)) {
        seen.add(streamUrl);
        allUrls.push({
          url: streamUrl,
          server: `VidFlix - ${server.label}`,
          quality: "Auto",
          type: streamUrl.includes(".mpd") ? "dash" : streamUrl.includes(".m3u8") ? "hls" : "mp4",
          headers: PLAYBACK_HEADERS20
        });
      }
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL32, PLAYER_KEY, PLAYBACK_HEADERS20, SERVERS3;
var init_vidflix = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidflix.js"() {
    init_helpers();
    BASE_URL32 = "https://player.vidflix.club";
    PLAYER_KEY = "f3b72e73c80c9a996574379798703796a1936efa3516a7105cb0e43048b46b5a";
    PLAYBACK_HEADERS20 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL32}/`,
      Origin: BASE_URL32
    };
    SERVERS3 = [
      { key: "p9fx", label: "Vertex" },
      { key: "b4tz", label: "Beta" },
      { key: "w7dn", label: "Nebula" },
      { key: "vjej", label: "Vega" }
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidlink.js
var vidlink_exports = {};
__export(vidlink_exports, {
  getStream: () => getStream56
});
async function getStream56(args) {
  const { id, s, e } = args || {};
  try {
    const encData = await fetchJson(`https://enc-dec.app/api/enc-vidlink?text=${id}`, { signal: AbortSignal.timeout(6e3) });
    if (encData?.status !== 200 || !encData?.result) return null;
    const basePath = s ? `${BASE_URL33}/api/b/tv/${encData.result}/${s}/${e || 1}` : `${BASE_URL33}/api/b/movie/${encData.result}`;
    const responses = await Promise.allSettled([
      fetchJson(basePath, { headers: HEADERS20, signal: AbortSignal.timeout(1e4) }),
      fetchJson(`${basePath}?multiLang=0`, { headers: HEADERS20, signal: AbortSignal.timeout(1e4) })
    ]);
    const allUrls = [];
    const seenUrls = /* @__PURE__ */ new Set();
    for (const res of responses) {
      if (res.status !== "fulfilled" || !res.value?.stream) continue;
      const stream = res.value.stream;
      if (stream.playlist && !seenUrls.has(stream.playlist)) {
        seenUrls.add(stream.playlist);
        const isDash = stream.type === "dash" || stream.deliveryType === "dash" || stream.playlist.includes(".mpd");
        allUrls.push({
          url: stream.playlist,
          quality: stream.playbackMetadata?.resolutions?.[0] ? `${stream.playbackMetadata.resolutions[0]}p` : "Auto",
          server: `Vidlink ${isDash ? "DASH" : "HLS"}`,
          type: isDash ? "dash" : "hls",
          headers: stream.playlistHeaders || {}
        });
      }
      if (stream.qualities && typeof stream.qualities === "object") {
        const qualityOrder = ["1080", "720", "480", "360", ...Object.keys(stream.qualities)];
        const seenQualities = /* @__PURE__ */ new Set();
        for (const q of qualityOrder) {
          if (seenQualities.has(q)) continue;
          seenQualities.add(q);
          const qData = stream.qualities[q];
          if (!qData?.url || seenUrls.has(qData.url)) continue;
          seenUrls.add(qData.url);
          allUrls.push({
            url: qData.url,
            quality: `${q}p`,
            server: `Vidlink ${q}p`,
            type: qData.type || "mp4",
            headers: qData.headers || {}
          });
        }
      }
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL33, HEADERS20;
var init_vidlink = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidlink.js"() {
    init_helpers();
    BASE_URL33 = "https://vidlink.pro";
    HEADERS20 = { "User-Agent": USER_AGENT, Origin: BASE_URL33, Referer: `${BASE_URL33}/` };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidlux.js
var vidlux_exports = {};
__export(vidlux_exports, {
  getStream: () => getStream57
});
import crypto6 from "node:crypto";
function decryptPayload3(ciphertextB64) {
  try {
    const key = crypto6.createHash("sha256").update(ENCRYPTION_KEY).digest();
    const raw2 = Buffer.from(ciphertextB64, "base64");
    const iv = raw2.subarray(0, 12);
    const data = raw2.subarray(12);
    const authTag = data.subarray(data.length - 16);
    const encrypted = data.subarray(0, data.length - 16);
    const decipher = crypto6.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8"));
  } catch {
    return null;
  }
}
async function getStream57(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const embedUrl = isTv ? `${BASE_URL34}/embed/tv/${id}/${s}/${e}` : `${BASE_URL34}/embed/movie/${id}`;
  let token = null;
  try {
    const html = await fetchText(embedUrl, {
      headers: {
        "User-Agent": USER_AGENT,
        Referer: `${BASE_URL34}/`
      },
      signal: AbortSignal.timeout(8e3)
    });
    const match2 = html.match(/(\d{13}\.[a-f0-9]{8}\.[a-f0-9]{64})/i) || html.match(/requestToken["\\'\s:]+([a-zA-Z0-9._-]+)/i);
    if (match2) token = match2[1];
  } catch {
  }
  if (!token) return null;
  const queryParams = new URLSearchParams({
    id: String(id),
    type,
    _t: token
  });
  if (isTv) {
    queryParams.set("season", String(s));
    queryParams.set("episode", String(e));
  }
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const server of SERVERS4) {
    try {
      const extractUrl = `${BASE_URL34}/api/extract/${server.id}?${queryParams.toString()}`;
      const res = await fetch(extractUrl, {
        headers: {
          Accept: "*/*",
          "Accept-Language": "en-US,en;q=0.9",
          "User-Agent": USER_AGENT,
          Referer: embedUrl,
          Origin: BASE_URL34
        },
        signal: AbortSignal.timeout(1e4)
      });
      if (!res.ok) continue;
      const json = await res.json().catch(() => null);
      if (!json) continue;
      let data = json;
      if (json.encrypted && json.data) {
        data = decryptPayload3(json.data);
      }
      if (!data) continue;
      const streams = Array.isArray(data.streams) ? data.streams : Array.isArray(data.sources) ? data.sources : [];
      for (const item of streams) {
        let streamUrl = item?.file || item?.url;
        if (!streamUrl || typeof streamUrl !== "string") continue;
        if (streamUrl.startsWith("/")) {
          streamUrl = `${BASE_URL34}${streamUrl}`;
        }
        if (!streamUrl.startsWith("http") || seen.has(streamUrl)) continue;
        seen.add(streamUrl);
        let quality = item.quality || "Auto";
        if (/^\d+$/.test(String(quality).trim())) {
          quality = `${quality}p`;
        }
        const streamType = item.type || (streamUrl.includes(".mpd") ? "dash" : streamUrl.includes(".m3u8") ? "hls" : "mp4");
        allUrls.push({
          url: streamUrl,
          server: `VidLux - ${server.name}`,
          quality,
          type: streamType,
          headers: PLAYBACK_HEADERS21
        });
      }
      if (allUrls.length > 0) break;
    } catch {
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL34, ENCRYPTION_KEY, PLAYBACK_HEADERS21, SERVERS4;
var init_vidlux = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidlux.js"() {
    init_helpers();
    BASE_URL34 = "https://vidlux.xyz";
    ENCRYPTION_KEY = "vidlux-stream-encryption-2026-secure-key";
    PLAYBACK_HEADERS21 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL34}/`,
      Origin: BASE_URL34
    };
    SERVERS4 = [
      { id: "robot", name: "Robot" },
      { id: "titan", name: "Titan" },
      { id: "spider", name: "Spider" },
      { id: "dragon", name: "Dragon" },
      { id: "quasar", name: "Quasar" },
      { id: "vidfast", name: "Flux" },
      { id: "rocket", name: "Aether" },
      { id: "star", name: "Star" },
      { id: "bolt", name: "Bolt" },
      { id: "quilox", name: "Quilox" },
      { id: "vidrock", name: "Nova" },
      { id: "dubai", name: "Dubai" },
      { id: "magic", name: "Magic" },
      { id: "vixsrc", name: "Aura" },
      { id: "astra", name: "Astra" }
    ];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidly.js
var vidly_exports = {};
__export(vidly_exports, {
  getStream: () => getStream58
});
function decryptSealed(sealed) {
  if (!sealed || typeof sealed !== "string" || !sealed.startsWith("v1.")) return null;
  try {
    const b64 = sealed.slice(3).replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const salt = bytes.subarray(0, 12);
    const ciphertext = bytes.slice(12);
    const keys = [];
    for (let s = 0; s < 4; s++) {
      let n = (2166136261 ^ 2654435769 * s) >>> 0;
      for (let i = 0; i < SECRET_KEY.length; i++) {
        n = Math.imul(n ^ SECRET_KEY.charCodeAt(i), 16777619) >>> 0;
      }
      for (let i = 0; i < salt.length; i++) {
        n = Math.imul(n ^ salt[i], 16777619) >>> 0;
      }
      keys.push(n);
    }
    let [sKey, nKey, lKey, aKey] = keys;
    let r = 0;
    for (let i = 0; i < ciphertext.length; i++) {
      if ((3 & i) === 0) {
        lKey >>>= 0;
        aKey >>>= 0;
        let e = (sKey >>>= 0) + (nKey >>>= 0) | 0;
        sKey = nKey ^ nKey >>> 9;
        nKey = lKey + (lKey << 3) | 0;
        aKey = aKey + 1 | 0;
        e = e + aKey | 0;
        lKey = (lKey << 21 | lKey >>> 11) + e | 0;
        r = e >>> 0;
      }
      ciphertext[i] ^= r >>> (3 & i) * 8 & 255;
    }
    const decodedText = new TextDecoder().decode(ciphertext);
    return JSON.parse(decodedText);
  } catch {
    return null;
  }
}
function extractSealedPayload(html) {
  if (!html) return null;
  const match2 = html.match(/v1\.[a-zA-Z0-9_-]{100,}/);
  return match2 ? match2[0] : null;
}
function extractMediaFromThumbs(html) {
  if (!html) return null;
  const match2 = html.match(/https?:\/\/[^"'\\<>\s]+\/media\/([a-zA-Z0-9_-]+)\/thumbs/i);
  if (match2 && match2[1]) {
    const origin = match2[0].split("/media/")[0];
    return `${origin}/media/${match2[1]}/index.m3u8`;
  }
  return null;
}
function isInvalidStreamUrl(url) {
  return !url || /tiles|thumbs?|sprite/i.test(url);
}
async function resolveHlsVariants2(masterUrl, headers) {
  try {
    const text = await fetchText(masterUrl, {
      headers,
      signal: AbortSignal.timeout(6e3)
    });
    if (!text || !text.includes("#EXTM3U") || !text.includes("#EXT-X-STREAM-INF")) {
      return null;
    }
    const baseUrl = masterUrl.substring(0, masterUrl.lastIndexOf("/") + 1);
    const lines = text.split("\n").map((l) => l.trim());
    const variants = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith("#EXT-X-STREAM-INF:")) {
        let quality = "Auto";
        const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
        if (resMatch) {
          quality = `${resMatch[1]}p`;
        } else {
          const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
          if (bwMatch) {
            const bw = parseInt(bwMatch[1], 10);
            quality = bw > 3e6 ? "1080p" : bw > 18e5 ? "960p" : bw > 12e5 ? "720p" : bw > 8e5 ? "640p" : "480p";
          }
        }
        const nextLine = lines[i + 1];
        if (nextLine && !nextLine.startsWith("#")) {
          if (isInvalidStreamUrl(nextLine)) continue;
          const fullUrl = nextLine.startsWith("http") ? nextLine : `${baseUrl}${nextLine}`;
          variants.push({ url: fullUrl, quality });
        }
      }
    }
    return variants.length ? variants : null;
  } catch {
    return null;
  }
}
function parseQualityNumber2(q) {
  const m = String(q).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
async function getStream58(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const targetUrl = isTv ? `${BASE_URL35}/tv/${id}/${s}/${e}?preview=1` : `${BASE_URL35}/movie/${id}?preview=1`;
  try {
    const html = await fetchText(targetUrl, {
      headers: HEADERS21,
      signal: AbortSignal.timeout(1e4)
    });
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    const sealed = extractSealedPayload(html);
    if (sealed) {
      const data = decryptSealed(sealed);
      if (data && Array.isArray(data.streams)) {
        const serverLabel = data.provider?.label || "Vidly";
        for (const stream of data.streams) {
          const streamUrl = stream?.url;
          if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http") || isInvalidStreamUrl(streamUrl)) {
            continue;
          }
          if (streamUrl.includes(".m3u8")) {
            const variants = await resolveHlsVariants2(streamUrl, PLAYBACK_HEADERS22);
            if (variants && variants.length) {
              for (const v of variants) {
                if (seen.has(v.url) || isInvalidStreamUrl(v.url)) continue;
                seen.add(v.url);
                allUrls.push({
                  url: v.url,
                  server: `Vidly - ${serverLabel} (${v.quality})`,
                  quality: v.quality,
                  type: "hls",
                  headers: PLAYBACK_HEADERS22
                });
              }
              continue;
            }
          }
          if (seen.has(streamUrl) || isInvalidStreamUrl(streamUrl)) continue;
          seen.add(streamUrl);
          let quality = stream.quality ? String(stream.quality).trim() : "Auto";
          if (/^\d+$/i.test(quality)) quality = `${quality}p`;
          const type = stream.type || (streamUrl.includes(".m3u8") ? "hls" : streamUrl.includes(".mpd") ? "dash" : "mp4");
          const labelSuffix = stream.language ? ` (${stream.language})` : "";
          allUrls.push({
            url: streamUrl,
            server: `Vidly - ${serverLabel}${labelSuffix}`,
            quality,
            type,
            headers: PLAYBACK_HEADERS22
          });
        }
      }
    }
    if (!allUrls.length) {
      const fallbackMaster = extractMediaFromThumbs(html);
      if (fallbackMaster) {
        const variants = await resolveHlsVariants2(fallbackMaster, PLAYBACK_HEADERS22);
        if (variants && variants.length) {
          for (const v of variants) {
            if (seen.has(v.url) || isInvalidStreamUrl(v.url)) continue;
            seen.add(v.url);
            allUrls.push({
              url: v.url,
              server: `Vidly - Direct (${v.quality})`,
              quality: v.quality,
              type: "hls",
              headers: PLAYBACK_HEADERS22
            });
          }
        } else if (!seen.has(fallbackMaster) && !isInvalidStreamUrl(fallbackMaster)) {
          seen.add(fallbackMaster);
          allUrls.push({
            url: fallbackMaster,
            server: "Vidly - Direct",
            quality: "Auto",
            type: "hls",
            headers: PLAYBACK_HEADERS22
          });
        }
      }
    }
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => parseQualityNumber2(b.quality) - parseQualityNumber2(a.quality));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL35, SECRET_KEY, HEADERS21, PLAYBACK_HEADERS22;
var init_vidly = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidly.js"() {
    init_helpers();
    BASE_URL35 = "https://vidly.pro";
    SECRET_KEY = "vY7#qL2!mZ9@wK4$";
    HEADERS21 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL35}/`,
      Origin: BASE_URL35,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS22 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL35}/`,
      Origin: BASE_URL35
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidora.js
var vidora_exports = {};
__export(vidora_exports, {
  getStream: () => getStream59
});
function parseNdjson(text) {
  if (!text) return [];
  const normalized = text.replace(/\}\s*\{/g, "}\n{");
  const lines = normalized.split("\n");
  const items = [];
  for (const raw2 of lines) {
    const line = raw2.trim();
    if (!line) continue;
    try {
      items.push(JSON.parse(line));
    } catch {
    }
  }
  return items;
}
async function getStream59(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const query = isTv ? `type=tv&id=${id}&season=${s}&episode=${e}` : `type=movie&id=${id}`;
  const urls = [
    `${BASE_URL36}/api/sources?${query}`,
    `${BASE_URL36}/api/sources?${query}&gen=2`
  ];
  const responses = await Promise.all(
    urls.map(
      (url) => fetch(url, { headers: HEADERS22 }).then((r) => r.ok ? r.text() : "").catch(() => "")
    )
  );
  const allUrls = [];
  const seen = /* @__PURE__ */ new Set();
  for (const text of responses) {
    const events = parseNdjson(text);
    for (const item of events) {
      const list = [];
      if (item?.event === "source" && item?.source) {
        list.push(item.source);
      } else if (item?.event === "done" && Array.isArray(item?.sources)) {
        list.push(...item.sources);
      } else if (item?.url) {
        list.push(item);
      }
      for (const src of list) {
        if (!src?.url) continue;
        const fullUrl = src.url.startsWith("http") ? src.url : `${BASE_URL36}${src.url.startsWith("/") ? "" : "/"}${src.url}`;
        if (!seen.has(fullUrl)) {
          seen.add(fullUrl);
          allUrls.push({
            url: fullUrl,
            server: `Vidora - ${src.label || src.server || src.providerGroup || "Default"}`,
            quality: src.quality || "Auto",
            type: src.type || (fullUrl.includes(".m3u8") ? "hls" : "mp4"),
            headers: {
              Referer: `${BASE_URL36}/`,
              Origin: BASE_URL36,
              "User-Agent": UA9
            }
          });
        }
      }
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL36, UA9, HEADERS22;
var init_vidora = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidora.js"() {
    BASE_URL36 = "https://vidoraplayer.duckdns.org";
    UA9 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS22 = {
      "User-Agent": UA9,
      Referer: `${BASE_URL36}/`,
      Origin: BASE_URL36,
      Accept: "application/x-ndjson, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidspark.js
var vidspark_exports = {};
__export(vidspark_exports, {
  getStream: () => getStream60
});
async function resolveHlsVariants3(masterUrl, headers) {
  try {
    const text = await fetchText(masterUrl, {
      headers,
      signal: AbortSignal.timeout(5e3)
    });
    if (!text || !text.includes("#EXTM3U") || !text.includes("#EXT-X-STREAM-INF")) {
      return null;
    }
    const baseUrl = masterUrl.substring(0, masterUrl.lastIndexOf("/") + 1);
    const lines = text.split("\n").map((l) => l.trim());
    const variants = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith("#EXT-X-STREAM-INF:")) {
        let quality = "Auto";
        const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
        if (resMatch) quality = `${resMatch[1]}p`;
        const nextLine = lines[i + 1];
        if (nextLine && !nextLine.startsWith("#")) {
          const fullUrl = nextLine.startsWith("http") ? nextLine : `${baseUrl}${nextLine}`;
          variants.push({ url: fullUrl, quality });
        }
      }
    }
    return variants.length ? variants : null;
  } catch {
    return null;
  }
}
function parseQualityNumber3(q) {
  const m = String(q).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
async function getStream60(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const targetUrl = isTv ? `${BASE_URL37}/api/vidora/v1/tv/${id}/${s}/${e}` : `${BASE_URL37}/api/vidora/v1/movie/${id}`;
  const referer = isTv ? `${BASE_URL37}/tv/${id}/${s}/${e}` : `${BASE_URL37}/movie/${id}`;
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    Referer: referer,
    Origin: BASE_URL37,
    "x-player-key": PLAYER_KEY2
  };
  try {
    const data = await fetchJson(targetUrl, {
      headers,
      signal: AbortSignal.timeout(args?.config?.timeout || 25e3)
    });
    if (!data?.result || !Array.isArray(data.sources) || !data.sources.length) {
      return null;
    }
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const sourceItem of data.sources) {
      const streamUrl = sourceItem?.url;
      if (!streamUrl || typeof streamUrl !== "string" || !streamUrl.startsWith("http")) {
        continue;
      }
      const serverLabel = sourceItem.source ? sourceItem.source.charAt(0).toUpperCase() + sourceItem.source.slice(1) : "Direct";
      if (streamUrl.includes(".m3u8")) {
        const variants = await resolveHlsVariants3(streamUrl, PLAYBACK_HEADERS23);
        if (variants && variants.length) {
          for (const v of variants) {
            if (seen.has(v.url)) continue;
            seen.add(v.url);
            allUrls.push({
              url: v.url,
              server: `VidSpark - ${serverLabel} (${v.quality})`,
              quality: v.quality,
              type: "hls",
              headers: PLAYBACK_HEADERS23
            });
          }
        }
      }
      if (!seen.has(streamUrl)) {
        seen.add(streamUrl);
        allUrls.push({
          url: streamUrl,
          server: `VidSpark - ${serverLabel}`,
          quality: "Auto",
          type: streamUrl.includes(".m3u8") ? "hls" : streamUrl.includes(".mpd") ? "dash" : "mp4",
          headers: PLAYBACK_HEADERS23
        });
      }
    }
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => parseQualityNumber3(b.quality) - parseQualityNumber3(a.quality));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL37, PLAYER_KEY2, PLAYBACK_HEADERS23;
var init_vidspark = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidspark.js"() {
    init_helpers();
    BASE_URL37 = "https://vidspark.to";
    PLAYER_KEY2 = "3a67e8866ae1d2bb9e81fe7f73315a56eb3bdf5e3e755c7554c8be6910aa6b13";
    PLAYBACK_HEADERS23 = {
      "User-Agent": USER_AGENT,
      Referer: `${BASE_URL37}/`,
      Origin: BASE_URL37
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidup.js
var vidup_exports = {};
__export(vidup_exports, {
  getStream: () => getStream61
});
async function getStream61(args) {
  const { id, s, e } = args || {};
  return await scrapeVidcoreFamily({
    id,
    s,
    e,
    baseUrl: BASE_URL38,
    apiName: "vidup",
    serverLabel: "VidUp"
  });
}
var BASE_URL38;
var init_vidup = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidup.js"() {
    init_helpers();
    BASE_URL38 = "https://vidup.to";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidvault.js
var vidvault_exports = {};
__export(vidvault_exports, {
  getStream: () => getStream62
});
function getDlEndpoint(type, id, s, e, quality) {
  return s != null && e != null ? `${BASE_URL39}/download-link/${type}/${encodeURIComponent(id)}/${encodeURIComponent(s)}/${encodeURIComponent(e)}/${encodeURIComponent(quality)}` : `${BASE_URL39}/download-link/${type}/${encodeURIComponent(id)}/${encodeURIComponent(quality)}`;
}
function getStartConversionEndpoint(type, id, s, e, quality) {
  return s != null && e != null ? `${BASE_URL39}/start-conversion/${type}/${encodeURIComponent(id)}/${encodeURIComponent(s)}/${encodeURIComponent(e)}/${encodeURIComponent(quality)}` : `${BASE_URL39}/start-conversion/${type}/${encodeURIComponent(id)}/${encodeURIComponent(quality)}`;
}
async function fetchDownloadUrl(type, id, s, e, quality) {
  try {
    const res = await fetch(getDlEndpoint(type, id, s, e, quality), {
      headers: { ...HEADERS23, Accept: "application/json" },
      signal: AbortSignal.timeout(4e3)
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (data?.url) {
      let clean = String(data.url).split("?")[0].split("#")[0];
      if (!clean.endsWith(".mkv") && !clean.endsWith(".mp4")) clean += ".mkv";
      return clean;
    }
  } catch {
  }
  return null;
}
async function pollJob(jobId, maxWaitMs = 12e3) {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await fetch(`${BASE_URL39}/job/${jobId}?t=${Date.now()}`, {
        headers: HEADERS23,
        signal: AbortSignal.timeout(3e3)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.status === "done") return true;
        if (data.status === "error") return false;
      }
    } catch {
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}
async function getStream62(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const targetUrl = isTv ? `${BASE_URL39}/tv/${id}/${s}/${e}` : `${BASE_URL39}/movie/${id}`;
  try {
    const res = await fetch(targetUrl, {
      headers: HEADERS23,
      signal: AbortSignal.timeout(args?.config?.timeout || 25e3)
    });
    if (!res.ok) return null;
    const html = await res.text();
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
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
      const quality = qMatch ? qMatch[1].trim() : "Auto";
      const size = sizeMatch ? sizeMatch[1].trim() : "";
      allUrls.push({
        url: streamUrl,
        server: `VidVault - ${quality.toUpperCase()}${size ? ` (${size})` : ""}`,
        quality,
        type: "mkv",
        headers: PLAYBACK_HEADERS24
      });
    }
    if (allUrls.length > 0) {
      allUrls.sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
      return {
        url: allUrls[0].url,
        headers: allUrls[0].headers,
        allUrls
      };
    }
    const qualityMatches = [...html.matchAll(/id=["']item-([0-9a-zA-Z]+)["']/gi)].map((m) => m[1]);
    const qualitiesToProcess = qualityMatches.length > 0 ? qualityMatches : ["1080p", "720p", "360p"];
    await Promise.all(
      qualitiesToProcess.map(async (quality) => {
        let streamUrl = await fetchDownloadUrl(type, id, s, e, quality);
        if (!streamUrl) {
          try {
            const startRes = await fetch(getStartConversionEndpoint(type, id, s, e, quality), {
              method: "POST",
              headers: HEADERS23,
              signal: AbortSignal.timeout(6e3)
            });
            if (startRes.ok) {
              const startData = await startRes.json().catch(() => null);
              if (startData?.jobId === "existing") {
                streamUrl = await fetchDownloadUrl(type, id, s, e, quality);
              } else if (startData?.jobId) {
                const isReady = await pollJob(startData.jobId);
                if (isReady) {
                  streamUrl = await fetchDownloadUrl(type, id, s, e, quality);
                }
              }
            }
          } catch {
          }
        }
        if (streamUrl && !seen.has(streamUrl)) {
          seen.add(streamUrl);
          allUrls.push({
            url: streamUrl,
            server: `VidVault - ${quality.toUpperCase()}`,
            quality,
            type: "mkv",
            headers: PLAYBACK_HEADERS24
          });
        }
      })
    );
    if (!allUrls.length) return null;
    allUrls.sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL39, HEADERS23, PLAYBACK_HEADERS24;
var init_vidvault = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidvault.js"() {
    BASE_URL39 = "https://vidvault.to";
    HEADERS23 = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": `${BASE_URL39}/`
    };
    PLAYBACK_HEADERS24 = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Referer": `${BASE_URL39}/`
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidy.js
var vidy_exports = {};
__export(vidy_exports, {
  getStream: () => getStream63
});
function imul(a, b) {
  return Math.imul(a | 0, b | 0) >>> 0;
}
function pFn(e) {
  e = e >>> 0;
  e = (e ^ e >>> 16) >>> 0;
  e = imul(e, 2246822507);
  e = (e ^ e >>> 13) >>> 0;
  e = imul(e, 3266489909);
  e = (e ^ e >>> 16) >>> 0;
  return e;
}
function gFn(e, t) {
  e = e >>> 0;
  t = t & 31;
  if (t === 0) return e;
  return (e << t | e >>> 32 - t) >>> 0;
}
function decryptVidy(ciphertext, seedStr, mediaId) {
  let padded = ciphertext.replace(/-/g, "+").replace(/_/g, "/");
  while (padded.length % 4) padded += "=";
  const raw2 = new Uint8Array(Buffer.from(padded, "base64"));
  const length = raw2.length;
  let tFnv = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    tFnv = imul((tFnv ^ seedStr.charCodeAt(i)) >>> 0, 16777619);
  }
  const fnvRes = pFn(tFnv);
  const innerArg = (mediaId >>> 0 ^ 2654435769) >>> 0;
  const inner = pFn(innerArg);
  let n = pFn((fnvRes ^ inner) >>> 0);
  const S = {};
  for (let e = 0; e < 8; e++) {
    const t = n % 61;
    n = gFn(n + 2654435769 >>> 0, 7 + (7 & e));
    S[t] = (n ^ pFn(n)) >>> 0;
    n = pFn(n + t >>> 0);
  }
  let acc = pFn((2779096485 ^ n) >>> 0);
  const keystream = new Uint8Array(length);
  let sCnt = 0;
  let idx = 0;
  while (idx < length) {
    const sVal = acc;
    const o = sVal % 61;
    const hasO = Object.prototype.hasOwnProperty.call(S, o);
    const iVal = hasO ? -1 : 0;
    const d = hasO ? S[o] : 0;
    const nTerm = (d ^ imul(2654435769, sCnt + 1)) >>> 0;
    sCnt += 1;
    const aTerm = sVal;
    let lVal = (aTerm ^ nTerm | aTerm & nTerm & iVal) >>> 0;
    const term1 = gFn(lVal + sVal >>> 0, 31 & o);
    const term2 = gFn(sVal, (31 & imul(o, 7)) >>> 0);
    lVal = (term1 ^ term2) >>> 0;
    const newS = pFn(lVal + 2654435769 >>> 0);
    S[o] = newS;
    acc = newS;
    const tVal = newS;
    keystream[idx++] = tVal & 255;
    if (idx < length) keystream[idx++] = tVal >>> 8 & 255;
    if (idx < length) keystream[idx++] = tVal >>> 16 & 255;
    if (idx < length) keystream[idx++] = tVal >>> 24 & 255;
  }
  for (let i = 0; i < length; i++) {
    raw2[i] ^= keystream[i];
  }
  for (let i = 0; i < MAGIC2.length; i++) {
    if (raw2[i] !== MAGIC2[i]) {
      throw new Error("Vidy decrypt failed: magic header mismatch");
    }
  }
  return new TextDecoder().decode(raw2.slice(MAGIC2.length));
}
async function getStream63(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const mediaId = Number(id);
  const headers = {
    "User-Agent": getUA(),
    Referer: "https://www.vidy.st/",
    Origin: "https://www.vidy.st"
  };
  try {
    const seedUrl = new URL(`${API_URL}/seed`);
    seedUrl.searchParams.set("mediaId", String(id));
    const seedRes = await fetch(seedUrl.toString(), {
      headers,
      signal: AbortSignal.timeout(6e3)
    });
    if (!seedRes.ok) return null;
    const seedData = await seedRes.json();
    const seed = seedData?.seed;
    if (!seed) return null;
    const allUrls = [];
    for (const server of SERVERS5) {
      try {
        const srcUrl = new URL(`${API_URL}/${server}/sources`);
        srcUrl.searchParams.set("mediaType", isTv ? "tv" : "movie");
        srcUrl.searchParams.set("tmdbId", String(id));
        srcUrl.searchParams.set("enc", "2");
        srcUrl.searchParams.set("seed", seed);
        if (isTv) {
          srcUrl.searchParams.set("seasonId", String(s));
          srcUrl.searchParams.set("episodeId", String(e));
        }
        const res = await fetch(srcUrl.toString(), {
          headers,
          signal: AbortSignal.timeout(6e3)
        });
        if (!res.ok) continue;
        const text = await res.text();
        let data;
        try {
          data = JSON.parse(decryptVidy(text, seed, mediaId));
        } catch {
          continue;
        }
        const sources = data?.sources || [];
        const playlist = data?.playlist || "";
        if (!sources.length && !playlist) continue;
        let streamUrl = playlist;
        let quality = "1080p";
        for (const src of sources) {
          if (src?.quality === "1080p" && src?.url) {
            streamUrl = src.url;
            quality = "1080p";
            break;
          }
        }
        if (!streamUrl && sources.length) {
          streamUrl = sources[0]?.url || "";
          quality = sources[0]?.quality || "";
        }
        if (!streamUrl) continue;
        allUrls.push({
          url: streamUrl,
          headers,
          server: `Vidy - ${server.toUpperCase()}`,
          quality,
          type: streamUrl.includes(".m3u8") ? "hls" : "mp4"
        });
        break;
      } catch {
        continue;
      }
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var API_URL, SERVERS5, MAGIC2;
var init_vidy = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidy.js"() {
    init_helpers();
    API_URL = "https://api.wecollege.net";
    SERVERS5 = ["miami", "atlanta", "seattle", "denver", "dallas", "tampa"];
    MAGIC2 = [109, 118, 109, 49];
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vidzee.js
var vidzee_exports = {};
__export(vidzee_exports, {
  getSources: () => getSources5,
  getStream: () => getStream64
});
async function getWasmInstance() {
  if (wasmInstanceCache) return wasmInstanceCache;
  try {
    let pin = function(ptr) {
      if (ptr) {
        const count = refMap.get(ptr);
        if (count) refMap.set(ptr, count + 1);
        else refMap.set(exports.__pin(ptr), 1);
      }
      return ptr;
    }, unpin = function(ptr) {
      if (ptr) {
        const count = refMap.get(ptr);
        if (count === 1) {
          refMap.delete(ptr);
          exports.__unpin(ptr);
        } else if (count > 1) {
          refMap.set(ptr, count - 1);
        }
      }
    };
    const wasmBuffer = Buffer.from(WASM_B64, "base64");
    const wasmModule = await WebAssembly.compile(wasmBuffer);
    let memory;
    let exports;
    const env = {
      abort() {
        throw new Error("WASM abort");
      }
    };
    const res = await WebAssembly.instantiate(wasmModule, { env });
    exports = res.exports;
    memory = exports.memory;
    const refMap = /* @__PURE__ */ new Map();
    wasmInstanceCache = {
      decrypt(encryptedBytes, keyStr) {
        let dataPtr = 0;
        let keyPtr = 0;
        try {
          const len = encryptedBytes.length;
          const pinPtr = exports.__pin(exports.__new(len, 1)) >>> 0;
          dataPtr = exports.__new(12, 6) >>> 0;
          const view = new DataView(memory.buffer);
          view.setUint32(dataPtr, pinPtr, true);
          view.setUint32(dataPtr + 4, pinPtr, true);
          view.setUint32(dataPtr + 8, len, true);
          new Uint8Array(memory.buffer, pinPtr, len).set(encryptedBytes);
          exports.__unpin(pinPtr);
          pin(dataPtr);
          const kLen = keyStr.length;
          keyPtr = exports.__new(kLen << 1, 2) >>> 0;
          const u16View = new Uint16Array(memory.buffer);
          for (let i = 0; i < kLen; i++) {
            u16View[(keyPtr >>> 1) + i] = keyStr.charCodeAt(i);
          }
          const resPtr = exports.decrypt(dataPtr, keyPtr) >>> 0;
          if (!resPtr) return new Uint8Array(0);
          const resView = new DataView(memory.buffer);
          const outPtr = resView.getUint32(resPtr + 4, true);
          const outLen = resView.getUint32(resPtr + 8, true);
          return new Uint8Array(memory.buffer, outPtr, outLen).slice();
        } finally {
          unpin(dataPtr);
        }
      }
    };
    return wasmInstanceCache;
  } catch {
    return null;
  }
}
async function requestEndpoint(url, headers) {
  try {
    return await fetchJson(url, {
      headers,
      signal: AbortSignal.timeout(6e3)
    });
  } catch {
    return null;
  }
}
async function resolveServiceStream(service, isMovie, id, s, e, headers) {
  const directEndpoint = isMovie ? `${BASE_URL40}/streams/movie/${id}?s=${service}` : `${BASE_URL40}/streams/tv/${id}/${s || 1}/${e || 1}?s=${service}`;
  let res = await requestEndpoint(directEndpoint, headers);
  if (!res || !res.url) {
    const encEndpoint = `${directEndpoint}&e=1`;
    const encRes = await requestEndpoint(encEndpoint, headers);
    if (encRes && encRes.c) {
      const instance = await getWasmInstance();
      if (instance) {
        const encryptedBytes = new Uint8Array(Buffer.from(encRes.c, "base64"));
        const decryptedBytes = instance.decrypt(encryptedBytes, "player.vidzee.wtf");
        if (decryptedBytes.length > 0) {
          const str = new TextDecoder().decode(decryptedBytes);
          try {
            res = JSON.parse(str);
          } catch {
          }
        }
      }
    }
  }
  if (res && res.url) {
    const format = res.url.includes(".m3u8") ? "hls" : "mp4";
    return {
      url: res.url,
      server: `VidZee (${service})`,
      quality: res.language || "Auto",
      type: format,
      headers: {
        "User-Agent": USER_AGENT,
        Referer: `${PLAYER_URL}/`,
        Origin: PLAYER_URL,
        ...res.headers || {}
      }
    };
  }
  return null;
}
async function getStream64(args) {
  const { id, s, e, server, clientIP } = args || {};
  const isTv = s != null && e != null;
  const isMovie = !isTv;
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "application/json, text/plain, */*",
    Referer: `${PLAYER_URL}/`,
    Origin: PLAYER_URL,
    ...clientIP && { "X-Forwarded-For": clientIP }
  };
  let targets = SERVICES;
  if (server && server !== "all") {
    const clean = server.toLowerCase().replace("vidzee (", "").replace(")", "").replace("vidzee", "").trim();
    targets = SERVICES.filter((srv) => srv.toLowerCase().includes(clean));
    if (!targets.length) targets = SERVICES;
  }
  const settled = await Promise.allSettled(
    targets.map((service) => resolveServiceStream(service, isMovie, id, s, e, headers))
  );
  const allUrls = [];
  for (const r of settled) {
    if (r.status === "fulfilled" && r.value) {
      allUrls.push(r.value);
    }
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
async function getSources5() {
  return SERVICES.map((s) => `VidZee (${s})`);
}
var BASE_URL40, PLAYER_URL, SERVICES, WASM_B64, wasmInstanceCache;
var init_vidzee = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vidzee.js"() {
    init_helpers();
    BASE_URL40 = "https://core.vidzee.wtf";
    PLAYER_URL = "https://player.vidzee.wtf";
    SERVICES = ["dcloud", "ipcloud", "tik", "v6:Hindi", "3AHindi"];
    WASM_B64 = "AGFzbQEAAAABPgtgAX8Bf2ACf38Bf2ABfwBgAn9/AGADf39/AGAAAGAEf39/fwBgBH9/f38Bf2ADf39/AX9gA39/fgBgAAF/Ag0BA2VudgVhYm9ydAAGAygnAgEAAAQBAAEDBAADBQAAAgMHAAEAAAQIAwEJAgIBBQAAAgEABQoBBQMBAAEGJgd/AUEAC38BQQALfwFBAAt/AUEAC38BQQALfwFBAAt/AEGA2wALB0gHB2RlY3J5cHQAJwVfX25ldwAGBV9fcGluACQHX191bnBpbgAiCV9fY29sbGVjdAAlC19fcnR0aV9iYXNlAwYGbWVtb3J5AgAIAR8MAqkBCogkJyUAIABFBEAPCyAAQRRrIgAQByMCRgRAIAAQECAAIwUjAkUQCgsLCgAgACABai0AAAsKACAAKAIEQXxxCw0AIABBFGsoAhBBAXYLDAAgACABaiACOgAAC1MBAX8gAEHs////A0sEQEHwDEGwDUH9AEEeEAAACyMARQRAEA0LIwAgAEEQahAaIgIgATYCDCACIAA2AhAgAiMBIwIQCiACEAsjA2okAyACQRRqCwoAIAAoAgRBA3ELKQAgACAAIAFBCHZqLQAAQQV0aiABQf8BcUEDdmotAAAgAUEHcXZBAXELwwEBBH8gASgCAEF8cSIDQYACSQR/IANBBHYFQR9B/P///wMgAyADQfz///8DTxsiA2drIgRBB2shAiADIARBBGt2QRBzCyEEIAEoAgghBSABKAIEIgMEQCADIAU2AggLIAUEQCAFIAM2AgQLIAEgACACQQR0IARqQQJ0aiIBKAJgRgRAIAEgBTYCYCAFRQRAIAAgAkECdGoiASgCBEF+IAR3cSEDIAEgAzYCBCADRQRAIAAgACgCAEF+IAJ3cTYCAAsLCwspAQF/IAEoAgghAyAAIAEgAnI2AgQgACADNgIIIAMgABARIAEgADYCCAsNACAAKAIAQXxxQQRqC7wCAQV/IAEoAgAhAyABQQRqIAEoAgBBfHFqIgQoAgAiAkEBcQRAIAAgBBAJIAEgA0EEaiACQXxxaiIDNgIAIAFBBGogASgCAEF8cWoiBCgCACECCyADQQJxBEAgAUEEaygCACIBKAIAIQYgACABEAkgASAGQQRqIANBfHFqIgM2AgALIAQgAkECcjYCACAEQQRrIAE2AgAgACADQXxxIgJBgAJJBH8gAkEEdgVBH0H8////AyACIAJB/P///wNPGyICZ2siA0EHayEFIAIgA0EEa3ZBEHMLIgIgBUEEdGpBAnRqKAJgIQMgAUEANgIEIAEgAzYCCCADBEAgAyABNgIECyAAIAVBBHQgAmpBAnRqIAE2AmAgACAAKAIAQQEgBXRyNgIAIAAgBUECdGoiACAAKAIEQQEgAnRyNgIEC5cBAQJ/PwAiAEEATAR/QQEgAGtAAEEASAVBAAsEQAALQbDbAEEANgIAQdDnAEEANgIAA0AgAUEXSQRAIAFBAnRBsNsAakEANgIEQQAhAANAIABBEEkEQCABQQR0IABqQQJ0QbDbAGkBADYCYCAAQQFqIQAMAQsLIAFBAWohAQwBCwtBsNsAQdTnAD8ArEIQhhAbQbDbACQACyYBAX8gAEEEayEBIABBD3FBASAAGwR/QQEFIAEoAgBBAXELGiABCxIAIAAgADYCBCAAIAA2AgggAAsnAQF/IAAQAyIBRQRAIAAoAggaDwsgASAAKAIIIgA2AgggACABEBELEgAgACABIAAoAgRBA3FyNgIEC0kBAX8gACABQQF0aiEBA0AgAyIAQQFrIQMgAARAIAEvAQAiACACLwEAIgRHBEAgACAEaw8LIAFBAmohASACQQJqIQIMAQsLQQALbgECf0EMQQYQBiIBRQRAQQxBAxAGIQELIAFBADYCACABQQA2AgQgAUEANgIIIABB/P///wNLBEBB4NcAQZDYAEETQTkQAAALIABBARAGIgJBACAA/AsAIAEgAjYCACABIAI2AgQgASAANgIIIAELjgEBAn8gAUGAAkkEfyABQQR2BUEfIAEQFSIBZ2siA0EHayECIAEgA0EEa3ZBEHMLIgEgACACQQJ0aigCBEF/IAF0cSIBBH8gACABaCACQQR0akECdGooAmAFIAAoAgBBfyACQQFqdHEiAQR/IAAgACABaCIAQQJ0aigCBGggAEEEdGpBAnRqKAJgBUEACwsLHQAgAEEBQRsgAGdrdGpBAWsgACAAQf7///8BSRsLLwAgAEH8////A0sEQEHwDEHwDUHNA0EdEAAAC0EMIABBE2pBcHFBBGsgAEEMTRsLZwECfyABKAIAIgNBfHEgAmsiBEEQTwRAIAEgAiADQQJxcjYCACABQQRqIAJqIgEgBEEEa0EBcjYCACAAIAEQDAUgASADQX5xNgIAIAFBBGogASgCAEF8cWoiACAAKAIAQX1xNgIACwswACAAIAIQGiICQQRqIAFBBGogASgCAEF8cfwKAAAgAUGk2wBPBEAgACABEBkLIAILFQAgASABKAIAQQFyNgIAIAAgARAMC48BAQJ/IAAgARAWIgIQFCIBRQRAQQQgACgCoAw/ACIBQRB0QQRrR3QgAhAVIAIgAkGAAk8bakH//wNqQYCAfHFBEHYhAyABIAMgASADShtAAEEASARAIANAAEEASARAAAsLIAAgAUEQdD8ArEIQhhAbIAAgAhAUIQELIAEoAgAaIAAgARAJIAAgASACEBcgAQuGAQEDfyABQRNqQXBxQQRrIQEgACgCoAwiAwRAIAFBEGsiBSADRgRAIAMoAgAhBCAFIQELCyACp0FwcSABayIDQRRJBEAPCyABIARBAnEgA0EIayIDQQFycjYCACABQQA2AgQgAUEANgIIIAFBBGogA2oiA0ECNgIAIAAgAzYCoAwgACABEAwLhQEBA38CQAJAAkACQAJAAkACQAJAAkAgAEEIaygCAA4IAAECAwQFBgcICw8LDwsPCyAAEB0PCyAAKAIAEAEPCyAAKAIEIgEgACgCDEECdGohAgNAIAEgAkkEQCABKAIAIgMEQCADEAELIAFBBGohAQwBCwsgACgCABABDwsgABAdDwsPCwALCQAgACgCABABC0MAIAEgACgCDE8EQEHw1QBBsNYAQfIAQSoQAAALIAAoAgQgAUECdGooAgAiAEUEQEHg1gBBsNYAQfYAQSgQAAALIAALGQBBoA4QDyQBQYDaABAPJARB4NoAEA8kBQv9AQEGfyAAIgFBCHYiAkHMzgBqLQAAIAJBlDJqLQAAQdYAbEGUMmogAEH/AXEiA0EDbmotAAAgA0EDcEECdEGAxwBqKAIAbEELdkEGcGpBAnRBjbrowserigCACICQf8BcSEAIAJBCHUhAgJAIABBAkkNACACQf8BcSEAIAJBCHYhAgNAIAAEQCAAQQF2IgYgAmpBAXRBzNIAaiIELQAAIgUgA0YEfyAELQABQQJ0QYzHAGooAgAiAkH/AXEhACACQQh1IQIgAEECSQ0DIAFBAWoPBSADIAVJBH8gBgUgAiAGaiECIAAgBmsLCyEADAELCyABDwsgASACQQAgAGtxag==";
    wasmInstanceCache = null;
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/vixsrc.js
var vixsrc_exports = {};
__export(vixsrc_exports, {
  getStream: () => getStream65
});
function extract(regex, text) {
  const m = text?.match(regex);
  if (!m) return null;
  let val = m[1];
  val = val.replace(/\\u0026/gi, "&");
  val = val.replace(/\\\//g, "/");
  val = val.replace(/\\/g, "");
  return val;
}
async function getStream65(args) {
  const { id, s, e, absoluteBase } = args || {};
  const isTv = s != null && e != null;
  try {
    const apiUrl = isTv ? `${BASE_URL41}/api/tv/${id}/${s}/${e}` : `${BASE_URL41}/api/movie/${id}`;
    const apiProxy = absoluteBase && absoluteBase !== "/" ? `${absoluteBase.replace(/^https:\/\/(localhost|127\.0\.0\.1)/, "http://$1")}/api?url=${encodeURIComponent(apiUrl)}&proxyHeaders=${encodeURIComponent(JSON.stringify(HEADERS24))}` : apiUrl;
    const apiText = await fetchText(apiProxy, { headers: HEADERS24 }).catch(() => null);
    const apiData = JSON.parse(apiText || "{}");
    if (!apiData.src) return null;
    const embedUrl = apiData.src.startsWith("http") ? apiData.src : `${BASE_URL41}${apiData.src}`;
    const embedProxy = absoluteBase && absoluteBase !== "/" ? `${absoluteBase.replace(/^https:\/\/(localhost|127\.0\.0\.1)/, "http://$1")}/api?url=${encodeURIComponent(embedUrl)}&proxyHeaders=${encodeURIComponent(JSON.stringify(HEADERS24))}` : embedUrl;
    const html = await fetchText(embedProxy, { headers: HEADERS24 }).catch(() => null);
    if (!html) return null;
    const token = extract(/token["']\s*:\s*["']([^"']+)/, html);
    const expires = extract(/expires["']\s*:\s*["']([^"']+)/, html);
    let playlist = extract(/url["']\s*:\s*["']([^"']+)/, html);
    if (!token || !expires || !playlist) return null;
    if (playlist.startsWith("/")) {
      playlist = `${BASE_URL41}${playlist}`;
    }
    const defaultLang = extract(/lang(?:uage)?["']\s*:\s*["']([a-z]{2,5})/i, html) || "en";
    const rawMasterUrl = `${playlist}${playlist.includes("?") ? "&" : "?"}token=${token}&expires=${expires}&h=1&lang=${defaultLang}`;
    const masterProxy = absoluteBase && absoluteBase !== "/" ? `${absoluteBase.replace(/^https:\/\/(localhost|127\.0\.0\.1)/, "http://$1")}/api?url=${encodeURIComponent(rawMasterUrl)}&proxyHeaders=${encodeURIComponent(JSON.stringify({ ...HEADERS24, Referer: embedUrl }))}` : rawMasterUrl;
    const playlistText = await fetchText(masterProxy, { headers: { ...HEADERS24, Referer: embedUrl } }).catch(() => null);
    if (!playlistText?.includes("#EXTM3U")) return null;
    const lines = playlistText.split("\n");
    const audioTracks = [];
    const seen = /* @__PURE__ */ new Set();
    for (const line of lines) {
      if (line.startsWith("#EXT-X-MEDIA") && line.includes("TYPE=AUDIO")) {
        const name = line.match(/NAME=["']([^"']+)["']/)?.[1] || "Default";
        const rendition = line.match(/rendition=([a-zA-Z0-9_-]+)/)?.[1] || line.match(/LANGUAGE=["']([^"']+)["']/)?.[1] || name;
        const key = rendition.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          audioTracks.push({ name, lang: rendition });
        }
      }
    }
    const allUrls = [];
    if (audioTracks.length > 0) {
      for (const track of audioTracks) {
        const streamUrl = `${playlist}${playlist.includes("?") ? "&" : "?"}token=${token}&expires=${expires}&h=1&lang=${track.lang}`;
        allUrls.push({
          url: streamUrl,
          server: `VixSrc (${track.name})`,
          quality: "Auto",
          type: "hls",
          skipProxy: true,
          headers: {
            ...HEADERS24,
            Referer: `${BASE_URL41}/`
          }
        });
      }
    } else {
      allUrls.push({
        url: rawMasterUrl,
        server: "VixSrc",
        quality: "Auto",
        type: "hls",
        skipProxy: true,
        headers: {
          ...HEADERS24,
          Referer: `${BASE_URL41}/`
        }
      });
    }
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL41, HEADERS24;
var init_vixsrc = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/vixsrc.js"() {
    init_helpers();
    BASE_URL41 = "https://vixsrc.to";
    HEADERS24 = {
      "User-Agent": USER_AGENT,
      Accept: "application/json, text/javascript, */*; q=0.01",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: `${BASE_URL41}/`,
      Origin: BASE_URL41
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/watchout.js
var watchout_exports = {};
__export(watchout_exports, {
  getStream: () => getStream66
});
async function getStream66(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const type = isTv ? "tv" : "movie";
  const targetUrl = isTv ? `${API_URL2}tv/${id}/S${s}.json` : `${API_URL2}movie/${id}`;
  if (type === "movie") {
    const data = await fetchText(targetUrl).catch(() => null);
    if (!data || !data.includes("://")) return null;
    const streamUrl = data.trim();
    const isHls = streamUrl.includes(".m3u8") || streamUrl.includes(".txt") || streamUrl.includes("master") || !streamUrl.includes(".mp4");
    const allUrls = [{
      url: streamUrl,
      server: "Watchout - Direct",
      quality: "Auto",
      type: isHls ? "hls" : "mp4",
      headers: HEADERS25
    }];
    return {
      url: streamUrl,
      headers: HEADERS25,
      allUrls
    };
  } else {
    let data = await fetchJson(targetUrl).catch(() => null);
    if (!data) {
      data = await fetchJson(`${API_URL2}tv/${id}/s${s}.json`).catch(() => null);
    }
    const streamUrl = data?.[String(e)] || null;
    if (!streamUrl) return null;
    const isHls = streamUrl.includes(".m3u8") || streamUrl.includes(".txt") || streamUrl.includes("master") || !streamUrl.includes(".mp4");
    const allUrls = [{
      url: streamUrl,
      server: "Watchout - Direct",
      quality: "Auto",
      type: isHls ? "hls" : "mp4",
      headers: HEADERS25
    }];
    return {
      url: streamUrl,
      headers: HEADERS25,
      allUrls
    };
  }
}
var API_URL2, HEADERS25;
var init_watchout = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/watchout.js"() {
    init_helpers();
    API_URL2 = "https://raw.githubusercontent.com/Watchout2025/api/refs/heads/main/hls/";
    HEADERS25 = {
      Origin: "https://vidout.pages.dev",
      Referer: "https://vidout.pages.dev"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/willow.js
var willow_exports = {};
__export(willow_exports, {
  getStream: () => getStream67
});
function extractStreams3(data, fallbackName) {
  const list = [];
  if (!data) return list;
  const serverName = data.source?.name || data.source?.id || fallbackName || "Default";
  if (Array.isArray(data.qualities) && data.qualities.length > 0) {
    for (const item of data.qualities) {
      if (!item?.url) continue;
      let quality = item.quality ? String(item.quality).trim() : "Auto";
      if (quality === "0p") quality = "Auto";
      else if (/^\d+$/i.test(quality)) quality = `${quality}p`;
      const type = item.type || (item.url.includes(".m3u8") ? "hls" : item.url.includes(".mpd") ? "dash" : item.url.includes(".mkv") ? "mkv" : "mp4");
      list.push({
        url: item.url,
        server: `Willow - ${serverName}`,
        quality,
        type,
        headers: PLAYBACK_HEADERS25
      });
    }
  }
  if (data.src) {
    const type = data.type || (data.src.includes(".m3u8") ? "hls" : data.src.includes(".mpd") ? "dash" : data.src.includes(".mkv") ? "mkv" : "mp4");
    list.push({
      url: data.src,
      server: `Willow - ${serverName}`,
      quality: "Auto",
      type,
      headers: PLAYBACK_HEADERS25
    });
  }
  return list;
}
async function getStream67(args) {
  const { id, s, e } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const baseQuery = isTv ? `id=${encodeURIComponent(id)}&type=tv&s=${encodeURIComponent(s)}&e=${encodeURIComponent(e)}` : `id=${encodeURIComponent(id)}&type=movie`;
  try {
    const initialRes = await fetch(`${BASE_URL42}/api/stream?${baseQuery}`, {
      headers: HEADERS26,
      signal: AbortSignal.timeout(1e4)
    });
    if (!initialRes.ok) return null;
    const initialData = await initialRes.json().catch(() => null);
    if (!initialData) return null;
    const allUrls = [];
    const seen = /* @__PURE__ */ new Set();
    const initialStreams = extractStreams3(initialData);
    for (const item of initialStreams) {
      if (!item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      allUrls.push(item);
    }
    const currentSourceId = initialData.source?.id;
    const extraSources = Array.isArray(initialData.sources) ? initialData.sources.filter((src) => src?.id && src.id !== currentSourceId) : [];
    if (extraSources.length > 0) {
      const extraResults = await Promise.allSettled(
        extraSources.map(async (src) => {
          const res = await fetch(`${BASE_URL42}/api/stream?${baseQuery}&source=${encodeURIComponent(src.id)}`, {
            headers: HEADERS26,
            signal: AbortSignal.timeout(8e3)
          });
          if (!res.ok) return null;
          const data = await res.json().catch(() => null);
          return { src, data };
        })
      );
      for (const r of extraResults) {
        if (r.status !== "fulfilled" || !r.value?.data) continue;
        const streams = extractStreams3(r.value.data, r.value.src.name || r.value.src.id);
        for (const item of streams) {
          if (!item?.url || seen.has(item.url)) continue;
          seen.add(item.url);
          allUrls.push(item);
        }
      }
    }
    if (!allUrls.length) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL42, UA10, HEADERS26, PLAYBACK_HEADERS25;
var init_willow = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/willow.js"() {
    BASE_URL42 = "https://willowmovies.com";
    UA10 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36";
    HEADERS26 = {
      "User-Agent": UA10,
      Referer: `${BASE_URL42}/`,
      Origin: BASE_URL42,
      Accept: "application/json, text/plain, */*",
      "Accept-Language": "en-US,en;q=0.9"
    };
    PLAYBACK_HEADERS25 = {
      "User-Agent": UA10,
      Referer: `${BASE_URL42}/`,
      Origin: BASE_URL42
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/xdownloader.js
var xdownloader_exports = {};
__export(xdownloader_exports, {
  getStream: () => getStream68
});
async function getStream68(args) {
  const { id, s, e, sdk: sdk2 } = args || {};
  const isTv = s != null && e != null;
  const targetType = isTv ? "tv" : "movie";
  const apiKey = resolveTmdbKey(args, sdk2);
  const meta = await getTmdbMetadata(id, isTv, apiKey);
  const title = meta?.title;
  const query = title || String(id);
  try {
    const searchRes = await fetch(`${BASE_URL43}/api/mobile/search`, {
      method: "POST",
      headers: HEADERS27,
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(8e3)
    });
    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const resultsObj = searchJson?.results;
    if (!resultsObj) return null;
    const items = resultsObj.all || (targetType === "tv" ? resultsObj.tvs : resultsObj.movies) || [];
    if (!Array.isArray(items) || items.length === 0) return null;
    const cleanSearchTitle = query.toLowerCase().replace(/[^a-z0-9]/g, "");
    let matchedItem = null;
    for (const item of items) {
      const itemType = String(item?.type || "").toLowerCase();
      if (itemType && itemType !== targetType) continue;
      const itemTitle = String(item?.title || "");
      const cleanItemTitle = itemTitle.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (cleanItemTitle === cleanSearchTitle || cleanItemTitle.includes(cleanSearchTitle)) {
        matchedItem = item;
        break;
      }
    }
    if (!matchedItem) {
      matchedItem = items.find((i) => String(i?.type || "").toLowerCase() === targetType) || items[0];
    }
    const itemId = matchedItem?.id || matchedItem?.tmdbId;
    if (!itemId) return null;
    const detailsRes = await fetch(`${BASE_URL43}/api/mobile/details?id=${itemId}&type=${targetType}`, {
      headers: HEADERS27,
      signal: AbortSignal.timeout(8e3)
    });
    if (!detailsRes.ok) return null;
    const detailsJson = await detailsRes.json();
    const data = detailsJson?.data;
    if (!data) return null;
    const spoken = Array.isArray(data.spokenLanguages) ? data.spokenLanguages.map((l) => String(l).trim()).filter(Boolean) : [];
    const langSuffix = spoken.length > 0 ? ` \xB7 ${spoken.join(", ")}` : "";
    const allUrls = [];
    if (!isTv) {
      const streamUrl = data.downloadUrl || data.videoUrl;
      if (streamUrl && typeof streamUrl === "string") {
        allUrls.push({
          url: streamUrl.trim(),
          label: `X-Downloader${langSuffix}`,
          server: `X-Downloader${langSuffix}`,
          quality: "Auto",
          type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
          headers: {
            "User-Agent": HEADERS27["User-Agent"]
          }
        });
      }
    } else {
      const seasonNum = Number(s);
      const episodeNum = Number(e);
      const seasons = Array.isArray(data.seasons) ? data.seasons : [];
      const targetSeason = seasons.find((sn) => Number(sn.seasonNumber) === seasonNum);
      if (targetSeason) {
        const episodes = Array.isArray(targetSeason.episodes) ? targetSeason.episodes : [];
        const targetEp = episodes.find((ep) => Number(ep.episodeNumber) === episodeNum);
        if (targetEp) {
          const streamUrl = targetEp.downloadUrl || targetEp.videoUrl;
          if (streamUrl && typeof streamUrl === "string") {
            allUrls.push({
              url: streamUrl.trim(),
              label: `X-Downloader (S${seasonNum}E${episodeNum})${langSuffix}`,
              server: `X-Downloader (S${seasonNum}E${episodeNum})${langSuffix}`,
              quality: "Auto",
              type: streamUrl.includes(".m3u8") ? "hls" : "mp4",
              headers: {
                "User-Agent": HEADERS27["User-Agent"]
              }
            });
          }
        }
      }
    }
    if (allUrls.length === 0) return null;
    return {
      url: allUrls[0].url,
      headers: allUrls[0].headers,
      allUrls
    };
  } catch {
    return null;
  }
}
var BASE_URL43, HEADERS27;
var init_xdownloader = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/xdownloader.js"() {
    init_helpers();
    BASE_URL43 = "https://www.films365.org";
    HEADERS27 = {
      Authorization: "Bearer 79a02956be35835728a044b11e2ae793149d45fb2c89cb6d029ec01aac19bfdb",
      "Content-Type": "application/json",
      "User-Agent": "MovieDownloader/1.0"
    };
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/yapgrid.js
var yapgrid_exports = {};
__export(yapgrid_exports, {
  getStream: () => getStream69
});
async function getStream69(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const targetEmbedUrl = isTv ? `${EMBED_BASE}/embed/tv/${id}/${s}/${e}` : `${EMBED_BASE}/embed/movie/${id}`;
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
    Origin: BASE_URL44,
    Referer: isTv ? `${BASE_URL44}/embed/tv/${id}/${s}/${e}` : `${BASE_URL44}/embed/movie/${id}`,
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36"
  };
  const payload = {
    url: targetEmbedUrl,
    source: "embedwave",
    strictSource: true,
    waitMs: 5e3,
    nativeHls: false,
    cacheOnly: true
  };
  const res = await fetchJson(`${BASE_URL44}/player/api/extract`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  }).catch(() => null);
  if (!res?.success || !Array.isArray(res.found) || !res.found.length) return null;
  const allUrls = [];
  for (const item of res.found) {
    if (!item.url) continue;
    let streamUrl = item.url;
    if (streamUrl.startsWith("/")) {
      streamUrl = `${BASE_URL44}${streamUrl}`;
    }
    allUrls.push({
      url: streamUrl,
      server: `YapGrid - ${item.nxshaProvider || item.provider || "Server"}`,
      quality: "Auto",
      type: item.type === "master" ? "hls" : streamUrl.includes(".m3u8") ? "hls" : "mp4",
      headers: {
        Referer: `${BASE_URL44}/`,
        Origin: BASE_URL44,
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
      }
    });
  }
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL44, EMBED_BASE;
var init_yapgrid = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/yapgrid.js"() {
    init_helpers();
    BASE_URL44 = "https://yapgrid.com";
    EMBED_BASE = "https://embedwave.cc";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/yastream.js
var yastream_exports = {};
__export(yastream_exports, {
  getStream: () => getStream70
});
async function getStream70(args) {
  const { id, s, e } = args || {};
  const isTv = s != null && e != null;
  const path = isTv ? `/stream/series/tmdb:${id}:${s}:${e}.json` : `/stream/movie/tmdb:${id}.json`;
  const url = `${BASE_URL45}${path}`;
  const res = await fetchJson(url).catch(() => null);
  if (!res || !Array.isArray(res.streams) || !res.streams.length) return null;
  const allUrls = res.streams.map((item) => {
    if (!item.url) return null;
    return {
      url: item.url,
      server: `YaStream - ${item.name?.replace(/\n/g, " ") || "Server"}`,
      quality: "Auto",
      type: item.url.includes(".m3u8") ? "hls" : "mp4",
      headers: item.behaviorHints?.proxyHeaders?.request || void 0,
      skipProxy: item.behaviorHints?.notWebReady === false
    };
  }).filter(Boolean);
  if (!allUrls.length) return null;
  return {
    url: allUrls[0].url,
    headers: allUrls[0].headers,
    allUrls
  };
}
var BASE_URL45;
var init_yastream = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/yastream.js"() {
    init_helpers();
    BASE_URL45 = "https://yastream.tamthai.de";
  }
});

// node_modules/@vyla-entertainment/sdk/src/sources/youplex.js
var youplex_exports = {};
__export(youplex_exports, {
  getStream: () => getStream71
});
function buildQuery(id, isTv, s, e, provider) {
  const q = new URLSearchParams({
    id: String(id),
    type: isTv ? "tv" : "movie",
    provider
  });
  if (isTv) {
    q.set("s", String(s));
    q.set("e", String(e));
  }
  return q;
}
function normalizeQuality2(q) {
  if (!q || q === "Auto") return "Auto";
  const str = String(q).trim();
  return /^\d+$/.test(str) ? `${str}p` : str;
}
async function getStream71(args) {
  const { id, s, e, config } = args || {};
  if (!id) return null;
  const isTv = s != null && e != null;
  const providers = config?.provider ? [config.provider, ...PROVIDERS3.filter((p) => p !== config.provider)] : PROVIDERS3;
  for (const provider of providers) {
    try {
      const url = `${API_BASE8}/scrape?${buildQuery(id, isTv, s, e, provider).toString()}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json", "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(config?.timeout || 25e3)
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (!data || data.success !== true) continue;
      const allUrls = [];
      const seen = /* @__PURE__ */ new Set();
      if (Array.isArray(data.sources) && data.sources.length > 0) {
        for (const src of data.sources) {
          if (!src?.url || seen.has(src.url)) continue;
          seen.add(src.url);
          allUrls.push({
            url: src.url,
            server: `YouPlex - ${src.name || provider}`,
            quality: normalizeQuality2(src.quality),
            type: src.url.includes(".m3u8") ? "hls" : src.url.includes(".mpd") ? "dash" : "mp4",
            headers: PLAYBACK_HEADERS26
          });
        }
      } else if (typeof data.url === "string" && data.url.startsWith("http")) {
        seen.add(data.url);
        allUrls.push({
          url: data.url,
          server: `YouPlex - ${provider}`,
          quality: "Auto",
          type: data.url.includes(".m3u8") ? "hls" : data.url.includes(".mpd") ? "dash" : "mp4",
          headers: PLAYBACK_HEADERS26
        });
      }
      if (!allUrls.length) continue;
      return {
        url: allUrls[0].url,
        headers: allUrls[0].headers,
        allUrls
      };
    } catch {
      continue;
    }
  }
  return null;
}
var API_BASE8, PROVIDERS3, PLAYBACK_HEADERS26;
var init_youplex = __esm({
  "node_modules/@vyla-entertainment/sdk/src/sources/youplex.js"() {
    init_helpers();
    API_BASE8 = "https://api.youplex.site";
    PROVIDERS3 = [
      "taroflix",
      "cinemaos",
      "cno",
      "cinejoy",
      "oneshows",
      "cinecat",
      "pressplayz",
      "arrowtv",
      "rivestream",
      "kaizoku",
      "chillflix",
      "zetmoon",
      "vidcore"
    ];
    PLAYBACK_HEADERS26 = {
      "User-Agent": USER_AGENT
    };
  }
});

// node_modules/hono/dist/http-exception.js
var HTTPException = class extends Error {
  res;
  status;
  /**
  * Creates an instance of `HTTPException`.
  * @param status - HTTP status code for the exception. Defaults to 500.
  * @param options - Additional options for the exception.
  */
  constructor(status = 500, options) {
    super(options?.message, { cause: options?.cause });
    this.res = options?.res;
    this.status = status;
  }
  /**
  * Returns the response object associated with the exception.
  * If a response object is not provided, a new response is created with the error message and status code.
  * @returns The response object.
  */
  getResponse() {
    if (this.res) return new Response(this.res.body, {
      status: this.status,
      headers: this.res.headers
    });
    return new Response(this.message, { status: this.status });
  }
};

// node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT = /* @__PURE__ */ Symbol();

// node_modules/hono/dist/utils/buffer.js
var bufferToFormData = (arrayBuffer, contentType) => {
  return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
};

// node_modules/hono/dist/utils/body.js
var MAX_NESTED_OBJECTS = 1e4;
var isRawRequest = (request) => "headers" in request;
var parseBody = async (request, options = /* @__PURE__ */ Object.create(null)) => {
  const { all = false, dot = false } = options;
  const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
    all,
    dot
  });
  return {};
};
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
var handleParsingAllValues = (form, key, value) => {
  if (form[key] !== void 0) {
    if (Array.isArray(form[key])) form[key].push(value);
    else form[key] = [form[key], value];
  } else if (!key.endsWith("[]")) form[key] = value;
  else form[key] = [value];
};
var handleParsingNestedValues = (form, key, value, state) => {
  if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
  let nestedForm = form;
  const keys = key.split(".", 34);
  if (keys.length > 33) throwNestingLimitExceeded();
  keys.forEach((key2, index) => {
    if (index === keys.length - 1) nestedForm[key2] = value;
    else {
      if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
        if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
        nestedForm[key2] = /* @__PURE__ */ Object.create(null);
      }
      nestedForm = nestedForm[key2];
    }
  });
};
var throwNestingLimitExceeded = () => {
  throw new Error("Nesting limit exceeded");
};

// node_modules/hono/dist/utils/url.js
var splitPath = (path) => {
  const paths = path.split("/");
  if (paths[0] === "") paths.shift();
  return paths;
};
var splitRoutingPath = (routePath2) => {
  const { groups, path } = extractGroupsFromPath(routePath2);
  const paths = splitPath(path);
  return replaceGroupMarks(paths, groups);
};
var extractGroupsFromPath = (path) => {
  const groups = [];
  path = path.replace(/\{[^}]+\}/g, (match2, index) => {
    const mark = `@${index}`;
    groups.push([mark, match2]);
    return mark;
  });
  return {
    groups,
    path
  };
};
var replaceGroupMarks = (paths, groups) => {
  for (let i = groups.length - 1; i >= 0; i--) {
    const [mark] = groups[i];
    for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
      paths[j] = paths[j].replace(mark, groups[i][1]);
      break;
    }
  }
  return paths;
};
var patternCache = {};
var getPattern = (label, next) => {
  if (label === "*") return "*";
  const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
  if (match2) {
    const cacheKey = `${label}#${next}`;
    if (!patternCache[cacheKey]) {
      if (match2[2]) patternCache[cacheKey] = next === "" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/$)`)
      ] : next && next[0] !== ":" && next[0] !== "*" ? [
        cacheKey,
        match2[1],
        new RegExp(`^(?:${match2[2]})(?=/${next})`)
      ] : [
        label,
        match2[1],
        new RegExp(`^(?:${match2[2]})$`)
      ];
      else patternCache[cacheKey] = [
        label,
        match2[1],
        true
      ];
    }
    return patternCache[cacheKey];
  }
  return null;
};
var tryDecode = (str, decoder2) => {
  try {
    return decoder2(str);
  } catch {
    return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
      try {
        return decoder2(match2);
      } catch {
        return match2;
      }
    });
  }
};
var decodeURIWithPreservedPercent = (value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value);
var getPath = (request) => {
  const url = request.url;
  const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
  let i = start;
  for (; i < url.length; i++) {
    const charCode = url.charCodeAt(i);
    if (charCode === 37) {
      const queryIndex = url.indexOf("?", i);
      const hashIndex = url.indexOf("#", i);
      const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
      const path = url.slice(start, end);
      const decoded = tryDecode(path, decodeURIWithPreservedPercent);
      if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
        const rewritten = new URL("http://localhost");
        rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
        if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
      }
      return decoded;
    } else if (charCode === 63 || charCode === 35) break;
  }
  return url.slice(start, i);
};
var getPathNoStrict = (request) => {
  const result = getPath(request);
  return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
};
var mergePath = (base, sub, ...rest) => {
  if (rest.length) sub = mergePath(sub, ...rest);
  return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
};
var checkOptionalParameter = (path) => {
  if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
  const segments = path.split("/");
  const results = [];
  let basePath = "";
  segments.forEach((segment) => {
    if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
    else if (/\:/.test(segment)) {
      if (segment.charCodeAt(segment.length - 1) === 63) {
        if (results.length === 0 && basePath === "") results.push("/");
        else results.push(basePath);
        const optionalSegment = segment.slice(0, -1);
        basePath += "/" + optionalSegment;
        results.push(basePath);
      } else basePath += "/" + segment;
    }
  });
  return results.filter((v, i, a) => a.indexOf(v) === i);
};
var tryDecodeURIComponent = (str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str;
var _decodeURI = (value) => {
  if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
  return tryDecodeURIComponent(value);
};
var _getQueryParam = (url, key, multiple) => {
  const hashIndex = url.indexOf("#", 8);
  if (hashIndex !== -1) url = url.slice(0, hashIndex);
  let encoded;
  if (!multiple && key && !/[%+&=]/.test(key)) {
    const queryIndex = url.indexOf("?", 8);
    let keyIndex2 = queryIndex;
    if (keyIndex2 === -1) return;
    if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    while (keyIndex2 !== -1) {
      const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
      if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
        if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
        if (trailingKeyCode === 61) {
          const valueIndex = keyIndex2 + key.length + 2;
          const endIndex = url.indexOf("&", valueIndex);
          return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
        }
        return "";
      }
      keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
    }
    encoded = /[%+]/.test(url);
    if (!encoded) return;
  }
  const results = /* @__PURE__ */ Object.create(null);
  encoded ??= /[%+]/.test(url);
  let keyIndex = url.indexOf("?", 8);
  while (keyIndex !== -1) {
    const nextKeyIndex = url.indexOf("&", keyIndex + 1);
    let valueIndex = url.indexOf("=", keyIndex);
    if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
    let name = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
    if (encoded) name = _decodeURI(name);
    keyIndex = nextKeyIndex;
    if (name === "") continue;
    let value;
    if (valueIndex === -1) value = "";
    else {
      value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
      if (encoded) value = _decodeURI(value);
    }
    if (multiple) {
      if (!(results[name] && Array.isArray(results[name]))) results[name] = [];
      results[name].push(value);
    } else results[name] ??= value;
  }
  return key ? results[key] : results;
};
var getQueryParam = _getQueryParam;
var getQueryParams = (url, key) => {
  return _getQueryParam(url, key, true);
};
var decodeURIComponent_ = decodeURIComponent;

// node_modules/hono/dist/request.js
var HonoRequest = class {
  /**
  * `.raw` can get the raw Request object.
  *
  * @see {@link https://hono.dev/docs/api/request#raw}
  *
  * @example
  * ```ts
  * // For Cloudflare Workers
  * app.post('/', async (c) => {
  *   const metadata = c.req.raw.cf?.hostMetadata?
  *   ...
  * })
  * ```
  */
  raw;
  #validatedData;
  #matchResult;
  routeIndex = 0;
  /**
  * `.path` can get the pathname of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#path}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const pathname = c.req.path // `/about/me`
  * })
  * ```
  */
  path;
  bodyCache = {};
  constructor(request, path = "/", matchResult = [[]]) {
    this.raw = request;
    this.path = path;
    this.#matchResult = matchResult;
  }
  param(key) {
    return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
  }
  #getDecodedParam(key) {
    const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
    const param = this.#getParamValue(paramKey);
    return param && tryDecodeURIComponent(param);
  }
  #getAllDecodedParams() {
    const decoded = {};
    const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
    for (const key of keys) {
      const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
      if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
    }
    return decoded;
  }
  #getParamValue(paramKey) {
    return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
  }
  query(key) {
    return getQueryParam(this.url, key);
  }
  queries(key) {
    return getQueryParams(this.url, key);
  }
  header(name) {
    if (name) return this.raw.headers.get(name) ?? void 0;
    const headerData = /* @__PURE__ */ Object.create(null);
    this.raw.headers.forEach((value, key) => {
      headerData[key] = value;
    });
    return headerData;
  }
  async parseBody(options) {
    return parseBody(this, options);
  }
  #cachedBody = (key) => {
    const { bodyCache, raw: raw2 } = this;
    const cachedBody = bodyCache[key];
    if (cachedBody) return cachedBody;
    for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
      if (anyCachedKey === "json") body = JSON.stringify(body);
      const contentType = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
      return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
    });
    return bodyCache[key] = raw2[key]();
  };
  /**
  * `.json()` can parse Request body of type `application/json`
  *
  * @see {@link https://hono.dev/docs/api/request#json}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.json()
  * })
  * ```
  */
  json() {
    return this.#cachedBody("text").then((text) => JSON.parse(text));
  }
  /**
  * `.text()` can parse Request body of type `text/plain`
  *
  * @see {@link https://hono.dev/docs/api/request#text}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.text()
  * })
  * ```
  */
  text() {
    return this.#cachedBody("text");
  }
  /**
  * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
  *
  * @see {@link https://hono.dev/docs/api/request#arraybuffer}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.arrayBuffer()
  * })
  * ```
  */
  arrayBuffer() {
    return this.#cachedBody("arrayBuffer");
  }
  /**
  * `.bytes()` parses the request body as a `Uint8Array`.
  *
  * @see {@link https://hono.dev/docs/api/request#bytes}
  *
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.bytes()
  * })
  * ```
  */
  bytes() {
    return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
  }
  /**
  * Parses the request body as a `Blob`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.blob();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#blob
  */
  blob() {
    return this.#cachedBody("blob");
  }
  /**
  * Parses the request body as `FormData`.
  * @example
  * ```ts
  * app.post('/entry', async (c) => {
  *   const body = await c.req.formData();
  * });
  * ```
  * @see https://hono.dev/docs/api/request#formdata
  */
  formData() {
    return this.#cachedBody("formData");
  }
  /**
  * Adds validated data to the request.
  *
  * @param target - The target of the validation.
  * @param data - The validated data to add.
  */
  addValidatedData(target, data) {
    (this.#validatedData ??= {})[target] = data;
  }
  valid(target) {
    return this.#validatedData?.[target];
  }
  /**
  * `.url` can get the request url strings.
  *
  * @see {@link https://hono.dev/docs/api/request#url}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const url = c.req.url // `http://localhost:8787/about/me`
  *   ...
  * })
  * ```
  */
  get url() {
    return this.raw.url;
  }
  /**
  * `.method` can get the method name of the request.
  *
  * @see {@link https://hono.dev/docs/api/request#method}
  *
  * @example
  * ```ts
  * app.get('/about/me', (c) => {
  *   const method = c.req.method // `GET`
  * })
  * ```
  */
  get method() {
    return this.raw.method;
  }
  get [GET_MATCH_RESULT]() {
    return this.#matchResult;
  }
  /**
  * `.matchedRoutes` can return a matched route in the handler
  *
  * @deprecated
  *
  * Use matchedRoutes helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#matchedroutes}
  *
  * @example
  * ```ts
  * app.use('*', async function logger(c, next) {
  *   await next()
  *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
  *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
  *     console.log(
  *       method,
  *       ' ',
  *       path,
  *       ' '.repeat(Math.max(10 - path.length, 0)),
  *       name,
  *       i === c.req.routeIndex ? '<- respond from here' : ''
  *     )
  *   })
  * })
  * ```
  */
  get matchedRoutes() {
    return this.#matchResult[0].map(([[, route]]) => route);
  }
  /**
  * `.routePath` can retrieve the path registered within the handler
  *
  * @deprecated
  *
  * Use routePath helper defined in "hono/route" instead.
  *
  * @see {@link https://hono.dev/docs/api/request#routepath}
  *
  * @example
  * ```ts
  * app.get('/posts/:id', (c) => {
  *   return c.json({ path: c.req.routePath })
  * })
  * ```
  */
  get routePath() {
    return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
  }
};

// node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase = {
  Stringify: 1,
  BeforeStream: 2,
  Stream: 3
};
var raw = (value, callbacks) => {
  const escapedString = new String(value);
  escapedString.isEscaped = true;
  escapedString.callbacks = callbacks;
  return escapedString;
};
var resolveCallback = async (str, phase, preserveCallbacks, context, buffer) => {
  if (typeof str === "object" && !(str instanceof String)) {
    if (!(str instanceof Promise)) str = str.toString();
    if (str instanceof Promise) str = await str;
  }
  const callbacks = str.callbacks;
  if (!callbacks?.length) return Promise.resolve(str);
  if (buffer) buffer[0] += str;
  else buffer = [str];
  const resStr = Promise.all(callbacks.map((c) => c({
    phase,
    buffer,
    context
  }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
  if (preserveCallbacks) return raw(await resStr, callbacks);
  else return resStr;
};

// node_modules/hono/dist/context.js
var TEXT_PLAIN = "text/plain; charset=UTF-8";
var setDefaultContentType = (contentType, headers) => {
  return {
    "Content-Type": contentType,
    ...headers
  };
};
var createResponseInstance = (body, init) => new Response(body, init);
var Context = class {
  #rawRequest;
  #req;
  /**
  * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
  *
  * @see {@link https://hono.dev/docs/api/context#env}
  *
  * @example
  * ```ts
  * // Environment object for Cloudflare Workers
  * app.get('*', async c => {
  *   const counter = c.env.COUNTER
  * })
  * ```
  */
  env = {};
  #var;
  finalized = false;
  /**
  * `.error` can get the error object from the middleware if the Handler throws an error.
  *
  * @see {@link https://hono.dev/docs/api/context#error}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   await next()
  *   if (c.error) {
  *     // do something...
  *   }
  * })
  * ```
  */
  error;
  #status;
  #executionCtx;
  #res;
  #layout;
  #renderer;
  #notFoundHandler;
  #preparedHeaders;
  #matchResult;
  #path;
  /**
  * Creates an instance of the Context class.
  *
  * @param req - The Request object.
  * @param options - Optional configuration options for the context.
  */
  constructor(req, options) {
    this.#rawRequest = req;
    if (options) {
      this.#executionCtx = options.executionCtx;
      this.env = options.env;
      this.#notFoundHandler = options.notFoundHandler;
      this.#path = options.path;
      this.#matchResult = options.matchResult;
    }
  }
  /**
  * `.req` is the instance of {@link HonoRequest}.
  */
  get req() {
    this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
    return this.#req;
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#event}
  * The FetchEvent associated with the current request.
  *
  * @throws Will throw an error if the context does not have a FetchEvent.
  */
  get event() {
    if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no FetchEvent");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#executionctx}
  * The ExecutionContext associated with the current request.
  *
  * @throws Will throw an error if the context does not have an ExecutionContext.
  */
  get executionCtx() {
    if (this.#executionCtx) return this.#executionCtx;
    else throw Error("This context has no ExecutionContext");
  }
  /**
  * @see {@link https://hono.dev/docs/api/context#res}
  * The Response object for the current request.
  */
  get res() {
    return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
  }
  /**
  * Sets the Response object for the current request.
  *
  * @param _res - The Response object to set.
  */
  set res(_res) {
    if (this.#res && _res) {
      _res = createResponseInstance(_res.body, _res);
      for (const [k, v] of this.#res.headers.entries()) {
        if (k === "content-type") continue;
        if (k === "set-cookie") {
          const cookies = this.#res.headers.getSetCookie();
          _res.headers.delete("set-cookie");
          for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
        } else _res.headers.set(k, v);
      }
    }
    this.#res = _res;
    this.finalized = true;
  }
  /**
  * `.render()` can create a response within a layout.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   return c.render('Hello!')
  * })
  * ```
  */
  render = (...args) => {
    this.#renderer ??= (content) => this.html(content);
    return this.#renderer(...args);
  };
  /**
  * Sets the layout for the response.
  *
  * @param layout - The layout to set.
  * @returns The layout function.
  */
  setLayout = (layout) => this.#layout = layout;
  /**
  * Gets the current layout for the response.
  *
  * @returns The current layout function.
  */
  getLayout = () => this.#layout;
  /**
  * `.setRenderer()` can set the layout in the custom middleware.
  *
  * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
  *
  * @example
  * ```tsx
  * app.use('*', async (c, next) => {
  *   c.setRenderer((content) => {
  *     return c.html(
  *       <html>
  *         <body>
  *           <p>{content}</p>
  *         </body>
  *       </html>
  *     )
  *   })
  *   await next()
  * })
  * ```
  */
  setRenderer = (renderer) => {
    this.#renderer = renderer;
  };
  /**
  * `.header()` can set headers.
  *
  * @see {@link https://hono.dev/docs/api/context#header}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *
  *   // Append multiple headers using the append option (e.g. Vary)
  *   c.header('Vary', 'Accept-Encoding', { append: true })
  *   c.header('Vary', 'User-Agent', { append: true })
  *
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  header = (name, value, options) => {
    if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
    const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
    if (value === void 0) headers.delete(name);
    else if (options?.append) headers.append(name, value);
    else headers.set(name, value);
  };
  status = (status) => {
    this.#status = status;
  };
  /**
  * `.set()` can set the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.use('*', async (c, next) => {
  *   c.set('message', 'Hono is hot!!')
  *   await next()
  * })
  * ```
  */
  set = (key, value) => {
    this.#var ??= /* @__PURE__ */ new Map();
    this.#var.set(key, value);
  };
  /**
  * `.get()` can use the value specified by the key.
  *
  * @see {@link https://hono.dev/docs/api/context#set-get}
  *
  * @example
  * ```ts
  * app.get('/', (c) => {
  *   const message = c.get('message')
  *   return c.text(`The message is "${message}"`)
  * })
  * ```
  */
  get = (key) => {
    return this.#var ? this.#var.get(key) : void 0;
  };
  /**
  * `.var` can access the value of a variable.
  *
  * @see {@link https://hono.dev/docs/api/context#var}
  *
  * @example
  * ```ts
  * const result = c.var.client.oneMethod()
  * ```
  */
  get var() {
    if (!this.#var) return {};
    return Object.fromEntries(this.#var);
  }
  #newResponse(data, arg, headers) {
    let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
    if (typeof arg === "object" && arg.headers) {
      responseHeaders ??= new Headers();
      for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
      else responseHeaders.set(key, value);
    }
    if (headers) {
      if (!responseHeaders) {
        let count = 0;
        for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
          responseHeaders = new Headers();
          break;
        }
      }
      if (responseHeaders) for (const k in headers) {
        const v = headers[k];
        if (typeof v === "string") responseHeaders.set(k, v);
        else {
          responseHeaders.delete(k);
          for (const v2 of v) responseHeaders.append(k, v2);
        }
      }
    }
    const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
    return createResponseInstance(data, {
      status,
      headers: responseHeaders ?? headers
    });
  }
  newResponse = (...args) => this.#newResponse(...args);
  /**
  * `.body()` can return the HTTP response.
  * You can set headers with `.header()` and set HTTP status code with `.status`.
  * This can also be set in `.text()`, `.json()` and so on.
  *
  * @see {@link https://hono.dev/docs/api/context#body}
  *
  * @example
  * ```ts
  * app.get('/welcome', (c) => {
  *   // Set headers
  *   c.header('X-Message', 'Hello!')
  *   c.header('Content-Type', 'text/plain')
  *   // Set HTTP status code
  *   c.status(201)
  *
  *   // Return the response body
  *   return c.body('Thank you for coming')
  * })
  * ```
  */
  body = (data, arg, headers) => this.#newResponse(data, arg, headers);
  /**
  * `.text()` can render text as `Content-Type:text/plain`.
  *
  * @see {@link https://hono.dev/docs/api/context#text}
  *
  * @example
  * ```ts
  * app.get('/say', (c) => {
  *   return c.text('Hello!')
  * })
  * ```
  */
  text = (text, arg, headers) => {
    return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
  };
  /**
  * `.json()` can render JSON as `Content-Type:application/json`.
  *
  * @see {@link https://hono.dev/docs/api/context#json}
  *
  * @example
  * ```ts
  * app.get('/api', (c) => {
  *   return c.json({ message: 'Hello!' })
  * })
  * ```
  */
  json = (object, arg, headers) => {
    return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
  };
  html = (html, arg, headers) => {
    const res = (html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers));
    return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
  };
  /**
  * `.redirect()` can Redirect, default status code is 302.
  *
  * @see {@link https://hono.dev/docs/api/context#redirect}
  *
  * @example
  * ```ts
  * app.get('/redirect', (c) => {
  *   return c.redirect('/')
  * })
  * app.get('/redirect-permanently', (c) => {
  *   return c.redirect('/', 301)
  * })
  * ```
  */
  redirect = (location, status) => {
    const locationString = String(location);
    this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
    return this.newResponse(null, status ?? 302);
  };
  /**
  * `.notFound()` can return the Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/context#notfound}
  *
  * @example
  * ```ts
  * app.get('/notfound', (c) => {
  *   return c.notFound()
  * })
  * ```
  */
  notFound = () => {
    this.#notFoundHandler ??= () => createResponseInstance();
    return this.#notFoundHandler(this);
  };
};

// node_modules/hono/dist/compose.js
var compose = (middleware, onError, onNotFound) => {
  return (context, next) => {
    let index = -1;
    return dispatch(0);
    async function dispatch(i) {
      if (i <= index) throw new Error("next() called multiple times");
      index = i;
      let res;
      let isError = false;
      let handler2;
      if (middleware[i]) {
        handler2 = middleware[i][0][0];
        context.req.routeIndex = i;
      } else handler2 = i === middleware.length && next || void 0;
      if (handler2) try {
        res = await handler2(context, () => dispatch(i + 1));
      } catch (err) {
        if (err instanceof Error && onError) {
          context.error = err;
          res = await onError(err, context);
          isError = true;
        } else throw err;
      }
      else if (context.finalized === false && onNotFound) res = await onNotFound(context);
      if (res && (context.finalized === false || isError)) context.res = res;
      return context;
    }
  };
};

// node_modules/hono/dist/helper/route/index.js
var matchedRoutes = (c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route);
var routePath = (c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "";

// node_modules/hono/dist/router.js
var METHODS = [
  "get",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "query"
];
var MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
var UnsupportedPathError = class extends Error {
};

// node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER = "__COMPOSED_HANDLER";

// node_modules/hono/dist/utils/mount.js
var countTrailingSlashes = (path) => {
  let index = path.length;
  while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
  return path.length - index;
};
var getPathPrefixLength = (c, pathPrefix, routePath2) => {
  if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
  const path = c.req.path;
  const matchResult = c.req[GET_MATCH_RESULT];
  const paramNames = /* @__PURE__ */ new Set();
  let length = 0;
  for (const part of splitRoutingPath(pathPrefix)) {
    if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
    const pattern = getPattern(part);
    if (pattern && pattern !== "*") {
      const name = pattern[1];
      if (paramNames.has(name)) throw new Error(`mount(): Duplicate path parameter "${name}" in "${routePath2}".`);
      paramNames.add(name);
    }
    if (pattern && pattern !== "*" && pattern[2] !== true) {
      const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
      length += value.length + 1;
    } else if (pattern || part.endsWith("*")) {
      const end = path.indexOf("/", length + 1);
      length = end === -1 ? path.length : end;
    } else length += part.length + 1;
  }
  return length;
};
var createMountedRequest = (c, pathPrefix, routePath2) => {
  if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
  const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
  const path = c.req.path.slice(prefixLength) || "/";
  if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawUrl = c.req.raw.url;
  if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
  const rawPathEnd = rawUrl.search(/[?#]/);
  const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
  if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
  const url = new URL(rawUrl);
  url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
  if (path.includes("%")) {
    let decoded;
    try {
      decoded = decodeURI(path);
    } catch {
    }
    if (decoded === void 0) {
      if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path) throw new HTTPException(400, { message: "Invalid mounted path" });
    }
  }
  return new Request(url, c.req.raw);
};

// node_modules/hono/dist/hono-base.js
var notFoundHandler = (c) => {
  return c.text("404 Not Found", 404);
};
var errorHandler = (err, c) => {
  if ("getResponse" in err) {
    const res = err.getResponse();
    return c.newResponse(res.body, res);
  }
  console.error(err);
  return c.text("Internal Server Error", 500);
};
var Hono = class Hono2 {
  get;
  post;
  put;
  delete;
  options;
  patch;
  query;
  all;
  on;
  use;
  router;
  getPath;
  _basePath = "/";
  #path = "/";
  routes = [];
  constructor(options = {}) {
    [...METHODS, "all"].forEach((method) => {
      this[method] = (args1, ...args) => {
        const methodName = method.toUpperCase();
        if (typeof args1 === "string") this.#path = args1;
        else this.#addRoute(methodName, this.#path, args1);
        args.forEach((handler2) => {
          this.#addRoute(methodName, this.#path, handler2);
        });
        return this;
      };
    });
    this.on = (method, path, ...handlers) => {
      for (const p of [path].flat()) {
        this.#path = p;
        for (const m of [method].flat()) {
          const methodName = m.toUpperCase();
          for (const handler2 of handlers) this.#addRoute(methodName, this.#path, handler2);
        }
      }
      return this;
    };
    this.use = (arg1, ...handlers) => {
      if (typeof arg1 === "string") this.#path = arg1;
      else {
        this.#path = "*";
        handlers.unshift(arg1);
      }
      handlers.forEach((handler2) => {
        this.#addRoute("ALL", this.#path, handler2);
      });
      return this;
    };
    const { strict, ...optionsWithoutStrict } = options;
    Object.assign(this, optionsWithoutStrict);
    this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
  }
  #clone() {
    const clone = new Hono2({
      router: this.router,
      getPath: this.getPath
    });
    clone.errorHandler = this.errorHandler;
    clone.#notFoundHandler = this.#notFoundHandler;
    clone.routes = this.routes;
    return clone;
  }
  #notFoundHandler = notFoundHandler;
  errorHandler = errorHandler;
  /**
  * `.route()` allows grouping other Hono instance in routes.
  *
  * @see {@link https://hono.dev/docs/api/routing#grouping}
  *
  * @param {string} path - base Path
  * @param {Hono} app - other Hono instance
  * @returns {Hono} routed Hono instance
  *
  * @example
  * ```ts
  * const app = new Hono()
  * const app2 = new Hono()
  *
  * app2.get("/user", (c) => c.text("user"))
  * app.route("/api", app2) // GET /api/user
  * ```
  */
  route(path, app) {
    const subApp = this.basePath(path);
    app.routes.map((r) => {
      let handler2;
      if (app.errorHandler === errorHandler) handler2 = r.handler;
      else {
        handler2 = async (c, next) => (await compose([], app.errorHandler)(c, () => r.handler(c, next))).res;
        handler2[COMPOSED_HANDLER] = r.handler;
      }
      subApp.#addRoute(r.method, r.path, handler2, r.basePath);
    });
    return this;
  }
  /**
  * `.basePath()` allows base paths to be specified.
  *
  * @see {@link https://hono.dev/docs/api/routing#base-path}
  *
  * @param {string} path - base Path
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * const api = new Hono().basePath('/api')
  * ```
  */
  basePath(path) {
    const subApp = this.#clone();
    subApp._basePath = mergePath(this._basePath, path);
    return subApp;
  }
  /**
  * `.onError()` handles an error and returns a customized Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#error-handling}
  *
  * @param {ErrorHandler} handler - request Handler for error
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.onError((err, c) => {
  *   console.error(`${err}`)
  *   return c.text('Custom Error Message', 500)
  * })
  * ```
  */
  onError = (handler2) => {
    this.errorHandler = handler2;
    return this;
  };
  /**
  * `.notFound()` allows you to customize a Not Found Response.
  *
  * @see {@link https://hono.dev/docs/api/hono#not-found}
  *
  * @param {NotFoundHandler} handler - request handler for not-found
  * @returns {Hono} changed Hono instance
  *
  * @example
  * ```ts
  * app.notFound((c) => {
  *   return c.text('Custom 404 Message', 404)
  * })
  * ```
  */
  notFound = (handler2) => {
    this.#notFoundHandler = handler2;
    return this;
  };
  /**
  * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
  *
  * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
  *
  * @see {@link https://hono.dev/docs/api/hono#mount}
  *
  * @param {string} path - base Path
  * @param {Function} applicationHandler - other Request Handler
  * @param {MountOptions} [options] - options of `.mount()`
  * @returns {Hono} mounted Hono instance
  * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
  * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
  *
  * @example
  * ```ts
  * import { Router as IttyRouter } from 'itty-router'
  * import { Hono } from 'hono'
  * // Create itty-router application
  * const ittyRouter = IttyRouter()
  * // GET /itty-router/hello
  * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
  *
  * const app = new Hono()
  * app.mount('/itty-router', ittyRouter.handle)
  * ```
  *
  * @example
  * ```ts
  * const app = new Hono()
  * // Send the request to another application without modification.
  * app.mount('/app', anotherApp, {
  *   replaceRequest: (req) => req,
  * })
  * ```
  */
  mount(path, applicationHandler, options) {
    let replaceRequest;
    let optionHandler;
    if (options) {
      if (typeof options === "function") optionHandler = options;
      else {
        optionHandler = options.optionHandler;
        if (options.replaceRequest === false) replaceRequest = (request) => request;
        else replaceRequest = options.replaceRequest;
      }
    }
    const getOptions = optionHandler ? (c) => {
      const options2 = optionHandler(c);
      return Array.isArray(options2) ? options2 : [options2];
    } : (c) => {
      let executionContext = void 0;
      try {
        executionContext = c.executionCtx;
      } catch {
      }
      return [c.env, executionContext];
    };
    const defaultReplaceRequest = (c) => {
      const mountedRoutePath = routePath(c);
      return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
    };
    const handler2 = async (c, next) => {
      const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
      if (res) return res;
      await next();
    };
    this.#addRoute("ALL", /(?:^|\/)\*$/.test(path) ? path : mergePath(path, "*"), handler2);
    return this;
  }
  #addRoute(method, path, handler2, baseRoutePath) {
    path = mergePath(this._basePath, path);
    const r = {
      basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
      path,
      method,
      handler: handler2
    };
    this.router.add(method, path, [handler2, r]);
    this.routes.push(r);
  }
  #handleError(err, c) {
    if (err instanceof Error) return this.errorHandler(err, c);
    throw err;
  }
  #dispatch(request, executionCtx, env, method) {
    if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
    const path = this.getPath(request, { env });
    const matchResult = this.router.match(method, path);
    const c = new Context(request, {
      path,
      matchResult,
      env,
      executionCtx,
      notFoundHandler: this.#notFoundHandler
    });
    if (matchResult[0].length === 1) {
      let res;
      try {
        res = matchResult[0][0][0][0](c, async () => {
          c.res = await this.#notFoundHandler(c);
        });
      } catch (err) {
        return this.#handleError(err, c);
      }
      return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
    }
    const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
    return (async () => {
      try {
        const context = await composed(c);
        if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
        return context.res;
      } catch (err) {
        return this.#handleError(err, c);
      }
    })();
  }
  /**
  * `.fetch()` will be entry point of your app.
  *
  * @see {@link https://hono.dev/docs/api/hono#fetch}
  *
  * @param {Request} request - request Object of request
  * @param {Env} env - env Object
  * @param {ExecutionContext} executionCtx - context of execution
  * @returns {Response | Promise<Response>} response of request
  *
  */
  fetch = (request, ...rest) => {
    return this.#dispatch(request, rest[1], rest[0], request.method);
  };
  /**
  * `.request()` is a useful method for testing.
  * You can pass a URL or pathname to send a GET request.
  * app will return a Response object.
  * ```ts
  * test('GET /hello is ok', async () => {
  *   const res = await app.request('/hello')
  *   expect(res.status).toBe(200)
  * })
  * ```
  * @see https://hono.dev/docs/api/hono#request
  */
  request = (input, requestInit, Env, executionCtx) => {
    if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
    input = input.toString();
    return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
  };
  /**
  * `.fire()` automatically adds a global fetch event listener.
  * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
  * @deprecated
  * Use `fire` from `hono/service-worker` instead.
  * ```ts
  * import { Hono } from 'hono'
  * import { fire } from 'hono/service-worker'
  *
  * const app = new Hono()
  * // ...
  * fire(app)
  * ```
  * @see https://hono.dev/docs/api/hono#fire
  * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
  * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
  */
  fire = () => {
    addEventListener("fetch", (event) => {
      event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
    });
  };
};

// node_modules/hono/dist/router/utils.js
var createNullObject = () => /* @__PURE__ */ Object.create(null);

// node_modules/hono/dist/router/reg-exp-router/matcher.js
var emptyParam = [];
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = ((method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  });
  this.match = match2;
  return match2(method, path);
}

// node_modules/hono/dist/router/reg-exp-router/node.js
var LABEL_REG_EXP_STR = "[^/]+";
var ONLY_WILDCARD_REG_EXP_STR = "[^]*";
var TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
var PATH_ERROR = /* @__PURE__ */ Symbol();
var regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
var Node = class Node2 {
  #index;
  #varIndex;
  #children = createNullObject();
  insert(tokens, index, paramMap, context, keys) {
    let node = this;
    for (let i = 0, len = tokens.length; i < len; i++) {
      const token = tokens[i];
      const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
        "",
        "",
        ONLY_WILDCARD_REG_EXP_STR
      ] : [
        "",
        "",
        LABEL_REG_EXP_STR
      ] : null : token === "/*" ? [
        "",
        "",
        TAIL_WILDCARD_REG_EXP_STR
      ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      let nextNode;
      if (pattern) {
        const name = pattern[1];
        let regexpStr = pattern[2] || "[^/]+";
        if (name && pattern[2]) {
          if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
          regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
          if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
          if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
        }
        keys.push(regexpStr);
        nextNode = node.#children[regexpStr];
        if (!nextNode) {
          if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
            for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          }
          nextNode = node.#children[regexpStr] = new Node2();
        }
        if (name !== "") {
          nextNode.#varIndex ??= context.varIndex++;
          paramMap.push([name, nextNode.#varIndex]);
        }
      } else {
        keys.push(token);
        nextNode = node.#children[token];
        if (!nextNode) {
          for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
          nextNode = node.#children[token] = new Node2();
        }
      }
      node = nextNode;
    }
    if (node.#index !== void 0) throw PATH_ERROR;
    node.#index = index;
  }
  buildRegExpStr() {
    const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
      const c = this.#children[k];
      const childStr = c.buildRegExpStr();
      return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
    }).filter(Boolean);
    if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
    if (strList.length === 0) return "";
    if (strList.length === 1) return strList[0];
    return "(?:" + strList.join("|") + ")";
  }
};

// node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie = class {
  #context = { varIndex: 0 };
  #root = new Node();
  #index = 0;
  paths = createNullObject();
  insert(path, isStatic) {
    const keys = [];
    if (isStatic) {
      this.#root.insert(path.split(""), -1, [], this.#context, keys);
      this.paths[path] = [
        -1,
        [],
        keys
      ];
      return;
    }
    const paramAssoc = [];
    const groups = [];
    let markedPath = path;
    for (let i = 0; ; ) {
      let replaced = false;
      markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
        const mark = `@\\${i}`;
        groups[i] = [mark, m];
        i++;
        replaced = true;
        return mark;
      });
      if (!replaced) break;
    }
    const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const [mark] = groups[i];
      for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
        tokens[j] = tokens[j].replace(mark, groups[i][1]);
        break;
      }
    }
    this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
    this.paths[path] = [
      this.#index++,
      paramAssoc,
      keys
    ];
  }
  buildRegExp() {
    let regexp = this.#root.buildRegExpStr();
    if (regexp === "") return [
      /^$/,
      [],
      []
    ];
    let captureIndex = 0;
    const indexReplacementMap = [];
    const paramReplacementMap = [];
    regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
      if (handlerIndex !== void 0) {
        indexReplacementMap[++captureIndex] = Number(handlerIndex);
        return "$()";
      }
      if (paramIndex !== void 0) {
        paramReplacementMap[Number(paramIndex)] = ++captureIndex;
        return "";
      }
      return "";
    });
    return [
      new RegExp(`^${regexp}`),
      indexReplacementMap,
      paramReplacementMap
    ];
  }
};

// node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
var RegExpRouter = class {
  name = "RegExpRouter";
  #handlers;
  #tries;
  constructor() {
    this.#handlers = { ["ALL"]: [] };
    this.#tries = { ["ALL"]: new Trie() };
  }
  #insertPath(method, path) {
    try {
      this.#tries[method].insert(path, !/\*|\/:/.test(path));
    } catch (e) {
      throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
    }
  }
  add(method, path, handler2) {
    const handlers = this.#handlers;
    if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    const tries = this.#tries;
    if (!handlers[method]) {
      tries[method] = new Trie();
      handlers[method] = [...handlers["ALL"]];
      for (const p in tries["ALL"].paths) this.#insertPath(method, p);
    }
    if (path === "/*") path = "*";
    const methods = method === "ALL" ? Object.keys(handlers) : [method];
    const paths = checkOptionalParameter(path) || [path];
    for (const path2 of paths) for (const m of methods) {
      if (!tries[m].paths[path2]) this.#insertPath(m, path2);
      handlers[m].push([handler2, path2]);
    }
  }
  match = match;
  buildAllMatchers() {
    const matchers = createNullObject();
    for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
    this.#handlers = this.#tries = void 0;
    return matchers;
  }
  #buildMatcher(method) {
    const handlers = this.#handlers[method];
    const trie = this.#tries[method];
    const staticMap = createNullObject();
    const handlerData = [];
    const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
    const own = createNullObject();
    const entries = handlers.map(([h, p], i) => {
      (own[p] ??= []).push(i);
      return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
        map[key] = paramReplacementMap[varIndex];
        return map;
      }, createNullObject())];
    });
    const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
    for (const path in trie.paths) {
      const [index, , keys] = trie.paths[path];
      const indexes = [...own[path]];
      for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
      const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
      if (index === -1) {
        const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
        staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
      } else handlerData[index] = data;
    }
    return [
      regexp,
      indexReplacementMap.map((i) => handlerData[i]),
      staticMap
    ];
  }
};

// node_modules/hono/dist/router/smart-router/router.js
var SmartRouter = class {
  name = "SmartRouter";
  #routers = [];
  #routes = [];
  constructor(init) {
    this.#routers = init.routers;
  }
  add(method, path, handler2) {
    if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
    this.#routes.push([
      method,
      path,
      handler2
    ]);
  }
  match(method, path) {
    if (!this.#routes) throw new Error("Fatal error");
    const routers = this.#routers;
    const routes = this.#routes;
    const len = routers.length;
    let i = 0;
    let res;
    for (; i < len; i++) {
      const router2 = routers[i];
      try {
        for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router2.add(...routes[i2]);
        res = router2.match(method, path);
      } catch (e) {
        if (e instanceof UnsupportedPathError) continue;
        throw e;
      }
      this.match = router2.match.bind(router2);
      this.#routers = [router2];
      this.#routes = void 0;
      break;
    }
    if (i === len) throw new Error("Fatal error");
    this.name = `SmartRouter + ${this.activeRouter.name}`;
    return res;
  }
  get activeRouter() {
    if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
    return this.#routers[0];
  }
};

// node_modules/hono/dist/router/trie-router/node.js
var emptyParams = createNullObject();
var order = 0;
var Node3 = class Node4 {
  #methods = [];
  #children = createNullObject();
  #patterns = [];
  #pattern;
  #params = emptyParams;
  insert(method, path, handler2) {
    let curNode = this;
    const parts = splitRoutingPath(path);
    const possibleKeys = /* @__PURE__ */ new Set();
    let i = 0;
    for (const p of parts) {
      const nextP = parts[++i];
      const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
      const isParam = Array.isArray(pattern);
      const key = isParam ? pattern[0] : pattern || p;
      const child = curNode.#children[key] ||= new Node4();
      if (pattern && !child.#pattern) {
        child.#pattern = pattern;
        curNode.#patterns.push(child);
      }
      curNode = child;
      if (isParam) possibleKeys.add(pattern[1]);
    }
    const methodMap = createNullObject();
    methodMap[method] = {
      handler: handler2,
      possibleKeys: [...possibleKeys],
      score: ++order
    };
    curNode.#methods.push(methodMap);
  }
  #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
    for (let i = 0, len = node.#methods.length; i < len; i++) {
      const m = node.#methods[i];
      const handlerSet = m[method] || m["ALL"];
      if (handlerSet) {
        handlerSet.params = createNullObject();
        handlerSets.push(handlerSet);
        for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
          const key = handlerSet.possibleKeys[i2];
          handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
        }
      }
    }
  }
  search(method, path) {
    const handlerSets = [];
    this.#params = emptyParams;
    let curNodes = [this];
    const parts = splitPath(path);
    const curNodesQueue = [];
    const len = parts.length;
    let partOffsets = null;
    for (let i = 0; i < len; i++) {
      const part = parts[i];
      const isLast = i === len - 1;
      const tempNodes = [];
      for (let j = 0, len2 = curNodes.length; j < len2; j++) {
        const node = curNodes[j];
        const nextNode = node.#children[part];
        if (nextNode) {
          nextNode.#params = node.#params;
          if (isLast) {
            if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
            this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
          } else tempNodes.push(nextNode);
        }
        for (const child of node.#patterns) {
          const pattern = child.#pattern;
          const params = node.#params === emptyParams ? {} : { ...node.#params };
          if (typeof pattern === "string") {
            if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
              this.#pushHandlerSets(handlerSets, child, method, node.#params);
              if (pattern === "*" && part !== "") {
                child.#params = params;
                tempNodes.push(child);
              }
            }
            continue;
          }
          const [, name, matcher] = pattern;
          if (!part && matcher === true) continue;
          if (matcher !== true) {
            if (!partOffsets) {
              partOffsets = [];
              let offset = path[0] === "/" ? 1 : 0;
              for (let p = 0; p < len; p++) {
                partOffsets[p] = offset;
                offset += parts[p].length + 1;
              }
            }
            const restPathString = path.slice(partOffsets[i]);
            const m = matcher.exec(restPathString);
            if (m) {
              if (!Object.hasOwn(params, name)) params[name] = m[0];
              this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
              if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
              for (const _ in child.#children) {
                child.#params = params;
                const componentCount = m[0].match(/\//g)?.length ?? 0;
                (curNodesQueue[componentCount] ||= []).push(child);
                break;
              }
              continue;
            }
          }
          if (matcher === true || matcher.test(part)) {
            if (!Object.hasOwn(params, name)) params[name] = part;
            if (isLast) {
              this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
              if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
            } else {
              child.#params = params;
              tempNodes.push(child);
            }
          }
        }
      }
      const shifted = curNodesQueue.shift();
      curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
    }
    if (handlerSets[1]) handlerSets.sort((a, b) => {
      return a.score - b.score;
    });
    return [handlerSets.map(({ handler: handler2, params }) => [handler2, params])];
  }
};

// node_modules/hono/dist/router/trie-router/router.js
var TrieRouter = class {
  name = "TrieRouter";
  #node = new Node3();
  add(method, path, handler2) {
    for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler2);
  }
  match(method, path) {
    return this.#node.search(method, path);
  }
};

// node_modules/hono/dist/hono.js
var Hono3 = class extends Hono {
  /**
  * Creates an instance of the Hono class.
  *
  * @param options - Optional configuration options for the Hono instance.
  */
  constructor(options = {}) {
    super(options);
    this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
  }
};

// node_modules/@vyla-entertainment/sdk/src/config.js
var SOURCES = [
  {
    key: "3eyedraven",
    label: "3eyedraven",
    sourceFile: "3eyedraven",
    proxyParam: "3er",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: false,
    cdnHeaders: [{
      pattern: /3eyedraven\.watch/i,
      headers: {
        Referer: "https://3eyedraven.watch/",
        Origin: "https://3eyedraven.watch"
      }
    }]
  },
  {
    key: "4movies",
    label: "4Movies",
    sourceFile: "4movies",
    proxyParam: "4m",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /4movie\.in|aapanel\.devcorp\.me/i,
      headers: {
        Referer: "https://4movie.in/",
        Origin: "https://4movie.in"
      }
    }]
  },
  {
    key: "123anime",
    label: "123Anime",
    sourceFile: "123anime",
    proxyParam: "a1",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: false,
    dedicated: true,
    cdnHeaders: [{
      pattern: /hlsx\d+cdn\.|burntburst\d+\.store|echovideo\.ru/i,
      headers: {
        Referer: "https://play2.echovideo.ru/",
        Origin: "https://play2.echovideo.ru"
      }
    }]
  },
  {
    key: "111477",
    label: "111477",
    sourceFile: "111477",
    proxyParam: "a11",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /111477\.xyz/i,
      headers: {
        Referer: "https://st.111477.xyz/",
        Origin: "https://st.111477.xyz"
      }
    }]
  },
  {
    key: "aether",
    label: "Aether",
    sourceFile: "aether",
    proxyParam: "aet",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /raccoonunbutteredbagel\.zip|1x2\.space|kaxate\.fun|mechanicalserenity\.xyz|reelvault\.click|visionaryfounderslab\.site|goldenkite\.top|aether\.ist/i,
      headers: {
        Referer: "https://aether.st/",
        Origin: "https://aether.st"
      }
    }]
  },
  {
    key: "allaboutmovies",
    label: "AllAboutMovies",
    sourceFile: "allaboutmovies",
    proxyParam: "aam",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /lorenzo-rapattoni-pc\.workers\.dev/i,
      headers: {
        Referer: "https://allaboutmovies.pages.dev/",
        Origin: "https://allaboutmovies.pages.dev"
      }
    }]
  },
  {
    key: "anizone",
    label: "AniZone",
    sourceFile: "anizone",
    proxyParam: "anz",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /anizone\.to/i,
      headers: {
        Referer: "https://anizone.to/",
        Origin: "https://anizone.to"
      }
    }]
  },
  {
    key: "anv",
    label: "ANV",
    sourceFile: "anv",
    proxyParam: "anv",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /anv\.to/i,
      headers: {
        Referer: "https://anv.to/",
        Origin: "https://anv.to"
      }
    }]
  },
  {
    key: "braflix",
    label: "Braflix",
    sourceFile: "braflix",
    proxyParam: "bf",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /braflix\.dev/i,
      headers: {
        Referer: "https://braflix.dev/",
        Origin: "https://braflix.dev"
      }
    }]
  },
  {
    key: "bingebang",
    label: "BingeBang",
    sourceFile: "bingebang",
    proxyParam: "bb",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /bingebang\.st/i,
      headers: {
        Referer: "https://bingebang.st/",
        Origin: "https://bingebang.st"
      }
    }]
  },
  {
    key: "castle",
    label: "Castle",
    sourceFile: "castle",
    proxyParam: "cst",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "chillflix",
    label: "ChillFlix",
    sourceFile: "chillflix",
    proxyParam: "cf",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /chillflix\.pw|chillflix\.lol|nextgencloudfabric\.com/i,
      headers: {
        Referer: "https://www.chillflix.pw/",
        Origin: "https://www.chillflix.pw"
      }
    }]
  },
  {
    key: "cinebros",
    label: "CineBros",
    sourceFile: "cinebros",
    proxyParam: "cb",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /cinebros\.net|medialink\.[a-z0-9-]+\.workers\.dev/i,
      headers: {
        Referer: "https://cinebros.net/",
        Origin: "https://cinebros.net"
      }
    }]
  },
  {
    key: "cinecat",
    label: "CineCat",
    sourceFile: "cinecat",
    proxyParam: "cc",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: false,
    dedicated: true,
    cdnHeaders: [{
      pattern: /zcdn3\.c3204a347-edge\.workers\.dev/i,
      headers: {
        Referer: "https://cinecat.eu/",
        Origin: "https://cinecat.eu"
      }
    }]
  },
  {
    key: "cinesrc",
    label: "CineSrc",
    sourceFile: "cinesrc",
    proxyParam: "cs",
    timeout: 35e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /cinesrc\.st/i,
      headers: {
        Referer: "https://cinesrc.st/",
        Origin: "https://cinesrc.st"
      }
    }]
  },
  {
    key: "cno",
    label: "Cno",
    sourceFile: "cno",
    proxyParam: "cno",
    timeout: 25e3,
    jitter: 300,
    retries: 1,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /cno\.to/i,
      headers: {
        Referer: "https://cno.to/",
        Origin: "https://cno.to"
      }
    }]
  },
  {
    key: "flaxmovies",
    label: "FlaxMovies",
    sourceFile: "flaxmovies",
    proxyParam: "fx",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /themoviebox\.uk|vidrock\.|orbitingdreams\.xyz|fastcloud\.live|deton444eik\.com/i,
      headers: {
        Referer: "https://themoviebox.uk/",
        Origin: "https://themoviebox.uk"
      }
    }]
  },
  {
    key: "fmovies4u",
    label: "Fmovies4U",
    sourceFile: "fmovies4u",
    proxyParam: "fm4u",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /fmfau\.com/i,
      headers: {
        Referer: "https://fmfau.com/",
        Origin: "https://fmfau.com"
      }
    }]
  },
  {
    key: "framextv",
    label: "FrameXTV",
    sourceFile: "framextv",
    proxyParam: "fxt",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /framextv\.cc|streamos\.top|workers\.dev|films365\.org/i,
      headers: {
        Referer: "https://framextv.cc/",
        Origin: "https://framextv.cc"
      }
    }]
  },
  {
    key: "fsonline",
    label: "FSOnline",
    sourceFile: "fsonline",
    proxyParam: "fo",
    timeout: 2e4,
    retries: 1,
    jitter: 0,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "hdhub",
    label: "HDHub",
    sourceFile: "hdhub",
    proxyParam: "hdh",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "hicine",
    label: "Hicine",
    sourceFile: "hicine",
    proxyParam: "hc",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "hexa",
    label: "Hexa",
    sourceFile: "hexa",
    proxyParam: "hx",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /hexa\.su|flixer\.su/i,
      headers: {
        Referer: "https://hexa.su/",
        Origin: "https://hexa.su"
      }
    }]
  },
  {
    key: "kickassanime",
    label: "KickAssAnime",
    sourceFile: "kickassanime",
    proxyParam: "kaa",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /krussdomi\.com/i,
      headers: {
        Referer: "https://kaa.lt/",
        Origin: "https://kaa.lt"
      }
    }]
  },
  {
    key: "hyper",
    label: "Hyper",
    sourceFile: "hyper",
    proxyParam: "hyp",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /hakunaymatata\.com/i,
      headers: {
        Referer: "https://mzfi.me/",
        Origin: "https://mzfi.me"
      }
    }]
  },
  {
    key: "kisskh",
    label: "KissKH",
    sourceFile: "kisskh",
    proxyParam: "kk",
    timeout: 3e4,
    jitter: 500,
    retries: 1,
    dedicated: true
  },
  {
    key: "lmscript",
    label: "LMScript",
    sourceFile: "lmscript",
    proxyParam: "lmsc",
    timeout: 2e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "lookmovie",
    label: "LookMovie",
    sourceFile: "lookmovie",
    proxyParam: "lm",
    timeout: 2e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    verifyHeaders: {
      "Accept-Language": "en-US,en;q=0.9"
    }
  },
  {
    key: "mapple",
    label: "Mapple",
    sourceFile: "mapple",
    proxyParam: "mp",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /mapple\.fun/i,
      headers: {
        Referer: "https://mapple.fun/",
        Origin: "https://mapple.fun"
      }
    }]
  },
  {
    key: "meowtv",
    label: "MeowTV",
    sourceFile: "meowtv",
    proxyParam: "mtv",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /meowtv\.ru/i,
      headers: {
        Referer: "https://meowtv.ru/",
        Origin: "https://meowtv.ru"
      }
    }]
  },
  {
    key: "movenerds",
    label: "MoverNerds",
    sourceFile: "movenerds",
    proxyParam: "mnr",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /movenerds\.space/i,
      headers: {
        Referer: "https://movenerds.space/",
        Origin: "https://movenerds.space"
      }
    }]
  },
  {
    key: "moviebox",
    label: "MovieBox",
    sourceFile: "moviebox",
    proxyParam: "mb",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /mzfi\.me|net79\.cc/i,
      headers: {
        Referer: "https://mzfi.me/"
      }
    }]
  },
  {
    key: "movienerds",
    label: "MovieNerds",
    sourceFile: "movienerds",
    proxyParam: "mvi",
    timeout: 35e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "movy",
    label: "Movy",
    sourceFile: "movy",
    proxyParam: "mv",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /wecollege\.net|movy\.sx|goldenkite\.top/i,
      headers: {
        Referer: "https://www.movy.sx/",
        Origin: "https://www.movy.sx"
      }
    }]
  },
  {
    key: "mynimeku",
    label: "Mynimeku",
    sourceFile: "mynimeku",
    proxyParam: "mnk",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "net79",
    label: "Net79",
    sourceFile: "net79",
    proxyParam: "n79",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "netplayz",
    label: "NetPlayz",
    sourceFile: "netplayz",
    proxyParam: "npz",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /fcxmb\.com|hscow\.com/i,
      headers: {
        Referer: "https://netplayz.icu/",
        Origin: "https://netplayz.icu"
      }
    }]
  },
  {
    key: "pengu",
    label: "Pengu",
    sourceFile: "pengu",
    proxyParam: "pg",
    timeout: 25e3,
    jitter: 500,
    retries: 1,
    multiUrl: true,
    disabled: false
  },
  {
    key: "purstream",
    sourceFile: "purstream",
    label: "Purstream",
    proxyParam: "ps",
    timeout: 2e4,
    jitter: 500,
    retries: 2,
    dedicated: true
  },
  {
    key: "rivestream",
    label: "RiveStream",
    sourceFile: "rivestream",
    proxyParam: "rs",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "streamrip",
    label: "Streamrip",
    sourceFile: "streamrip",
    proxyParam: "srip",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /streamrip\.fun/i,
      headers: {
        Referer: "https://streamrip.fun/",
        Origin: "https://streamrip.fun"
      }
    }]
  },
  {
    key: "subsl",
    label: "SubSL",
    sourceFile: "subsl",
    proxyParam: "sbl",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "taroflix",
    label: "TaroFlix",
    sourceFile: "taroflix",
    proxyParam: "tf",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /starkio\.cyou|taroflix\.net|workers\.dev/i,
      headers: {
        Referer: "https://taroflix.net/",
        Origin: "https://taroflix.net"
      }
    }]
  },
  {
    key: "tattooin",
    label: "Tattooin",
    sourceFile: "tattooin",
    proxyParam: "tt",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "streamaggregator",
    label: "StreamAggregator",
    sourceFile: "streamaggregator",
    proxyParam: "sa",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /streamaggregator\.in/i,
      headers: {
        Referer: "https://streamaggregator.in/",
        Origin: "https://streamaggregator.in"
      }
    }]
  },
  {
    key: "thugtv",
    label: "ThugTV",
    sourceFile: "thugtv",
    proxyParam: "tv",
    timeout: 3e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /thugtv\.online|fcxmb\.com|hscow\.com/i,
      headers: {
        Referer: "https://thugtv.online/",
        Origin: "https://thugtv.online"
      }
    }]
  },
  {
    key: "todaytvseries",
    label: "TodayTVSeries",
    sourceFile: "todaytvseries",
    proxyParam: "tts",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "torrentio",
    label: "Torrentio",
    sourceFile: "torrentio",
    proxyParam: "tio",
    timeout: 3e4,
    jitter: 500,
    retries: 1,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /torrentio\.to|fcxmb\.com/i,
      headers: {
        Referer: "https://stream.vidplay.to/",
        Origin: "https://stream.vidplay.to"
      }
    }]
  },
  {
    key: "trendimovies",
    label: "TrendiMovies",
    sourceFile: "trendimovies",
    proxyParam: "tm",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /trendimovies\.com|tgstream/i,
      headers: {
        Referer: "https://trendimovies.com/",
        Origin: "https://trendimovies.com"
      }
    }]
  },
  {
    key: "vidapi",
    label: "VidAPI",
    sourceFile: "vidapi",
    proxyParam: "va",
    timeout: 25e3,
    jitter: 500,
    retries: 1,
    multiUrl: true
  },
  {
    key: "vidbolt",
    label: "VidBolt",
    sourceFile: "vidbolt",
    proxyParam: "vb",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /rousav\.tech|vidbolt\.xyz/i,
      headers: {
        Referer: "https://vidbolt.xyz/",
        Origin: "https://vidbolt.xyz"
      }
    }]
  },
  {
    key: "vidcore",
    label: "VidCore",
    sourceFile: "vidcore",
    proxyParam: "vc",
    timeout: 35e3,
    jitter: 500,
    retries: 1,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /vidcore\.io/i,
      headers: {
        Referer: "https://vidcore.io/",
        Origin: "https://vidcore.io"
      }
    }]
  },
  {
    key: "vidfast",
    label: "VidFast",
    sourceFile: "vidfast",
    proxyParam: "vf",
    timeout: 35e3,
    jitter: 500,
    retries: 1,
    multiUrl: true,
    dedicated: true,
    cdnHeaders: [{
      pattern: /vidfast\.vc/i,
      headers: {
        Referer: "https://vidfast.vc/",
        Origin: "https://vidfast.vc"
      }
    }]
  },
  {
    key: "vidflix",
    label: "VidFlix",
    sourceFile: "vidflix",
    proxyParam: "vfl",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /vidflix\.club|followguchimany\.workers\.dev|hakunaymatata\.com|claritybusinessacademy\.site|fcxmb\.com/i,
      headers: {
        Referer: "https://player.vidflix.club/",
        Origin: "https://player.vidflix.club"
      }
    }]
  },
  {
    key: "vidlink",
    label: "Vidlink",
    sourceFile: "vidlink",
    proxyParam: "vl",
    timeout: 2e4,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "vidlux",
    label: "VidLux",
    sourceFile: "vidlux",
    proxyParam: "vlx",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /vidlux\.xyz/i,
      headers: {
        Referer: "https://vidlux.xyz/",
        Origin: "https://vidlux.xyz"
      }
    }]
  },
  {
    key: "vidly",
    label: "Vidly",
    sourceFile: "vidly",
    proxyParam: "vdly",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /rousav\.tech|hakunaymatata\.com|johndoesdmc\.workers\.dev|vidly\.pro/i,
      headers: {
        Referer: "https://vidly.pro/",
        Origin: "https://vidly.pro"
      }
    }]
  },
  {
    key: "vidora",
    label: "Vidora",
    sourceFile: "vidora",
    proxyParam: "vd",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /vidoraplayer\.duckdns\.org/i,
      headers: {
        Referer: "https://vidoraplayer.duckdns.org/",
        Origin: "https://vidoraplayer.duckdns.org"
      }
    }]
  },
  {
    key: "vidspark",
    label: "VidSpark",
    sourceFile: "vidspark",
    proxyParam: "vsp",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /vidspark\.to|paretocdn\.site|netrocdn\.site/i,
      headers: {
        Referer: "https://vidspark.to/",
        Origin: "https://vidspark.to"
      }
    }]
  },
  {
    key: "vidup",
    label: "VidUp",
    sourceFile: "vidup",
    proxyParam: "vu",
    timeout: 35e3,
    jitter: 500,
    retries: 1,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "vidvault",
    label: "VidVault",
    sourceFile: "vidvault",
    proxyParam: "vv",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    dedicated: true
  },
  {
    key: "vidy",
    label: "Vidy",
    sourceFile: "vidy",
    proxyParam: "vy",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /wecollege\.net|vidy\.st/i,
      headers: {
        Referer: "https://www.vidy.st/",
        Origin: "https://www.vidy.st"
      }
    }]
  },
  {
    key: "vidzee",
    label: "VidZee",
    sourceFile: "vidzee",
    proxyParam: "vz",
    timeout: 2e4,
    sourcesTimeout: 1e4,
    jitter: 400,
    retries: 3,
    dedicated: true,
    verifyHeaders: {
      Accept: "/",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://player.vidzee.wtf",
      Origin: "https://player.vidzee.wtf"
    }
  },
  {
    key: "vixsrc",
    label: "VixSrc",
    sourceFile: "vixsrc",
    proxyParam: "vx",
    timeout: 35e3,
    jitter: 0,
    retries: 2,
    multiUrl: false,
    dedicated: true,
    verifyHeaders: {
      Accept: "application/json, text/javascript, /; q=0.01",
      "Accept-Language": "en-US,en;q=0.9",
      Referer: "https://vixsrc.to/",
      Origin: "https://vixsrc.to"
    }
  },
  {
    key: "watchout",
    label: "Watchout",
    sourceFile: "watchout",
    proxyParam: "wo",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "willow",
    label: "Willow",
    sourceFile: "willow",
    proxyParam: "wl",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /hscow\.com|downloadwella\.com|willowmovies\.com/i,
      headers: {
        Referer: "https://willowmovies.com/",
        Origin: "https://willowmovies.com"
      }
    }]
  },
  {
    key: "xdownloader",
    label: "XDownloader",
    sourceFile: "xdownloader",
    proxyParam: "xd",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /films365\.org/i,
      headers: {
        Referer: "https://www.films365.org/",
        Origin: "https://www.films365.org"
      }
    }]
  },
  {
    key: "yapgrid",
    label: "YapGrid",
    sourceFile: "yapgrid",
    proxyParam: "yap",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true,
    cdnHeaders: [{
      pattern: /yapgrid\.com|embedwave\.cc/i,
      headers: {
        Referer: "https://yapgrid.com/",
        Origin: "https://yapgrid.com"
      }
    }]
  },
  {
    key: "yastream",
    label: "YaStream",
    sourceFile: "yastream",
    proxyParam: "ya",
    timeout: 25e3,
    jitter: 500,
    retries: 2,
    multiUrl: true
  },
  {
    key: "youplex",
    label: "YouPlex",
    sourceFile: "youplex",
    proxyParam: "ypx",
    timeout: 3e4,
    jitter: 500,
    retries: 1,
    multiUrl: true
  }
];
var SOURCE_MAP = Object.fromEntries(SOURCES.map((s) => [s.key, s]));
var DEDICATED_SOURCES = SOURCES.filter((s) => s.dedicated);
var AGGREGATOR_SOURCES = SOURCES.filter((s) => !s.dedicated);
var config_default = SOURCES;

// node_modules/@vyla-entertainment/sdk/src/embed_config.js
var EMBEDS = [
  {
    key: "cinezo",
    label: "Cinezo",
    movie: "https://player.cinezo.live/embed/movie/{id}",
    tv: "https://player.cinezo.live/embed/tv/{id}/{s}/{e}",
    ads: false
  },
  {
    key: "cinesrc",
    label: "CineSrc",
    movie: "https://cinesrc.st/embed/movie/{id}",
    tv: "https://cinesrc.st/embed/tv/{id}?s={s}&e={e}",
    ads: false
  },
  {
    key: "flaxmovies",
    label: "FlaxMovies",
    movie: "https://flaxmovies.xyz/embed/movie/{id}",
    tv: "https://flaxmovies.xyz/embed/tv/{id}/{s}/{e}",
    ads: false
  },
  {
    key: "nxsha",
    label: "nxsha",
    movie: "https://nxsha.space/embed/movie/{id}?lang=hi&sub=en&disable_app_ad=true&server=MhPly-[Multi-Lang]",
    tv: "https://nxsha.space/embed/tv/{id}/{s}/{e}?lang=hi&sub=en&disable_app_ad=true&server=MhPly-[Multi-Lang]",
    ads: false
  },
  {
    key: "vidbolt",
    label: "VidBolt",
    movie: "https://vidbolt.xyz/embed/movie/{id}",
    tv: "https://vidbolt.xyz/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidfast",
    label: "VidFast",
    movie: "https://vidfast.vc/movie/{id}",
    tv: "https://vidfast.vc/tv/{id}/{s}/{e}"
  },
  {
    key: "vidlink",
    label: "VidLink",
    movie: "https://vidlink.pro/movie/{id}",
    tv: "https://vidlink.pro/tv/{id}/{s}/{e}"
  },
  {
    key: "vidcore",
    label: "VidCore",
    movie: "https://vidcore.io/movie/{id}",
    tv: "https://vidcore.io/tv/{id}/{s}/{e}"
  },
  {
    key: "vidup",
    label: "VidUp",
    movie: "https://vidup.to/movie/{id}",
    tv: "https://vidup.to/tv/{id}/{s}/{e}"
  },
  {
    key: "vidy",
    label: "Vidy",
    movie: "https://www.vidy.st/movie/{id}",
    tv: "https://www.vidy.st/tv/{id}/{s}/{e}"
  },
  {
    key: "vixsrc",
    label: "VixSrc",
    movie: "https://vixsrc.to/movie/{id}",
    tv: "https://vixsrc.to/tv/{id}/{s}/{e}"
  },
  {
    key: "vidzee",
    label: "VidZee",
    movie: "https://player.vidzee.wtf/embed/movie/{id}",
    tv: "https://player.vidzee.wtf/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidnest",
    label: "VidNest",
    movie: "https://vidnest.fun/movie/{id}",
    tv: "https://vidnest.fun/tv/{id}/{s}/{e}"
  },
  {
    key: "vidrock",
    label: "VidRock",
    movie: "https://vidrock.net/movie/{id}",
    tv: "https://vidrock.net/tv/{id}/{s}/{e}"
  },
  {
    key: "vidbinge",
    label: "VidBinge",
    movie: "https://vidbinge.dev/embed/movie/{id}",
    tv: "https://vidbinge.dev/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "videm",
    label: "Videm",
    movie: "https://videm.cc/embed/movie/{id}",
    tv: "https://videm.cc/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "viduki",
    label: "Viduki",
    movie: "https://www.viduki.net/1/movie/{id}",
    tv: "https://www.viduki.net/1/tv/{id}/{s}/{e}"
  },
  {
    key: "mapple",
    label: "Mapple",
    movie: "https://mapple.fun/watch/movie/{id}",
    tv: "https://mapple.fun/watch/tv/{id}-{s}-{e}"
  },
  {
    key: "smashystream",
    label: "SmashyStream",
    movie: "https://player.smashy.stream/movie/{id}",
    tv: "https://player.smashy.stream/tv/{id}?s={s}&e={e}"
  },
  {
    key: "111movies",
    label: "111Movies",
    movie: "https://111movies.com/movie/{id}",
    tv: "https://111movies.com/tv/{id}/{s}/{e}"
  },
  {
    key: "primesrc",
    label: "PrimeSrc",
    movie: "https://primesrc.me/embed/movie?tmdb={id}",
    tv: "https://primesrc.me/embed/tv?tmdb={id}&season={s}&episode={e}"
  },
  {
    key: "multiembed",
    label: "MultiEmbed",
    movie: "https://multiembed.mov/?video_id={id}&tmdb=1",
    tv: "https://multiembed.mov/?video_id={id}&tmdb=1&s={s}&e={e}"
  },
  {
    key: "superembed",
    label: "SuperEmbed",
    movie: "https://superembed.stream/movie?tmdb=1&id={id}",
    tv: "https://superembed.stream/tv?tmdb=1&id={id}&season={s}&episode={e}"
  },
  {
    key: "autoembed_co",
    label: "AutoEmbed CO",
    movie: "https://autoembed.co/movie/tmdb/{id}",
    tv: "https://autoembed.co/tv/tmdb/{id}-{s}-{e}"
  },
  {
    key: "embed_su",
    label: "Embed.su",
    movie: "https://embed.su/embed/movie/{id}",
    tv: "https://embed.su/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "two_embed",
    label: "2Embed",
    movie: "https://www.2embed.cc/embed/{id}",
    tv: "https://www.2embed.cc/embedtv/{id}&s={s}&e={e}"
  },
  {
    key: "embedmaster",
    label: "EmbedMaster",
    movie: "https://embedmaster.link/py4vltalbjyhkaae/movie/{id}",
    tv: "https://embedmaster.link/py4vltalbjyhkaae/tv/{id}/{s}/{e}"
  },
  {
    key: "embedheaven",
    label: "EmbedHeaven",
    movie: "https://player.embedheaven.st/movie/{id}",
    tv: "https://player.embedheaven.st/tv/{id}/{s}/{e}"
  },
  {
    key: "embed_api",
    label: "EmbedAPI",
    movie: "https://watch.embed-api.stream/embed/movie/{id}",
    tv: "https://watch.embed-api.stream/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_me",
    label: "VidSrc.me",
    movie: "https://vidsrc.me/embed/movie/{id}",
    tv: "https://vidsrc.me/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_to",
    label: "VidSrc.to",
    movie: "https://vidsrc.to/embed/movie/{id}",
    tv: "https://vidsrc.to/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_embed",
    label: "VidSrc Embed",
    movie: "https://vidsrc-embed.ru/embed/movie/{id}",
    tv: "https://vidsrc-embed.ru/embed/tv/{id}-{s}-{e}"
  },
  {
    key: "vidsrc_pro",
    label: "VidSrc Pro",
    movie: "https://vidsrc.pro/embed/movie/{id}",
    tv: "https://vidsrc.pro/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_rip",
    label: "VidSrc RIP",
    movie: "https://vidsrc.rip/embed/movie/{id}",
    tv: "https://vidsrc.rip/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_net",
    label: "VidSrc Net",
    movie: "https://vidsrc.net/embed/movie/{id}",
    tv: "https://vidsrc.net/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_pm",
    label: "VidSrc PM",
    movie: "https://vidsrc.pm/embed/movie/{id}",
    tv: "https://vidsrc.pm/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vidsrc_su",
    label: "VidSrc.su",
    movie: "https://vidsrc.su/movie/{id}",
    tv: "https://vidsrc.su/tv/{id}/{s}/{e}"
  },
  {
    key: "nontongo",
    label: "NontonGo",
    movie: "https://www.nontongo.win/embed/movie/{id}",
    tv: "https://www.nontongo.win/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "cinejoy",
    label: "CineJoy",
    movie: "https://cinejoy.pk/watch/movie/{id}",
    tv: "https://cinejoy.pk/watch/tv/{id}/{s}/{e}"
  },
  {
    key: "filmu",
    label: "Filmu",
    movie: "https://embed.filmu.in/movie/{id}",
    tv: "https://embed.filmu.in/tv/{id}/{s}/{e}"
  },
  {
    key: "vaplayer",
    label: "VAPlayer",
    movie: "https://vaplayer.ru/embed/movie/{id}",
    tv: "https://vaplayer.ru/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "vares",
    label: "Vares",
    movie: "https://vares.app/movie/{id}",
    tv: "https://vares.app/tv/{id}/{s}/{e}"
  },
  {
    key: "xpass",
    label: "XPass",
    movie: "https://play.xpass.top/e/movie/{id}",
    tv: "https://play.xpass.top/e/tv/{id}/{s}/{e}"
  },
  {
    key: "vsembed",
    label: "VSEmbed",
    movie: "https://vsembed.ru/embed/movie/{id}",
    tv: "https://vsembed.ru/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "atlantic",
    label: "Atlantic",
    movie: "https://atlantic.st/embed/movie/{id}",
    tv: "https://atlantic.st/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "cinemaos",
    label: "CinemaOS",
    movie: "https://cinemaos.tech/player/{id}",
    tv: "https://cinemaos.tech/player/{id}/{s}/{e}"
  },
  {
    key: "screenscape",
    label: "Screenscape",
    movie: "https://screenscape.me/embed?tmdb={id}&type=movie",
    tv: "https://screenscape.me/embed?tmdb={id}&type=tv&s={s}&e={e}"
  },
  {
    key: "stellar",
    label: "Stellar",
    movie: "https://stellar.rip/en/watch/embed/movie/{id}",
    tv: "https://stellar.rip/en/watch/embed/tv/{id}/{s}/{e}"
  },
  {
    key: "youplex",
    label: "Youplex",
    movie: "https://youplex.site/embed/movie/{id}#live-player",
    tv: "https://youplex.site/embed/tv/{id}/{s}/{e}#live-player"
  },
  {
    key: "spencer",
    label: "Spencer",
    movie: "https://spencerdevs.xyz/movie/{id}",
    tv: "https://spencerdevs.xyz/tv/{id}/{s}/{e}"
  },
  {
    key: "peachify",
    label: "Peachify",
    movie: "https://peachify.top/embed/movie/{id}",
    tv: "https://peachify.top/embed/tv/{id}/{s}/{e}"
  }
];
var EMBED_MAP = Object.fromEntries(EMBEDS.map((e) => [e.key, e]));
var embed_config_default = EMBEDS;

// node_modules/@vyla-entertainment/sdk/src/downloads/downloads.js
async function fetchDownloads(sdkOrId, idOrS = null, sOrE = null, maybeE = null) {
  let sdk2 = null;
  let id = sdkOrId;
  let s = idOrS;
  let e = sOrE;
  if (sdkOrId && typeof sdkOrId === "object" && typeof sdkOrId.getStream === "function") {
    sdk2 = sdkOrId;
    id = idOrS;
    s = sOrE;
    e = maybeE;
  }
  if (!sdk2 || !id) return [];
  const activeSources = config_default.filter((cfg) => !cfg.disabled && cfg.skipProxy);
  const seenUrls = /* @__PURE__ */ new Set();
  const downloads = [];
  await Promise.allSettled(
    activeSources.map(async (cfg) => {
      try {
        const res = await sdk2.getStream(cfg.key, id, s, e);
        if (!res) return;
        const items = Array.isArray(res.allUrls) && res.allUrls.length > 0 ? res.allUrls : res.url ? [{ url: res.url, label: cfg.label }] : [];
        for (const item of items) {
          if (!item?.url || typeof item.url !== "string") continue;
          const url = item.url.trim();
          if (!url.startsWith("http") || url.includes(".m3u8")) continue;
          if (!/\.mp4(\?|$)/i.test(url)) continue;
          if (seenUrls.has(url)) continue;
          seenUrls.add(url);
          downloads.push({
            source: cfg.key,
            label: item.label || cfg.label,
            url
          });
        }
      } catch {
      }
    })
  );
  return downloads;
}

// node_modules/@vyla-entertainment/sdk/src/health.js
var MOVIE_PROBE_ID = "936075";
var TV_PROBE_ID = "37854";
var TV_PROBE_SEASON = "1";
var TV_PROBE_EPISODE = "1";
var withTimeout = (promise, ms) => Promise.race([
  promise,
  new Promise((resolve) => setTimeout(() => resolve(null), ms))
]);
async function withRetry(fn, attempts = 2, delay = 300) {
  for (let i = 0; i < attempts; i++) {
    try {
      const result = await fn();
      if (result != null) return result;
    } catch (err) {
      if (i === attempts - 1) throw err;
      await new Promise(
        (resolve) => setTimeout(resolve, delay + Math.random() * delay * 0.5)
      );
    }
  }
  return null;
}
function hasStream(result) {
  const urls = [
    result?.url,
    ...(result?.allUrls || []).map((item) => item?.url)
  ];
  return urls.some(
    (url) => typeof url === "string" && url.startsWith("http")
  );
}
async function probeSource(sdk2, cfg, mod) {
  const audio = /dub$/.test(cfg.key) ? "dub" : "sub";
  const start = Date.now();
  const test = async (id, s = null, e = null) => {
    const streamArgs = {
      id,
      s,
      e,
      clientIP: null,
      absoluteBase: null,
      audio,
      sdk: sdk2,
      config: cfg
    };
    const result = await withTimeout(
      withRetry(
        () => mod.getStream(streamArgs),
        cfg.retries,
        300
      ),
      cfg.timeout
    );
    return hasStream(result);
  };
  const [movie, tv] = await Promise.all([
    test(MOVIE_PROBE_ID),
    test(TV_PROBE_ID, TV_PROBE_SEASON, TV_PROBE_EPISODE)
  ]);
  return {
    ok: movie || tv,
    movie,
    tv,
    ms: Date.now() - start
  };
}

// node_modules/@vyla-entertainment/sdk/src/subtitles.js
init_helpers();
var SUBTITLE_BASES = [
  "https://sub.vdrk.site/v1",
  "https://sub.vdrk.site/v2",
  "https://opensubtitles-v3.strem.io"
];
async function fetchSubtitles(paths = []) {
  try {
    const results = await Promise.all(
      paths.map(async ({ base, path }) => {
        try {
          const res = await fetch(`${base}${path}`, {
            headers: { "User-Agent": getUA() },
            signal: AbortSignal.timeout(6e3)
          });
          if (!res.ok) {
            res.body?.cancel();
            return [];
          }
          const data = await res.json();
          if (base.includes("/v2")) {
            return Array.isArray(data) ? data.map((x) => ({
              label: x.label,
              file: x.file || x.url,
              type: "vtt",
              source: "v2"
            })) : [];
          }
          if (base.includes("opensubtitles-v3.strem.io")) {
            if (!Array.isArray(data?.subtitles)) return [];
            return data.subtitles.map((sub) => {
              if (!sub?.url) return null;
              const isSrt = sub.url.toLowerCase().endsWith(".srt");
              return {
                label: sub.lang ? sub.lang.toUpperCase() : "OpenSubtitles",
                file: sub.url,
                type: isSrt ? "srt" : "vtt",
                source: "opensubtitles"
              };
            }).filter(Boolean);
          }
          const v1 = Array.isArray(data) ? data : [];
          return v1.map((x) => ({
            label: x.label,
            file: x.file || x.url,
            type: "vtt",
            source: "v1"
          }));
        } catch {
          return [];
        }
      })
    );
    return results.flat();
  } catch {
    return [];
  }
}
async function getSubPathsMovie(id) {
  const imdbId = await resolveImdbId(id, false);
  return [
    { base: SUBTITLE_BASES[0], path: `/movie/${id}` },
    { base: SUBTITLE_BASES[1], path: `/movie/${id}` },
    { base: SUBTITLE_BASES[2], path: `/subtitles/movie/${imdbId}.json` }
  ];
}
async function getSubPathsTv(id, season, episode) {
  const imdbId = await resolveImdbId(id, true);
  return [
    { base: SUBTITLE_BASES[0], path: `/tv/${id}/${season}/${episode}` },
    { base: SUBTITLE_BASES[1], path: `/tv/${id}/${season}/${episode}` },
    { base: SUBTITLE_BASES[2], path: `/subtitles/series/${imdbId}:${season}:${episode}.json` }
  ];
}

// node_modules/@vyla-entertainment/sdk/src/sdk.js
init_helpers();

// import("./sources/**/*.js") in node_modules/@vyla-entertainment/sdk/src/sdk.js
var globImport_sources_js = __glob({
  "./sources/111477.js": () => Promise.resolve().then(() => (init__(), __exports)),
  "./sources/123anime.js": () => Promise.resolve().then(() => (init_anime(), anime_exports)),
  "./sources/3eyedraven.js": () => Promise.resolve().then(() => (init_eyedraven(), eyedraven_exports)),
  "./sources/4movies.js": () => Promise.resolve().then(() => (init_movies(), movies_exports)),
  "./sources/aether.js": () => Promise.resolve().then(() => (init_aether(), aether_exports)),
  "./sources/allaboutmovies.js": () => Promise.resolve().then(() => (init_allaboutmovies(), allaboutmovies_exports)),
  "./sources/anizone.js": () => Promise.resolve().then(() => (init_anizone(), anizone_exports)),
  "./sources/anv.js": () => Promise.resolve().then(() => (init_anv(), anv_exports)),
  "./sources/bingebang.js": () => Promise.resolve().then(() => (init_bingebang(), bingebang_exports)),
  "./sources/braflix.js": () => Promise.resolve().then(() => (init_braflix(), braflix_exports)),
  "./sources/castle.js": () => Promise.resolve().then(() => (init_castle(), castle_exports)),
  "./sources/chillflix.js": () => Promise.resolve().then(() => (init_chillflix(), chillflix_exports)),
  "./sources/cinebros.js": () => Promise.resolve().then(() => (init_cinebros(), cinebros_exports)),
  "./sources/cinecat.js": () => Promise.resolve().then(() => (init_cinecat(), cinecat_exports)),
  "./sources/cinesrc.js": () => Promise.resolve().then(() => (init_cinesrc(), cinesrc_exports)),
  "./sources/cno.js": () => Promise.resolve().then(() => (init_cno(), cno_exports)),
  "./sources/flaxmovies.js": () => Promise.resolve().then(() => (init_flaxmovies(), flaxmovies_exports)),
  "./sources/fmovies4u.js": () => Promise.resolve().then(() => (init_fmovies4u(), fmovies4u_exports)),
  "./sources/framextv.js": () => Promise.resolve().then(() => (init_framextv(), framextv_exports)),
  "./sources/fsonline.js": () => Promise.resolve().then(() => (init_fsonline(), fsonline_exports)),
  "./sources/hdhub.js": () => Promise.resolve().then(() => (init_hdhub(), hdhub_exports)),
  "./sources/hexa.js": () => Promise.resolve().then(() => (init_hexa(), hexa_exports)),
  "./sources/hicine.js": () => Promise.resolve().then(() => (init_hicine(), hicine_exports)),
  "./sources/hyper.js": () => Promise.resolve().then(() => (init_hyper(), hyper_exports)),
  "./sources/kickassanime.js": () => Promise.resolve().then(() => (init_kickassanime(), kickassanime_exports)),
  "./sources/kisskh.js": () => Promise.resolve().then(() => (init_kisskh(), kisskh_exports)),
  "./sources/lmscript.js": () => Promise.resolve().then(() => (init_lmscript(), lmscript_exports)),
  "./sources/lookmovie.js": () => Promise.resolve().then(() => (init_lookmovie(), lookmovie_exports)),
  "./sources/mapple.js": () => Promise.resolve().then(() => (init_mapple(), mapple_exports)),
  "./sources/meowtv.js": () => Promise.resolve().then(() => (init_meowtv(), meowtv_exports)),
  "./sources/movenerds.js": () => Promise.resolve().then(() => (init_movenerds(), movenerds_exports)),
  "./sources/moviebox.js": () => Promise.resolve().then(() => (init_moviebox(), moviebox_exports)),
  "./sources/movienerds.js": () => Promise.resolve().then(() => (init_movienerds(), movienerds_exports)),
  "./sources/movy.js": () => Promise.resolve().then(() => (init_movy(), movy_exports)),
  "./sources/mynimeku.js": () => Promise.resolve().then(() => (init_mynimeku(), mynimeku_exports)),
  "./sources/net79.js": () => Promise.resolve().then(() => (init_net79(), net79_exports)),
  "./sources/netplayz.js": () => Promise.resolve().then(() => (init_netplayz(), netplayz_exports)),
  "./sources/peestream.js": () => Promise.resolve().then(() => (init_peestream(), peestream_exports)),
  "./sources/pengu.js": () => Promise.resolve().then(() => (init_pengu(), pengu_exports)),
  "./sources/purstream.js": () => Promise.resolve().then(() => (init_purstream(), purstream_exports)),
  "./sources/rivestream.js": () => Promise.resolve().then(() => (init_rivestream(), rivestream_exports)),
  "./sources/streamaggregator.js": () => Promise.resolve().then(() => (init_streamaggregator(), streamaggregator_exports)),
  "./sources/streamrip.js": () => Promise.resolve().then(() => (init_streamrip(), streamrip_exports)),
  "./sources/subsl.js": () => Promise.resolve().then(() => (init_subsl(), subsl_exports)),
  "./sources/taroflix.js": () => Promise.resolve().then(() => (init_taroflix(), taroflix_exports)),
  "./sources/tattooin.js": () => Promise.resolve().then(() => (init_tattooin(), tattooin_exports)),
  "./sources/thugtv.js": () => Promise.resolve().then(() => (init_thugtv(), thugtv_exports)),
  "./sources/todaytvseries.js": () => Promise.resolve().then(() => (init_todaytvseries(), todaytvseries_exports)),
  "./sources/torrentio.js": () => Promise.resolve().then(() => (init_torrentio(), torrentio_exports)),
  "./sources/trendimovies.js": () => Promise.resolve().then(() => (init_trendimovies(), trendimovies_exports)),
  "./sources/vidapi.js": () => Promise.resolve().then(() => (init_vidapi(), vidapi_exports)),
  "./sources/vidbolt.js": () => Promise.resolve().then(() => (init_vidbolt(), vidbolt_exports)),
  "./sources/vidcore.js": () => Promise.resolve().then(() => (init_vidcore(), vidcore_exports)),
  "./sources/vidfast.js": () => Promise.resolve().then(() => (init_vidfast(), vidfast_exports)),
  "./sources/vidflix.js": () => Promise.resolve().then(() => (init_vidflix(), vidflix_exports)),
  "./sources/vidlink.js": () => Promise.resolve().then(() => (init_vidlink(), vidlink_exports)),
  "./sources/vidlux.js": () => Promise.resolve().then(() => (init_vidlux(), vidlux_exports)),
  "./sources/vidly.js": () => Promise.resolve().then(() => (init_vidly(), vidly_exports)),
  "./sources/vidora.js": () => Promise.resolve().then(() => (init_vidora(), vidora_exports)),
  "./sources/vidspark.js": () => Promise.resolve().then(() => (init_vidspark(), vidspark_exports)),
  "./sources/vidup.js": () => Promise.resolve().then(() => (init_vidup(), vidup_exports)),
  "./sources/vidvault.js": () => Promise.resolve().then(() => (init_vidvault(), vidvault_exports)),
  "./sources/vidy.js": () => Promise.resolve().then(() => (init_vidy(), vidy_exports)),
  "./sources/vidzee.js": () => Promise.resolve().then(() => (init_vidzee(), vidzee_exports)),
  "./sources/vixsrc.js": () => Promise.resolve().then(() => (init_vixsrc(), vixsrc_exports)),
  "./sources/watchout.js": () => Promise.resolve().then(() => (init_watchout(), watchout_exports)),
  "./sources/willow.js": () => Promise.resolve().then(() => (init_willow(), willow_exports)),
  "./sources/xdownloader.js": () => Promise.resolve().then(() => (init_xdownloader(), xdownloader_exports)),
  "./sources/yapgrid.js": () => Promise.resolve().then(() => (init_yapgrid(), yapgrid_exports)),
  "./sources/yastream.js": () => Promise.resolve().then(() => (init_yastream(), yastream_exports)),
  "./sources/youplex.js": () => Promise.resolve().then(() => (init_youplex(), youplex_exports))
});

// node_modules/@vyla-entertainment/sdk/src/sdk.js
var ACTIVE_SOURCES = config_default.filter((cfg) => !cfg.disabled);
var SOURCE_MODULES = Object.fromEntries(
  await Promise.all(ACTIVE_SOURCES.map(async (cfg) => [cfg.key, await globImport_sources_js(`./sources/${cfg.sourceFile}.js`)]))
);
var VylaSDK = class {
  tmdbApiKey = null;
  penguManifest = null;
  constructor({ tmdbApiKey, penguManifest } = {}) {
    this.tmdbApiKey = tmdbApiKey || null;
    this.penguManifest = penguManifest || null;
  }
  getSources(excludeDisabled = false, dedicated = null) {
    let list = config_default;
    if (dedicated === true) {
      list = DEDICATED_SOURCES;
    } else if (dedicated === false) {
      list = AGGREGATOR_SOURCES;
    }
    if (excludeDisabled) {
      return list.filter((cfg) => !cfg.disabled);
    }
    return list;
  }
  getEmbeds({ ads = null } = {}) {
    if (typeof ads === "boolean") {
      return embed_config_default.filter((cfg) => cfg.ads === ads);
    }
    return embed_config_default;
  }
  getEmbedUrl(key, id, s = null, e = null) {
    const cfg = EMBED_MAP[key];
    if (!cfg) throw new Error(`Embed with key "${key}" not found`);
    const isTv = s != null && e != null;
    const template = isTv ? cfg.tv : cfg.movie;
    if (!template || id == null) return null;
    let url = template.replace("{id}", encodeURIComponent(String(id)));
    if (isTv) {
      url = url.replace("{s}", encodeURIComponent(String(s))).replace("{e}", encodeURIComponent(String(e)));
    }
    return url;
  }
  async probeAllSources() {
    const active = config_default.filter((cfg) => !cfg.disabled);
    const results = await Promise.allSettled(
      active.map(async (cfg) => await probeSource(this, cfg, SOURCE_MODULES[cfg.key]))
    );
    const sources = Object.fromEntries(
      active.map((cfg, i) => [
        cfg.key,
        results[i].status === "fulfilled" ? results[i].value : { ok: false, ms: null }
      ])
    );
    return sources;
  }
  async probeSource(key) {
    const cfg = SOURCE_MAP[key];
    if (!cfg) throw new Error(`Source with key "${key}" not found`);
    const mod = SOURCE_MODULES[key];
    if (!mod) throw new Error(`Source module for key "${key}" not found`);
    return await probeSource(this, cfg, mod);
  }
  async getStream(key, id, s = null, e = null, clientIP = null) {
    const cfg = SOURCE_MAP[key];
    if (!cfg) throw new Error(`Source with key "${key}" not found`);
    const mod = SOURCE_MODULES[key];
    if (!mod) throw new Error(`Source module for key "${key}" not found`);
    const streamArgs = await createStreamArgs(cfg, this, id, s, e, clientIP);
    const result = await mod.getStream(streamArgs);
    if (result && typeof result === "object") {
      delete result.subtitles;
    }
    return result;
  }
  async getSubtitles(id, s = null, e = null) {
    const paths = s != null && e != null ? await getSubPathsTv(id, s, e) : await getSubPathsMovie(id);
    return await fetchSubtitles(paths);
  }
  async getDownloads(id, s = null, e = null) {
    return await fetchDownloads(this, id, s, e);
  }
};

// api/vyla-config
var VYLA_FEATURES = Object.freeze({
  sourceCatalog: { disabled: false },
  downloadCatalog: { disabled: false },
  embedTemplateCatalog: { disabled: false },
  embedUrlGeneration: { disabled: false },
  providerScraping: { disabled: false },
  streamResolution: { disabled: false },
  subtitleRetrieval: { disabled: false },
  thirdPartyDownloads: { disabled: false },
  sourceHealth: { disabled: false }
});

// api/vyla.ts
var sdk = new VylaSDK({
  tmdbApiKey: process.env.TMDB_API_KEY || void 0,
  penguManifest: process.env.PENGU_MANIFEST || void 0,
  febboxUiToken: process.env.FEBBOX_TOKEN || void 0,
  flareSolverrUrl: process.env.FLARESOLVERR_URL || void 0
});
function activateEveryConfiguredProvider() {
  for (const source of sdk.getSources(false)) source.disabled = false;
  for (const source of sdk.getDownloadSources(false)) source.disabled = false;
}
activateEveryConfiguredProvider();
function toSerializable(value) {
  const serialized = JSON.stringify(value, (_key, item) => {
    if (item instanceof RegExp) {
      return { __type: "RegExp", source: item.source, flags: item.flags };
    }
    return item;
  });
  return serialized === void 0 ? value : JSON.parse(serialized);
}
function parseOptionalPositiveInt(value) {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw Object.assign(
      new Error("Season and episode must be positive integers."),
      { statusCode: 400 }
    );
  }
  return parsed;
}
async function toTmdbId(id, mediaType) {
  const value = String(id).trim();
  if (!/^tt\d+$/.test(value)) return value;
  const key = process.env.TMDB_API_KEY;
  if (!key) return value;
  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/find/${encodeURIComponent(value)}?api_key=${encodeURIComponent(key)}&external_source=imdb_id`,
      { signal: AbortSignal.timeout(7e3) }
    );
    if (!response.ok) return value;
    const data = await response.json();
    const result = mediaType === "series" ? data.tv_results?.[0] : data.movie_results?.[0];
    return result?.id ? String(result.id) : value;
  } catch {
    return value;
  }
}
async function withTimeout2(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`Provider timed out after ${timeoutMs}ms`)),
          timeoutMs
        );
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
function sourceCatalog(dedicated) {
  activateEveryConfiguredProvider();
  return toSerializable(sdk.getSources(false, dedicated ?? null));
}
var vyla = {
  status() {
    activateEveryConfiguredProvider();
    const sources = sdk.getSources(false);
    const embeds = sdk.getEmbeds();
    const downloads = sdk.getDownloadSources(false);
    return {
      installed: true,
      features: VYLA_FEATURES,
      sourceCount: sources.length,
      dedicatedCount: sdk.getSources(false, true).length,
      aggregatorCount: sdk.getSources(false, false).length,
      embedTemplateCount: embeds.length,
      downloadSourceCount: downloads.length,
      operationsAvailable: [
        "sourceCatalog",
        "downloadCatalog",
        "embedTemplateCatalog",
        "embedUrlGeneration",
        "providerScraping",
        "streamResolution",
        "subtitleRetrieval",
        "thirdPartyDownloads",
        "sourceHealth"
      ]
    };
  },
  getSources(dedicated) {
    return sourceCatalog(dedicated);
  },
  getDownloadSources() {
    activateEveryConfiguredProvider();
    return toSerializable(sdk.getDownloadSources(false));
  },
  getEmbeds(options) {
    return toSerializable(
      options === void 0 ? sdk.getEmbeds() : sdk.getEmbeds(options)
    );
  },
  async getEmbedUrl(key, id, season, episode, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(sdk.getEmbedUrl(key, tmdbId, season, episode));
  },
  async getEmbedUrls(id, season, episode, options, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    const urls = options === void 0 ? sdk.getEmbedUrls(tmdbId, season, episode) : sdk.getEmbedUrls(tmdbId, season, episode, options);
    return toSerializable(urls);
  },
  async getStream(key, id, season, episode, clientIP, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getStream(key, tmdbId, season, episode, clientIP));
  },
  /** Resolve active provider scrapers concurrently, with bounded concurrency and per-source timeouts. */
  async resolveAllStreams(id, season, episode, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    activateEveryConfiguredProvider();
    const sources = sdk.getSources(false);
    const streams = [];
    const failures = [];
    let cursor = 0;
    const worker = async () => {
      while (cursor < sources.length) {
        const source = sources[cursor++];
        const configuredTimeout = Number(source.timeout) || 12e3;
        const timeout = Math.min(Math.max(configuredTimeout, 3e3), 2e4);
        try {
          const response = await withTimeout2(
            sdk.getStream(source.key, tmdbId, season, episode),
            timeout
          );
          if (!response) continue;
          const candidates = Array.isArray(response.allUrls) && response.allUrls.length ? response.allUrls : [response];
          for (const candidate of candidates) {
            if (typeof candidate?.url !== "string" || !/^https?:\/\//i.test(candidate.url)) continue;
            const url = candidate.url;
            const direct = /\.(?:mp4|m4v|webm|mkv|mov|avi|m3u8|mpd|ts)(?:[?#]|$)/i.test(url);
            streams.push(toSerializable({
              ...candidate,
              url,
              title: candidate.label || `${source.label}${candidate.quality ? ` \xB7 ${candidate.quality}` : ""}`,
              name: candidate.label || source.label,
              sourceKey: source.key,
              sourceLabel: source.label,
              isIframe: !direct
            }));
          }
        } catch (error) {
          failures.push({
            sourceKey: source.key,
            sourceLabel: source.label,
            error: error?.message || "Provider failed"
          });
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(8, sources.length) }, () => worker())
    );
    const seen = /* @__PURE__ */ new Set();
    const uniqueStreams = streams.filter((stream) => {
      if (seen.has(stream.url)) return false;
      seen.add(stream.url);
      return true;
    });
    uniqueStreams.sort((a, b) => Number(a.isIframe) - Number(b.isIframe));
    return {
      streams: uniqueStreams,
      failures,
      providersQueried: sources.length,
      providersWithStreams: new Set(uniqueStreams.map((item) => item.sourceKey)).size
    };
  },
  async getSubtitles(id, season, episode, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getSubtitles(tmdbId, season, episode));
  },
  async getDownload(key, id, season, episode, clientIP, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(
      await sdk.getDownload(key, tmdbId, season, episode, clientIP)
    );
  },
  async getDownloads(id, season, episode, options, mediaType = "movie") {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(
      await sdk.getDownloads(tmdbId, season, episode, options)
    );
  },
  async probeSource(key) {
    return toSerializable(await sdk.probeSource(key));
  },
  async probeAllSources() {
    activateEveryConfiguredProvider();
    const sources = sdk.getSources(false);
    const report = {};
    let cursor = 0;
    const worker = async () => {
      while (cursor < sources.length) {
        const source = sources[cursor++];
        try {
          report[source.key] = await sdk.probeSource(source.key);
        } catch (error) {
          report[source.key] = {
            ok: false,
            movie: false,
            tv: false,
            ms: null,
            error: error?.message || "Health probe failed."
          };
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(6, sources.length) }, () => worker()));
    return toSerializable(report);
  }
};
var vyla_default = vyla;

// api/vyla-routes.ts
var idPattern = /^(?:tt\d{5,12}|\d{1,16})$/;
var sourceKeyPattern = /^[a-zA-Z0-9_-]{1,80}$/;
function parseMediaType(value) {
  if (value === "movie" || value === void 0 || value === "") return "movie";
  if (value === "series" || value === "tv") return "series";
  throw Object.assign(new Error("type must be movie or series."), { statusCode: 400 });
}
function episodeArgs(c) {
  const season = parseOptionalPositiveInt(c.req.query("season"));
  const episode = parseOptionalPositiveInt(c.req.query("episode"));
  const mediaType = parseMediaType(c.req.query("type") || c.req.query("mediaType"));
  if (mediaType === "series" && (!season || !episode)) {
    throw Object.assign(
      new Error("TV requests require positive season and episode values."),
      { statusCode: 400 }
    );
  }
  return { season, episode, mediaType };
}
function requireId(id) {
  if (!idPattern.test(id)) {
    throw Object.assign(new Error("A valid TMDB numeric ID or IMDb tt ID is required."), {
      statusCode: 400
    });
  }
  return id;
}
function adsOption(value) {
  if (value === void 0 || value === "all") return void 0;
  if (value === "true") return { ads: true };
  if (value === "false") return { ads: false };
  throw Object.assign(new Error("ads must be true, false, or all."), { statusCode: 400 });
}
function createVylaRouter() {
  const router2 = new Hono3();
  router2.onError((error, c) => {
    const status = Number.isInteger(error?.statusCode) ? error.statusCode : 502;
    console.error("[Vyla API]", error);
    return c.json({ success: false, error: error?.message || "Vyla request failed." }, status);
  });
  router2.get("/status", (c) => c.json({ ...vyla_default.status(), success: true }));
  router2.get("/sources", (c) => {
    const value = c.req.query("dedicated");
    const dedicated = value === "true" ? true : value === "false" ? false : null;
    if (value !== void 0 && !["true", "false", "all"].includes(value)) {
      return c.json({ success: false, error: "dedicated must be true, false, or all." }, 400);
    }
    return c.json({ sources: vyla_default.getSources(dedicated), success: true });
  });
  router2.get("/download-sources", (c) => c.json({
    sources: vyla_default.getDownloadSources(),
    success: true
  }));
  router2.get("/embeds", (c) => {
    const options = adsOption(c.req.query("ads"));
    return c.json({ embeds: vyla_default.getEmbeds(options), success: true });
  });
  router2.get("/embed-urls/:id", async (c) => {
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const embeds = await vyla_default.getEmbedUrls(
      id,
      season,
      episode,
      adsOption(c.req.query("ads")),
      mediaType
    );
    return c.json({ embeds, success: true });
  });
  router2.get("/embed-url/:key/:id", async (c) => {
    const key = c.req.param("key");
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: "Invalid embed key." }, 400);
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const url = await vyla_default.getEmbedUrl(key, id, season, episode, mediaType);
    if (!url) return c.json({ success: false, error: "No matching embed template." }, 404);
    return c.json({ url, success: true });
  });
  router2.get("/resolve/:id", async (c) => {
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const result = await vyla_default.resolveAllStreams(id, season, episode, mediaType);
    return c.json({ ...result, mediaType, success: true });
  });
  router2.get("/stream/:key/:id", async (c) => {
    const key = c.req.param("key");
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: "Invalid source key." }, 400);
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const stream = await vyla_default.getStream(key, id, season, episode, void 0, mediaType);
    return c.json({ stream, success: true });
  });
  router2.get("/subtitles/:id", async (c) => {
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const subtitles = await vyla_default.getSubtitles(id, season, episode, mediaType);
    return c.json({ subtitles, success: true });
  });
  router2.get("/downloads/:id", async (c) => {
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const source = c.req.query("source");
    if (source && !sourceKeyPattern.test(source)) {
      return c.json({ success: false, error: "Invalid download source key." }, 400);
    }
    const downloads = await vyla_default.getDownloads(
      id,
      season,
      episode,
      source ? { source } : void 0,
      mediaType
    );
    return c.json({ downloads, success: true });
  });
  router2.get("/download/:key/:id", async (c) => {
    const key = c.req.param("key");
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: "Invalid download source key." }, 400);
    const id = requireId(c.req.param("id"));
    const { season, episode, mediaType } = episodeArgs(c);
    const downloads = await vyla_default.getDownload(key, id, season, episode, void 0, mediaType);
    return c.json({ downloads, success: true });
  });
  router2.get("/health/:key", async (c) => {
    const key = c.req.param("key");
    if (!sourceKeyPattern.test(key)) return c.json({ success: false, error: "Invalid source key." }, 400);
    return c.json({ ...await vyla_default.probeSource(key), success: true });
  });
  router2.get("/health", async (c) => c.json({
    health: await vyla_default.probeAllSources(),
    success: true
  }));
  return router2;
}

// api/netlify-vyla.ts
var router = createVylaRouter();
var handler = async (event) => {
  try {
    const path = (event.path || "/").replace(
      /^\/\.netlify\/functions\/vyla/,
      ""
    ) || "/";
    const query = event.rawQuery ? `?${event.rawQuery}` : "";
    const host = event.headers?.["x-forwarded-host"] || event.headers?.host || "localhost";
    const protocol = event.headers?.["x-forwarded-proto"] || "https";
    const method = event.httpMethod || "GET";
    const headers = new Headers(event.headers || {});
    let body;
    if (event.body) {
      body = event.isBase64Encoded ? Buffer.from(event.body, "base64").toString("utf8") : event.body;
    }
    const request = new Request(`${protocol}://${host}${path}${query}`, {
      method,
      headers,
      ...body && method !== "GET" && method !== "HEAD" ? { body } : {}
    });
    const response = await router.fetch(request);
    return {
      statusCode: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      body: await response.text()
    };
  } catch (error) {
    console.error("[Vyla function]", error);
    return {
      statusCode: Number.isInteger(error?.statusCode) ? error.statusCode : 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: false,
        error: error?.message || "Vyla function failed."
      })
    };
  }
};
export {
  handler
};
