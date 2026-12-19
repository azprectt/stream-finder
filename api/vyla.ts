import VylaSDK from '@vyla-entertainment/sdk';
import type { DownloadResult, SourceConfig } from '@vyla-entertainment/sdk';


type EmbedOptions = boolean | { ads?: boolean | null } | undefined;
type DownloadOptions = { source?: string; clientIP?: string | null } | undefined;
type MediaType = 'movie' | 'series';

interface VylaSource extends SourceConfig {
  dedicated?: boolean;
}

interface VylaEmbed {
  key: string;
  label: string;
  movie?: string;
  tv?: string;
  ads?: boolean;
}

interface VylaDownload extends DownloadResult {
  source: string;
  label: string;
}

interface VylaSDKRuntime extends VylaSDK {
  getSources(excludeDisabled?: boolean, dedicated?: boolean | null): VylaSource[];
  getEmbeds(options?: EmbedOptions): VylaEmbed[];
  getEmbedUrl(key: string, id: string | number, season?: number | null, episode?: number | null): string | null;
  getEmbedUrls(id: string | number, season?: number | null, episode?: number | null, options?: EmbedOptions): Array<{ key: string; label: string; ads?: boolean; url: string }>;
  getDownloadSources(excludeDisabled?: boolean): Array<{ key: string; label: string; sourceFile?: string; timeout?: number; retries?: number; disabled?: boolean }>;
  getDownload(key: string, id: string | number, season?: number | null, episode?: number | null, clientIP?: string | null): Promise<VylaDownload | VylaDownload[] | null>;
  getDownloads(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: DownloadOptions
  ): Promise<VylaDownload[]>;
}

