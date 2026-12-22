/**
 * Helpers for Pengu's Stremio-style addon API: manifest -> TV catalogs -> channels,
 * then /stream/tv/<id>.json gives the playable stream for one channel.
 */

export interface TvChannel {
  id: string;
  title: string;
  image?: string;
  catalogType?: string;
}

export interface PlayableStream {
  [key: string]: unknown;
  url: string;
  isIframe: boolean;
}

/** FrameXTV embeds are no longer supported anywhere in the app. */
export const isBlockedUrl = (url: string): boolean => /framextv/i.test(url);

/** Ids of the manifest's TV catalogs that can be listed without extra parameters. */
export function tvCatalogIds(manifest: unknown): string[] {
  const catalogs = (manifest as { catalogs?: unknown } | null)?.catalogs;
  if (!Array.isArray(catalogs)) return [];

  const ids: string[] = [];
  for (const entry of catalogs) {
    const c = entry as { type?: unknown; id?: unknown; extra?: unknown } | null;
    if (!c || c.type !== 'tv' || typeof c.id !== 'string' || !c.id) continue;
    const needsExtra =
      Array.isArray(c.extra) && c.extra.some((e) => (e as { isRequired?: boolean } | null)?.isRequired);
    if (needsExtra) continue; // e.g. a search-only catalog
    if (!ids.includes(c.id)) ids.push(c.id);
  }
  return ids;
}

/** Existing Highfly catalog behavior. */
/** Return catalogs with safe default values for their declared extra parameters. */
export function addonCatalogEntries(manifest: unknown): Array<{ type: string; id: string; extraParams: Record<string, string> }> {
  const catalogs = (manifest as { catalogs?: unknown } | null)?.catalogs;
  if (!Array.isArray(catalogs)) return [];

  const entries: Array<{ type: string; id: string; extraParams: Record<string, string> }> = [];
  for (const entry of catalogs) {
    const catalog = entry as {
      type?: unknown;
      id?: unknown;
      extra?: Array<{ name?: unknown; isRequired?: unknown; options?: unknown }>;
    } | null;
    if (
      !catalog ||
      typeof catalog.type !== 'string' ||
      !/^[a-z0-9_-]{1,40}$/i.test(catalog.type) ||
      typeof catalog.id !== 'string' ||
      !catalog.id.trim()
    ) continue;

    const extraParams: Record<string, string> = {};
    let missingRequiredExtra = false;
    for (const extra of Array.isArray(catalog.extra) ? catalog.extra : []) {
      if (!extra || typeof extra.name !== 'string' || !extra.name.trim()) continue;
      const options = Array.isArray(extra.options) ? extra.options : [];
      const firstOption = options.find((option) => typeof option === 'string' || typeof option === 'number');
      if (firstOption !== undefined) {
        extraParams[extra.name] = String(firstOption);
      } else if (extra.isRequired === true) {
        missingRequiredExtra = true;
        break;
      }
    }
    if (missingRequiredExtra) continue;
    entries.push({ type: catalog.type, id: catalog.id.trim(), extraParams });
  }
  return entries;
}

