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

/** Return every catalog with a usable type and ID, including catalogs with required extras. */
export function addonCatalogEntries(manifest: unknown): Array<{ type: string; id: string }> {
  const catalogs = (manifest as { catalogs?: unknown } | null)?.catalogs;
  if (!Array.isArray(catalogs)) return [];

  const entries: Array<{ type: string; id: string }> = [];
  for (const entry of catalogs) {
    const catalog = entry as { type?: unknown; id?: unknown } | null;
    if (
      !catalog ||
      typeof catalog.type !== 'string' ||
      !/^[a-z0-9_-]{1,40}$/i.test(catalog.type) ||
      typeof catalog.id !== 'string' ||
      !catalog.id.trim()
    ) continue;

    entries.push({ type: catalog.type, id: catalog.id.trim() });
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
 * Pick the best playable stream from /stream/tv/<id>.json.
 * Prefers HLS, then Pengu play links, then other direct http(s) URLs. Never FrameXTV, torrents or magnets.
 */
export function pickStream(data: unknown): PlayableStream | null {
  const streams = (data as { streams?: unknown } | null)?.streams;
  if (!Array.isArray(streams)) return null;

  let best: { url: string; rank: number } | null = null;
  for (const entry of streams) {
    const s = entry as { url?: unknown; externalUrl?: unknown } | null;
    const url = [s?.url, s?.externalUrl].find((u): u is string => typeof u === 'string' && u !== '');
    if (!url || !/^https?:\/\//i.test(url)) continue;
    if (isBlockedUrl(url) || /torrent|magnet/i.test(url)) continue;

    const rank = /\.m3u8(?:[?#]|$)/i.test(url) ? 0 : url.includes('pengu.uk/play') ? 1 : 2;
    if (!best || rank < best.rank) best = { url, rank };
  }
  return best ? { url: best.url, isIframe: best.url.includes('pengu.uk/play') } : null;
}
