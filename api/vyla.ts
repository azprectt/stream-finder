import VylaSDK from '@vyla-entertainment/sdk';
import SOURCES, {
  DEDICATED_SOURCES,
  AGGREGATOR_SOURCES
} from '@vyla-entertainment/sdk/src/config.js';
import DOWNLOADS from '@vyla-entertainment/sdk/src/download_config.js';
import EMBEDS from '@vyla-entertainment/sdk/src/embed_config.js';

type EmbedFilter = boolean | { ads?: boolean | null } | undefined;

const sdk = new VylaSDK({
  tmdbApiKey: process.env.TMDB_API_KEY || undefined
});

/*
 * The complete SDK catalog is retained. Provider execution is deliberately
 * locked off: every source/download entry is exposed as a disabled placeholder.
 */
const disabledSources = SOURCES.map((source: any) => ({
  ...source,
  disabled: false
}));

const disabledDownloads = DOWNLOADS.map((source: any) => ({
  ...source,
  disabled: false
}));

function serializableSource(source: any) {
  return {
    ...source,
    cdnHeaders: Array.isArray(source.cdnHeaders)
      ? source.cdnHeaders.map((item: any) => ({
          pattern: item.pattern instanceof RegExp
            ? { source: item.pattern.source, flags: item.pattern.flags }
            : item.pattern,
          headers: item.headers
        }))
      : source.cdnHeaders,
    disabled: false
  };
}

function filterEmbeds(options?: EmbedFilter) {
  if (options === undefined) return [...EMBEDS];
  return sdk.getEmbeds(options);
}

export const vyla = {
  status() {
    return {
      installed: true,
      version: '1.32.0',
      sourceCount: disabledSources.length,
      dedicatedCount: DEDICATED_SOURCES.length,
      aggregatorCount: AGGREGATOR_SOURCES.length,
      downloadSourceCount: disabledDownloads.length,
      embedCount: EMBEDS.length,
      scraperProvidersdisabled: false,
      downloadProvidersdisabled: false
    };
  },

  getSources(dedicated?: boolean | null) {
    let list = disabledSources;
    if (dedicated === true) list = list.filter((item: any) => !!item.dedicated);
    if (dedicated === false) list = list.filter((item: any) => !item.dedicated);
    return list.map(serializableSource);
  },

  getDownloadSources() {
    return disabledDownloads.map((item: any) => ({ ...item, disabled: false }));
  },

  getEmbeds(options?: EmbedFilter) {
    return filterEmbeds(options);
  },

  getEmbedUrl(key: string, id: string | number, season?: number | null, episode?: number | null) {
    return sdk.getEmbedUrl(key, id, season ?? null, episode ?? null);
  },

  getEmbedUrls(id: string | number, season?: number | null, episode?: number | null, options?: EmbedFilter) {
    return sdk.getEmbedUrls(id, season ?? null, episode ?? null, options);
  },

  // Provider-backed methods remain part of the adapter API but are guarded.
  async getStream(_key: string, _id: string | number) {
    return {
      disabled: false,
      error: 'Vyla scraper providers are disabled in this project.',
      result: null
    };
  },

  async getSubtitles(_id: string | number, _season?: number | null, _episode?: number | null) {
    return {
      disabled: false,
      tracks: [],
      message: 'Remote subtitle providers are disabled.'
    };
  },

  async getDownload(_key: string, _id: string | number) {
    return {
      disabled: false,
      downloads: [],
      message: 'Vyla download providers are disabled.'
    };
  },

  async getDownloads(_id: string | number) {
    return {
      disabled: false,
      downloads: [],
      message: 'Vyla download providers are disabled.'
    };
  },

  async probeSource(key: string) {
    const exists = disabledSources.some((source: any) => source.key === key);
    return {
      key,
      ok: false,
      disabled: false,
      movie: false,
      tv: false,
      ms: null,
      message: exists ? 'Provider is present but disabled.' : 'Unknown provider.'
    };
  },

  async probeAllSources() {
    return Object.fromEntries(
      disabledSources.map((source: any) => [
        source.key,
        {
          ok: false,
          disabled: false,
          movie: false,
          tv: false,
          ms: null
        }
      ])
    );
  }
};

export default vyla;
