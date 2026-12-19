import VylaSDK from '@vyla-entertainment/sdk';
import {
  VYLA_FEATURES,
  isVylaFeatureEnabled,
  isVylaFeatureHardDenied,
  disabledFeatureResponse,
  type VylaFeature
} from './vyla-config';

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

function requireEnabled(feature: VylaFeature) {
  if (!isVylaFeatureEnabled(feature)) {
    throw Object.assign(new Error(disabledFeatureResponse(feature).error), {
      statusCode: 403,
      feature
    });
  }
}

function deny(feature: VylaFeature) {
  return disabledFeatureResponse(feature);
}

export const vyla = {
  status() {
    const sources = isVylaFeatureEnabled('sourceCatalog')
      ? getSourceCatalog()
      : [];
    const embeds = isVylaFeatureEnabled('embedTemplateCatalog')
      ? sdk.getEmbeds()
      : [];

    return {
      installed: true,
      features: VYLA_FEATURES,
      sourceCount: sources.length,
      dedicatedCount: isVylaFeatureEnabled('sourceCatalog')
        ? getSourceCatalog(true).length
        : 0,
      aggregatorCount: isVylaFeatureEnabled('sourceCatalog')
        ? getSourceCatalog(false).length
        : 0,
      embedTemplateCount: embeds.length,
      restrictedOperationsAvailable: false
    };
  },

  getSources(dedicated?: boolean | null) {
    requireEnabled('sourceCatalog');
    return toSerializable(getSourceCatalog(dedicated));
  },

  getEmbeds(options?: EmbedOptions) {
    requireEnabled('embedTemplateCatalog');
    return toSerializable(
      options === undefined ? sdk.getEmbeds() : sdk.getEmbeds(options)
    );
  },

  // These operations intentionally do not call the corresponding SDK methods.
  // They are hard-denied by server policy, not merely hidden in the UI.
  getDownloadSources() {
    return deny('downloadCatalog');
  },

  getEmbedUrl(
    _key: string,
    _id: string | number,
    _season?: number | null,
    _episode?: number | null
  ) {
    return deny('embedUrlGeneration');
  },

  getEmbedUrls(
    _id: string | number,
    _season?: number | null,
    _episode?: number | null,
    _options?: EmbedOptions
  ) {
    return deny('embedUrlGeneration');
  },

  async getStream(_key: string, _id: string | number) {
    return deny('streamResolution');
  },

  async getSubtitles(
    _id: string | number,
    _season?: number | null,
    _episode?: number | null
  ) {
    return deny('subtitleRetrieval');
  },

  async getDownload(_key: string, _id: string | number) {
    return deny('thirdPartyDownloads');
  },

  async getDownloads(
    _id: string | number,
    _season?: number | null,
    _episode?: number | null,
    _options?: EmbedOptions
  ) {
    return deny('thirdPartyDownloads');
  },

  async probeSource(_key: string) {
    return deny('providerScraping');
  },

  async probeAllSources() {
    return deny('providerScraping');
  },

  isHardDenied(feature: VylaFeature) {
    return isVylaFeatureHardDenied(feature);
  }
};

export default vyla;