function normalizePenguManifest(value?: string): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined;
    url.search = '';
    url.hash = '';
    url.pathname = url.pathname.replace(/\\/+$/, '');
    if (!url.pathname.toLowerCase().endsWith('/manifest.json')) {
      url.pathname = `${url.pathname}/manifest.json`.replace(/^\\/\\//, '/');
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

const sdkOptions = {
  tmdbApiKey: process.env.TMDB_API_KEY || undefined,
  penguManifest: normalizePenguManifest(process.env.PENGU_MANIFEST || process.env.MANIFEST_URL_1),
  febboxUiToken: process.env.FEBBOX_TOKEN || undefined,
  flareSolverrUrl: process.env.FLARESOLVERR_URL || undefined
};
const sdk = new VylaSDK(sdkOptions) as VylaSDKRuntime;

function toSerializable<T>(value: T): T {
  const serialized = JSON.stringify(value, (_key, item) => {
    if (item instanceof RegExp) {
      return { __type: 'RegExp', source: item.source, flags: item.flags };
    }
    return item;
  });

  return serialized === undefined ? value : JSON.parse(serialized);
}

export function parseOptionalPositiveInt(value?: string | null): number | null {
  if (value == null || value === '') return null;

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw Object.assign(
      new Error('Season and episode must be positive integers.'),
      { statusCode: 400 }
    );
  }

  return parsed;
}

/** Convert IMDb IDs for SDK methods whose documentation requires a TMDB ID. */
export async function toTmdbId(id: string | number, mediaType: MediaType): Promise<string> {
  const value = String(id).trim();
  if (!/^tt\d+$/.test(value)) return value;

  const key = process.env.TMDB_API_KEY;
  if (!key) return value;

  try {
    const response = await fetch(
      `https://api.themoviedb.org/3/find/${encodeURIComponent(value)}?api_key=${encodeURIComponent(key)}&external_source=imdb_id`,
      { signal: AbortSignal.timeout(7000) }
    );
    if (!response.ok) return value;

    const data = await response.json();
    const result = mediaType === 'series'
      ? data.tv_results?.[0]
      : data.movie_results?.[0];

    return result?.id ? String(result.id) : value;
  } catch {
    return value;
  }
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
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

type EmbedTemplate = {
  key: string;
  label?: string;
  movie?: string;
  tv?: string;
  ads?: boolean;
};

/** Render the URL templates returned by getEmbeds().
 * SDK 1.32.0 exposes the templates but not getEmbedUrl(s) on the runtime object.
 */
function buildEmbedUrl(
  template: EmbedTemplate,
  id: string | number,
  season?: number | null,
  episode?: number | null,
  mediaType: MediaType = 'movie'
): string | null {
  const raw = mediaType === 'series' ? template.tv : template.movie;
  if (typeof raw !== 'string' || !raw.trim()) return null;

  const values: Record<string, string> = {
    id: encodeURIComponent(String(id)),
    tmdbid: encodeURIComponent(String(id)),
    tmdb_id: encodeURIComponent(String(id)),
    movieid: encodeURIComponent(String(id)),
    seriesid: encodeURIComponent(String(id)),
    s: String(season ?? 1),
    season: String(season ?? 1),
    seasonnumber: String(season ?? 1),
    e: String(episode ?? 1),
    episode: String(episode ?? 1),
    episodenumber: String(episode ?? 1)
  };

  let replacedId = false;
  const tokenPattern = /\{\{\s*(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\s*\}\}|\$\{\s*(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\s*\}|\{\s*(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\s*\}|%\s*(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\s*%|\[\s*(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\s*\]|:(id|tmdbid|tmdb_id|movieid|seriesid|s|season|seasonnumber|e|episode|episodenumber)\b/gi;

  const rendered = raw.replace(tokenPattern, (...args: any[]) => {
    const token = String(args.slice(1, 7).find((value) => typeof value === 'string') || '').toLowerCase();
    if (['id', 'tmdbid', 'tmdb_id', 'movieid', 'seriesid'].includes(token)) replacedId = true;
    return values[token] ?? '';
  });

  // Do not return a template that still contains an unresolved media placeholder.
  if (!replacedId || /\{\{?\s*(?:id|tmdb|season|episode|s|e)/i.test(rendered) ||
      /\$\{\s*(?:id|tmdb|season|episode|s|e)/i.test(rendered)) {
    return null;
  }

  try {
    const parsed = new URL(rendered);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sourceCatalog(dedicated?: boolean | null) {
  return toSerializable(sdk.getSources(true, dedicated ?? null));
}

function downloadSourceCatalog() {
  // Use the documented SDK catalog method directly. Do not synthesize provider
  // names or import undocumented package internals as a substitute.
  if (typeof sdk.getDownloadSources !== 'function') return [];
  const configured = sdk.getDownloadSources(true);
  return toSerializable(Array.isArray(configured) ? configured : []);
}

export const vyla = {
  status() {
    const sources = sdk.getSources(true);
    const embeds = sdk.getEmbeds();
    const downloads = downloadSourceCatalog();

    return {
      installed: true,
      features: {
        sourceCatalog: true, downloadCatalog: typeof sdk.getDownloadSources === 'function', embedTemplates: true,
        embedUrlGeneration: true, providerScraping: true, streamResolution: true,
        subtitleRetrieval: true, downloads: true, sourceHealth: true
      },
      configuration: {
        tmdbApiKeyConfigured: Boolean(sdkOptions.tmdbApiKey),
        penguManifestConfigured: Boolean(sdkOptions.penguManifest)
      },
      sdkMethods: {
        getEmbedUrl: typeof sdk.getEmbedUrl === 'function',
        getEmbedUrls: typeof sdk.getEmbedUrls === 'function',
        getDownloadSources: typeof sdk.getDownloadSources === 'function'
      },
      sourceCount: sources.length,
      dedicatedCount: sdk.getSources(true, true).length,
      aggregatorCount: sdk.getSources(true, false).length,
      embedTemplateCount: embeds.length,
      downloadSourceCount: downloads.length,
      operationsAvailable: [
        'sourceCatalog',
        'downloadCatalog',
        'embedTemplateCatalog',
        'embedUrlGeneration',
        'providerScraping',
        'streamResolution',
        'subtitleRetrieval',
        'thirdPartyDownloads',
        'sourceHealth'
      ]
    };
  },

  getSources(dedicated?: boolean | null) {
    return sourceCatalog(dedicated);
  },

  getDownloadSources() {
    return downloadSourceCatalog();
  },

  getEmbeds(options?: EmbedOptions) {
    return toSerializable(
      options === undefined ? sdk.getEmbeds() : sdk.getEmbeds(options)
    );
  },

  async getEmbedUrl(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    // Use the documented SDK method whenever it is present.
    // The template renderer below is only a compatibility fallback for SDK builds
    // whose runtime instance omits a method documented by the package reference.
    if (typeof sdk.getEmbedUrl === 'function') {
      return toSerializable(sdk.getEmbedUrl(key, tmdbId, season, episode));
    }
    const template = sdk.getEmbeds().find((embed: any) => embed.key === key);
    if (!template) return null;
    return toSerializable(buildEmbedUrl(template, tmdbId, season, episode, mediaType));
  },

  async getEmbedUrls(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    // Follow the SDK API reference first; keep a compatibility fallback only
    // for published builds that do not expose the documented instance method.
    if (typeof sdk.getEmbedUrls === 'function') {
      return toSerializable(sdk.getEmbedUrls(tmdbId, season, episode, options));
    }
    const templates = sdk.getEmbeds(options);
    const sdkSingleEmbed = typeof sdk.getEmbedUrl === 'function'
      ? sdk.getEmbedUrl.bind(sdk)
      : null;
    const results = templates.flatMap((template: any) => {
      // Prefer the documented single-embed SDK method if the installed build
      // exposes it; otherwise render the documented {id}/{s}/{e} template.
      const url = sdkSingleEmbed
        ? sdkSingleEmbed(template.key, tmdbId, season, episode)
        : buildEmbedUrl(template, tmdbId, season, episode, mediaType);
      return url
        ? [{ key: template.key, label: template.label || template.key, ads: Boolean(template.ads), url }]
        : [];
    });
    return toSerializable(results);
  },

  async getStream(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null,
    clientIP?: string | null,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getStream(key, tmdbId, season, episode, clientIP));
  },

  /** Resolve active provider scrapers concurrently, with bounded concurrency and per-source timeouts. */
  async resolveAllStreams(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    const sources = sdk.getSources(true);
    const streams: any[] = [];
    const failures: Array<{ sourceKey: string; sourceLabel: string; error: string }> = [];
    let cursor = 0;

    const worker = async () => {
      while (cursor < sources.length) {
        const source = sources[cursor++];
        const configuredTimeout = Number(source.timeout) || 12000;
        const timeout = Math.min(Math.max(configuredTimeout, 3000), 20000);

        try {
          const response = await withTimeout(
            sdk.getStream(source.key, tmdbId, season, episode),
            timeout
          );
          if (!response) continue;

          const candidates = Array.isArray(response.allUrls) && response.allUrls.length
            ? response.allUrls
            : [response];

          for (const candidate of candidates) {
            if (typeof candidate?.url !== 'string' || !/^https?:\/\//i.test(candidate.url)) continue;
            const url = candidate.url;
            const direct = /\.(?:mp4|m4v|webm|mkv|mov|avi|m3u8|mpd|ts)(?:[?#]|$)/i.test(url);
            streams.push(toSerializable({
              ...candidate,
              url,
              title: candidate.label || `${source.label}${candidate.quality ? ` · ${candidate.quality}` : ''}`,
              name: candidate.label || source.label,
              sourceKey: source.key,
              sourceLabel: source.label,
              isIframe: !direct
            }));
          }
        } catch (error: any) {
          failures.push({
            sourceKey: source.key,
            sourceLabel: source.label,
            error: error?.message || 'Provider failed'
          });
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(8, sources.length) }, () => worker())
    );

    const seen = new Set<string>();
    const uniqueStreams = streams.filter((stream) => {
      if (seen.has(stream.url)) return false;
      seen.add(stream.url);
      return true;
    });

    // Put browser-playable direct media before embed pages.
    uniqueStreams.sort((a, b) => Number(a.isIframe) - Number(b.isIframe));

    return {
      streams: uniqueStreams,
      failures,
      providersQueried: sources.length,
      providersWithStreams: new Set(uniqueStreams.map((item) => item.sourceKey)).size
    };
  },

  async getSubtitles(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getSubtitles(tmdbId, season, episode));
  },

  async getDownload(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getDownload(key, tmdbId, season, episode));
  },

  async getDownloads(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: DownloadOptions,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(await sdk.getDownloads(tmdbId, season, episode, options));
  },

  async probeSource(key: string) {
    return toSerializable(await sdk.probeSource(key));
  },

  async probeAllSources() {
    const sources = sdk.getSources(true);
    const report: Record<string, any> = {};
    let cursor = 0;

    const worker = async () => {
      while (cursor < sources.length) {
        const source = sources[cursor++];
        try {
          report[source.key] = await sdk.probeSource(source.key);
        } catch (error: any) {
          report[source.key] = {
            ok: false,
            movie: false,
            tv: false,
            ms: null,
            error: error?.message || 'Health probe failed.'
          };
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(6, sources.length) }, () => worker()));
    return toSerializable(report);
  }
};

export default vyla;
