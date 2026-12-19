import VylaSDK from '@vyla-entertainment/sdk';
import type { DownloadOptions } from '@vyla-entertainment/sdk';

import { VYLA_FEATURES } from './vyla-config';

const sdk = new VylaSDK({
  tmdbApiKey: process.env.TMDB_API_KEY || undefined,
  penguManifest: process.env.PENGU_MANIFEST || undefined,
  febboxUiToken: process.env.FEBBOX_TOKEN || undefined,
  flareSolverrUrl: process.env.FLARESOLVERR_URL || undefined
});

type EmbedOptions = boolean | { ads?: boolean | null } | undefined;

function toSerializable<T>(value: T): T {
  const serialized = JSON.stringify(value, (_key, item) => {
    if (item instanceof RegExp) {
      return { __type: 'RegExp', source: item.source, flags: item.flags };
    }
    return item;
  });

  return serialized === undefined ? value : JSON.parse(serialized);
}

function getSourceCatalog(dedicated?: boolean | null) {
  return toSerializable(sdk.getSources(false, dedicated ?? null));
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

export const vyla = {
  status() {
    const sources = sdk.getSources(false);
    const embeds = sdk.getEmbeds();
    const downloads = sdk.getDownloadSources();

    return {
      installed: true,
      features: VYLA_FEATURES,
      sourceCount: sources.length,
      dedicatedCount: sdk.getSources(false, true).length,
      aggregatorCount: sdk.getSources(false, false).length,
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
        'thirdPartyDownloads'
      ]
    };
  },

  getSources(dedicated?: boolean | null) {
    return getSourceCatalog(dedicated);
  },

  getDownloadSources() {
    return toSerializable(sdk.getDownloadSources());
  },

  getEmbeds(options?: EmbedOptions) {
    return toSerializable(
      options === undefined ? sdk.getEmbeds() : sdk.getEmbeds(options)
    );
  },

  getEmbedUrl(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null
  ) {
    return toSerializable(sdk.getEmbedUrl(key, id, season, episode));
  },

  getEmbedUrls(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions
  ) {
    return toSerializable(
      options === undefined
        ? sdk.getEmbedUrls(id, season, episode)
        : sdk.getEmbedUrls(id, season, episode, options)
    );
  },

  async getStream(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null,
    clientIP?: string | null
  ) {
    return toSerializable(
      await sdk.getStream(key, id, season, episode, clientIP)
    );
  },

  async getSubtitles(
    id: string | number,
    season?: number | null,
    episode?: number | null
  ) {
    return toSerializable(await sdk.getSubtitles(id, season, episode));
  },

  async getDownload(
    key: string,
    id: string | number,
    season?: number | null,
    episode?: number | null,
    clientIP?: string | null
  ) {
    return toSerializable(
      await sdk.getDownload(key, id, season, episode, clientIP)
    );
  },

  async getDownloads(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: DownloadOptions
  ) {
    return toSerializable(
      await sdk.getDownloads(id, season, episode, options)
    );
  },

  async probeSource(key: string) {
    return toSerializable(await sdk.probeSource(key));
  },

  async probeAllSources() {
    return toSerializable(await sdk.probeAllSources());
  }
};

export default vyla;
