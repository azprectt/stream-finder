import VylaSDK from '@vyla-entertainment/sdk';

/*
 * Keep addon switches in one place.
 *
 * disabled: true  -> keep the addon listed, but do not run it.
 * disabled: false -> marks the addon as enabled for a future implementation.
 *
 * Custom addons should be for media and files you own or are authorized to use.
 */
export const VYLA_ADDONS = {
  sources: true,
  downloads: true,
  subtitles: true
} as const;

export const CUSTOM_DOWNLOAD_ADDONS: Array<{
  key: string;
  label: string;
  disabled: boolean;
  description: string;
}> = [
  {
    key: 'my-media-library',
    label: 'My Media Library',
    disabled: false,
    description: 'Placeholder for a personal or authorized media library.'
  }
];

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
  /*
   * Use only the package's public SDK methods. The old /src/config.js deep
   * imports are not exported by the installed package and caused Netlify's
   * "Could not resolve" build errors.
   */
  if (dedicated === true) return sdk.getSources(false, true);
  if (dedicated === false) return sdk.getSources(false, false);
  return sdk.getSources(false);
}

function getDownloadCatalog() {
  return sdk.getDownloadSources(false);
}

export const vyla = {
  status() {
    const sources = getSourceCatalog();
    const downloads = getDownloadCatalog();
    const dedicated = getSourceCatalog(true);
    const aggregators = getSourceCatalog(false);
    const embeds = sdk.getEmbeds();

    return {
      installed: true,
      sourceCount: sources.length,
      dedicatedCount: dedicated.length,
      aggregatorCount: aggregators.length,
      downloadSourceCount: downloads.length,
      embedCount: embeds.length,
      sourceCatalogAvailable: true,
      downloadCatalogAvailable: true,
      embedTemplatesAvailable: true,
      providerExecution: 'guarded'
    };
  },

  getSources(dedicated?: boolean | null) {
    return toSerializable(getSourceCatalog(dedicated));
  },

  getDownloadSources() {
    return toSerializable([
      ...getDownloadCatalog(),
      ...CUSTOM_DOWNLOAD_ADDONS
    ]);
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
    return sdk.getEmbedUrl(key, id, season ?? null, episode ?? null);
  },

  getEmbedUrls(
    id: string | number,
    season?: number | null,
    episode?: number | null,
    options?: EmbedOptions
  ) {
    return sdk.getEmbedUrls(id, season ?? null, episode ?? null, options);
  },

  /*
   * These methods remain in the adapter so the API shape is ready for later
   * work. Provider execution is intentionally guarded here. Add personal /
   * authorized media integrations through CUSTOM_DOWNLOAD_ADDONS rather than
   * turning on third-party scraping.
   */
  async getStream(_key: string, _id: string | number) {
    return {
      disabled: false,
      error: 'Provider execution is currently guarded.',
      result: null
    };
  },

  async getSubtitles(
    _id: string | number,
    _season?: number | null,
    _episode?: number | null
  ) {
    return {
      disabled: false,
      tracks: [],
      message: 'Remote subtitle lookup is currently guarded.'
    };
  },

  async getDownload(_key: string, _id: string | number) {
    return {
      disabled: false,
      downloads: [],
      message: 'Provider downloads are currently guarded.'
    };
  },

  async getDownloads(_id: string | number) {
    return {
      disabled: false,
      downloads: [],
      message: 'Provider downloads are currently guarded.'
    };
  },

  async probeSource(key: string) {
    const exists = getSourceCatalog().some((source: any) => source.key === key);
    return {
      key,
      ok: false,
      disabled: false,
      movie: false,
      tv: false,
      ms: null,
      message: exists
        ? 'Source is present in the catalog; provider execution is guarded.'
        : 'Unknown source.'
    };
  },

  async probeAllSources() {
    return Object.fromEntries(
      getSourceCatalog().map((source: any) => [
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