/** Expand FlixNest catalog extras into their advertised option combinations. */
export function flixnestCatalogEntries(manifest: unknown): Array<{ type: string; id: string; extraParams: Record<string, string> }> {
  const catalogs = (manifest as { catalogs?: unknown } | null)?.catalogs;
  if (!Array.isArray(catalogs)) return [];

  const entries: Array<{ type: string; id: string; extraParams: Record<string, string> }> = [];
  const maxCombinationsPerCatalog = 64;

  for (const entry of catalogs) {
    const catalog = entry as {
      type?: unknown;
      id?: unknown;
      extra?: Array<{ name?: unknown; isRequired?: unknown; options?: unknown }>;
    } | null;
    if (
      !catalog ||
      typeof catalog.type !== 'string' ||
      !/^[a-z0-9_-]{1,40}$/i.test(catalog.type) ||
      typeof catalog.id !== 'string' ||
      !catalog.id.trim()
    ) continue;

    let combinations: Record<string, string>[] = [{}];
    let missingRequiredExtra = false;

    for (const extra of Array.isArray(catalog.extra) ? catalog.extra : []) {
      if (!extra || typeof extra.name !== 'string' || !extra.name.trim()) continue;
      const options = Array.isArray(extra.options)
        ? [...new Set(extra.options
            .filter((option): option is string | number =>
              (typeof option === 'string' && option.trim() !== '') ||
              (typeof option === 'number' && Number.isFinite(option)))
            .map(String))]
        : [];

      if (options.length === 0) {
        if (extra.isRequired === true) {
          missingRequiredExtra = true;
          break;
        }
        continue;
      }

      const expanded: Record<string, string>[] = [];
      for (const combination of combinations) {
        for (const option of options) {
          expanded.push({ ...combination, [extra.name]: option });
          if (expanded.length >= maxCombinationsPerCatalog) break;
        }
        if (expanded.length >= maxCombinationsPerCatalog) break;
      }
      combinations = expanded;
    }

    // A required field with no advertised choices cannot be queried safely.
    if (missingRequiredExtra) continue;
    for (const extraParams of combinations) {
      entries.push({ type: catalog.type, id: catalog.id.trim(), extraParams });
    }
  }
  return entries;
}

/** Catalog response -> channel list. */
export function metasToChannels(data: unknown, catalogType = 'tv'): TvChannel[] {
  const metas = (data as { metas?: unknown } | null)?.metas;
  if (!Array.isArray(metas)) return [];

  const channels: TvChannel[] = [];
  for (const entry of metas) {
    const m = entry as {
      id?: unknown;
      name?: unknown;
      title?: unknown;
      poster?: unknown;
      background?: unknown;
      logo?: unknown;
    } | null;
    if (!m || (typeof m.id !== 'string' && typeof m.id !== 'number') || m.id === '') continue;
    const title = [m.name, m.title].find((t): t is string => typeof t === 'string' && t.trim() !== '');
    const image = [m.poster, m.background, m.logo]
      .find((value): value is string => typeof value === 'string' && /^https?:\/\//i.test(value));
    channels.push({
      id: String(m.id),
      title: (title ?? 'Channel').trim(),
      catalogType,
      ...(image ? { image } : {})
    });
  }
  return channels;
}

/**
 * Return every browser-playable stream, ranked by preference.
 * HTTP(S) is required by the browser player; protocol-relative URLs are normalized to HTTPS.
 */
export function pickStreams(data: unknown): PlayableStream[] {
  const streams = (data as { streams?: unknown } | null)?.streams;
  if (!Array.isArray(streams)) return [];

  const candidates: Array<{ result: PlayableStream; rank: number; index: number }> = [];
  const seen = new Set<string>();

  for (let index = 0; index < streams.length; index += 1) {
    const entry = streams[index];
    if (!entry || typeof entry !== 'object') continue;
    const stream = entry as Record<string, unknown>;
    const rawUrl = [stream.url, stream.externalUrl].find(
      (value): value is string => typeof value === 'string' && value.trim() !== ''
    );
    if (!rawUrl) continue;

    const trimmedUrl = rawUrl.trim();
    const url = trimmedUrl.startsWith('//') ? `https:${trimmedUrl}` : trimmedUrl;
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
    if (isBlockedUrl(url) || /torrent|magnet/i.test(url)) continue;

    const key = url;
    if (seen.has(key)) continue;
    seen.add(key);

    const rank = /\.m3u8(?:[?#]|$)/i.test(url)
      ? 0
      : /pengu\.uk\/play/i.test(url)
        ? 1
        : 2;
    const explicitIframe = stream.isIframe;
    const streamType = String(stream.type || '').toLowerCase();
    const isIframe = typeof explicitIframe === 'boolean'
      ? explicitIframe
      : streamType === 'iframe' || /pengu\.uk\/play/i.test(url);

    candidates.push({
      result: { ...stream, url, isIframe } as PlayableStream,
      rank,
      index
    });
  }

  return candidates
    .sort((left, right) => left.rank - right.rank || left.index - right.index)
    .map((candidate) => candidate.result);
}

/** Backwards-compatible single-stream helper for existing callers. */
export function pickStream(data: unknown): PlayableStream | null {
  return pickStreams(data)[0] ?? null;
}
