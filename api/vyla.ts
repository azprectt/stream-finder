
import VylaSDK from '@vyla-entertainment/sdk';

import {
  VYLA_FEATURES,
  isVylaFeatureEnabled,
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
      return {
        __type: 'RegExp',
        source: item.source,
        flags: item.flags
      };
    }

    return item;
  }));
}

function requireEnabled(feature: VylaFeature) {
  if (!isVylaFeatureEnabled(feature)) {
    throw Object.assign(
      new Error(disabledFeatureResponse(feature).error),
      {
        statusCode: 403,
        feature
      }
    );
  }
}

function getSourceCatalog(dedicated?: boolean | null) {
  if (dedicated === true) {
    return sdk.getSources(false, true);
  }

  if (dedicated === false) {
    return sdk.getSources(false, false);
  }

  return sdk.getSources(false);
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

      restrictedOperationsAvailable: [
        'embedUrlGeneration',
        'providerScraping',
        'streamResolution',
        'subtitleRetrieval',
        'thirdPartyDownloads'
      ].some(feature =>
        isVylaFeatureEnabled(feature as VylaFeature)
      )
    };
  },

  getSources(dedicated?: boolean | null) {
    requireEnabled('sourceCatalog');
    return toSerializable(getSourceCatalog(dedicated));
  },

  getDownloadSources() {
    requireEnabled('downloadCatalog');
    return toSerializable(sdk.getDownloadSources());
  },

  getEmbeds(options?: EmbedOptions) {
    requireEnabled('embedTemplateCatalog');

    return toSerializable(
      options === undefined
        ? sdk.getEmbeds()
        : sdk.getEmbeds(options)
    );
  },

  getEmbedUrl(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null
  ) {
    requireEnabled('embedUrlGeneration');

    return toSerializable(
      sdk.getEmbedUrl(key, id, season, episode)
    );
  },

  getEmbedUrls(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions
  ) {
    requireEnabled('embedUrlGeneration');

    return toSerializable(
      options === undefined
        ? sdk.getEmbedUrls(id, season, episode)
        : sdk.getEmbedUrls(id, season, episode, options)
    );
  },

  async getStream(key: string, id: string | number) {
    requireEnabled('streamResolution');

    return toSerializable(
      await sdk.getStream(key, id)
    );
  },

  async getSubtitles(
    id: string | number,
    season?: number | null,
    episode?: number | null
  ) {
    requireEnabled('subtitleRetrieval');

    return toSerializable(
      await sdk.getSubtitles(id, season, episode)
    );
  },

  async getDownload(key: string, id: string | number) {
    requireEnabled('thirdPartyDownloads');

    return toSerializable(
      await sdk.getDownload(key, id)
    );
  },

  async getDownloads(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions
  ) {
    requireEnabled('thirdPartyDownloads');

    return toSerializable(
      options === undefined
        ? await sdk.getDownloads(id, season, episode)
        : await sdk.getDownloads(id, season, episode, options)
    );
  },

  async probeSource(key: string) {
    requireEnabled('providerScraping');

    return toSerializable(
      await sdk.probeSource(key)
    );
  },

  async probeAllSources() {
    requireEnabled('providerScraping');

    return toSerializable(
      await sdk.probeAllSources()
    );
  }
};

export default vyla;
