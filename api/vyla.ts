import VylaSDK from '@vyla-entertainment/sdk';
import type { DownloadResult, SourceConfig } from '@vyla-entertainment/sdk';
import { DOWNLOADS } from '@vyla-entertainment/sdk/src/download_config.js';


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
  getEmbedUrls(id: string | number, season?: number | null, episode?: number | null, options?: EmbedOptions): Array<{ key: string; label: string; ads?: boolean; url: string }>;
  getDownload(key: string, id: string | number, season?: number | null, episode?: number | null, clientIP?: string | null): Promise<VylaDownload | VylaDownload[] | null>;
  getEmbedUrl(key: string, id: string | number, season?: number | null, episode?: number | null): string | null;
  getEmbedUrls(id: string | number, season?: number | null, episode?: number | null, options?: EmbedOptions): Array<{ key: string; label: string; ads?: boolean; url: string }>;
  getDownload(key: string, id: string | number, season?: number | null, episode?: number | null, clientIP?: string | null): Promise<VylaDownload | VylaDownload[] | null>;
  getDownloads(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: DownloadOptions
  ): Promise<VylaDownload[]>;
}

const sdkOptions = {
  tmdbApiKey: process.env.TMDB_API_KEY || undefined,
  penguManifest: process.env.PENGU_MANIFEST || undefined,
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

function sourceCatalog(dedicated?: boolean | null) {
  return toSerializable(sdk.getSources(true, dedicated ?? null));
}

function downloadSourceCatalog() {
  // SDK 1.32.0 exposes the download catalog as configuration exports;
  // getDownloadSources is not present on the runtime instance in this build.
  const configured = Array.isArray(DOWNLOADS)
    ? DOWNLOADS
    : Object.values(DOWNLOADS as Record<string, any>);

  return toSerializable(configured
    .filter((source: any) => source && source.key && !source.disabled)
    .map((source: any) => ({
      key: source.key,
      label: source.label || source.key,
      disabled: Boolean(source.disabled)
    })));
}

export const vyla = {
  status() {
    const sources = sdk.getSources(true);
    const embeds = sdk.getEmbeds();
    const downloads = downloadSourceCatalog();

    return {
      installed: true,
      features: {
        sourceCatalog: true, downloadCatalog: true, embedTemplates: true,
        embedUrlGeneration: true, providerScraping: true, streamResolution: true,
        subtitleRetrieval: true, downloads: true, sourceHealth: true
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
    return toSerializable(sdk.getEmbedUrl(key, tmdbId, season, episode));
  },

  async getEmbedUrls(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions,
    mediaType: MediaType = 'movie'
  ) {
    const tmdbId = await toTmdbId(id, mediaType);
    return toSerializable(sdk.getEmbedUrls(tmdbId, season, episode, options));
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
