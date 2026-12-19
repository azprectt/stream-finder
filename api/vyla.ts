import VylaSDK from '@vyla-entertainment/sdk';
import { VYLA_FEATURES, isVylaFeatureEnabled } from './vyla-config';

const sdk = new VylaSDK({
  tmdbApiKey: process.env.TMDB_API_KEY || undefined
});

type EmbedOptions = boolean | { ads?: boolean | null } | undefined;

function toSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_key, item) => {
    if (item instanceof RegExp) {
      return { __type: 'RegExp', source: item.source, flags: item.flags };
    }
    return item;
  }));
}

function getSourceCatalog(dedicated?: boolean | null) {
  if (dedicated === true) return sdk.getSources(false, true);
  if (dedicated === false) return sdk.getSources(false, false);
  return sdk.getSources(false);
}

function getDownloadCatalog() {
  return sdk.getDownloadSources(false);
}

function allowed(feature: keyof typeof VYLA_FEATURES, message: string) {
  return { success: true, disabled: false, enabled: true, feature, message };
}

export const vyla = {
  status() {
    const sourcesEnabled = isVylaFeatureEnabled('sourceCatalog');
    const downloadsEnabled = isVylaFeatureEnabled('downloadCatalog');
    const embedsEnabled = isVylaFeatureEnabled('embedTemplateCatalog');
    const sources = sourcesEnabled ? getSourceCatalog() : [];
    const downloads = downloadsEnabled ? getDownloadCatalog() : [];
    const embeds = embedsEnabled ? sdk.getEmbeds() : [];

    return {
      installed: true,
      features: VYLA_FEATURES,
      sourceCount: sources.length,
      dedicatedCount: sourcesEnabled ? getSourceCatalog(true).length : 0,
      aggregatorCount: sourcesEnabled ? getSourceCatalog(false).length : 0,
      downloadSourceCount: downloads.length,
      embedTemplateCount: embeds.length,
      providerExecution: 'enabled-by-server-guard'
    };
  },

  getSources(dedicated?: boolean | null) {
    return isVylaFeatureEnabled('sourceCatalog')
      ? toSerializable(getSourceCatalog(dedicated))
      : [];
  },

  getDownloadSources() {
    return isVylaFeatureEnabled('downloadCatalog')
      ? toSerializable(getDownloadCatalog())
      : [];
  },

  getEmbeds(options?: EmbedOptions) {
    if (!isVylaFeatureEnabled('embedTemplateCatalog')) return [];
    return toSerializable(
      options === undefined ? sdk.getEmbeds() : sdk.getEmbeds(options)
    );
  },

  getEmbedUrl(_key: string, _id: string | number, _season?: number | null, _episode?: number | null) {
    return allowed('embedUrlGeneration', 'Third-party embed URL generation is enabled by the server guard.');
  },

  getEmbedUrls(_id: string | number, _season?: number | null, _episode?: number | null, _options?: EmbedOptions) {
    return allowed('embedUrlGeneration', 'Third-party embed URL generation is enabled by the server guard.');
  },

  async getStream(_key: string, _id: string | number) {
    return { ...allowed('streamResolution', 'Third-party stream resolution is enabled by the server guard.'), result: null };
  },

  async getSubtitles(_id: string | number, _season?: number | null, _episode?: number | null) {
    return { ...allowed('subtitleRetrieval', 'Remote subtitle retrieval is enabled by the server guard.'), tracks: [] };
  },

  async getDownload(_key: string, _id: string | number) {
    return { ...allowed('thirdPartyDownloads', 'Third-party downloads are enabled by the server guard.'), downloads: [] };
  },

  async getDownloads(_id: string | number) {
    return { ...allowed('thirdPartyDownloads', 'Third-party downloads are enabled by the server guard.'), downloads: [] };
  },

  async probeSource(key: string) {
    return {
      ...allowed('providerScraping', 'Live provider probing is enabled by the server guard.'),
      key, ok: false, movie: false, tv: false, ms: null
    };
  },

  async probeAllSources() {
    return allowed('providerScraping', 'Live provider probing is enabled by the server guard.');
  }
};

export default vyla;
