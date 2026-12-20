import React, { useCallback, useEffect, useMemo, useState } from 'react';

type MediaType = 'movie' | 'series';
type Tab = 'streams' | 'embeds' | 'subtitles' | 'downloads' | 'sources' | 'health';

export interface VylaPlayback {
  title?: string;
  name?: string;
  url: string;
  externalUrl?: string;
  isIframe?: boolean;
  type?: string;
  quality?: string;
  server?: string;
  source?: string;
  sourceKey?: string;
  sourceLabel?: string;
  headers?: Record<string, string>;
  audio?: string;
  skipProxy?: boolean;
  skipVerify?: boolean;
}

interface VylaStreamCandidate extends Partial<VylaPlayback> {
  label?: string;
  allUrls?: VylaStreamCandidate[];
}

interface VylaSource {
  key: string;
  label: string;
  timeout?: number;
  retries?: number;
  dedicated?: boolean;
  disabled?: boolean;
}

interface VylaEmbed {
  key: string;
  label: string;
  movie?: string;
  tv?: string;
  ads?: boolean;
}

interface VylaEmbedUrl {
  key: string;
  label: string;
  ads?: boolean;
  url: string;
}

interface VylaSubtitle {
  label: string;
  file: string;
  type: string;
  source?: string;
}

interface VylaDownload {
  source: string;
  label: string;
  url: string;
  quality?: string;
  type?: string;
  headers?: Record<string, string>;
}

interface VylaHealth {
  ok: boolean;
  movie?: boolean;
  tv?: boolean;
  ms: number | null;
}

interface VylaStatus {
  installed: boolean;
  sourceCount: number;
  dedicatedCount: number;
  aggregatorCount: number;
  embedTemplateCount: number;
  downloadSourceCount: number;
}

interface VylaPanelProps {
  mediaId: string;
  mediaType: MediaType;
  season?: number;
  episode?: number;
  onPlay: (stream: VylaPlayback) => void;
}

const API = '/api/vyla';

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success === false) {
    throw new Error(payload?.error || `Vyla request failed (${response.status})`);
  }
  return payload as T;
}

function qs(values: Record<string, string | number | undefined | null>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  });
  const value = params.toString();
  return value ? `?${value}` : '';
}

function isDirectMedia(url: string) {
  return /\.(?:mp4|m4v|webm|mkv|mov|avi|m3u8|ts|mp3|m4a|aac|ogg|oga|opus|flac|wav|ogv|mpeg|mpg|m2ts|mts|3gp|3g2|f4v|wmv|asf)(?:[?#]|$)/i.test(url);
}

function normalizeDownloads(value: unknown): VylaDownload[] {
  const items = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : [];
  return items.filter((item): item is VylaDownload =>
    !!item &&
    typeof item === 'object' &&
    typeof (item as VylaDownload).url === 'string' &&
    /^https?:\/\//i.test((item as VylaDownload).url)
  );
}

function mergeDownloads(current: VylaDownload[], incoming: unknown): VylaDownload[] {
  const seen = new Set(current.map(item => item.url));
  const added = normalizeDownloads(incoming).filter(item => {
    if (seen.has(item.url)) return false;
    seen.add(item.url);
    return true;
  });
  return [...added, ...current];
}

const panelStyle: React.CSSProperties = {
  margin: '24px 0', padding: '18px', border: '1px solid var(--line, rgba(170,200,230,.2))',
  borderRadius: '17px', background: 'rgba(12,27,44,.78)', color: 'var(--text, #eaf2fb)',
  boxShadow: '0 12px 35px rgba(0,0,0,.18)', minWidth: 0
};
const buttonStyle: React.CSSProperties = {
  border: '1px solid rgba(150,190,230,.22)', borderRadius: '9px', padding: '8px 12px',
  color: 'inherit', background: 'rgba(60,100,145,.22)', cursor: 'pointer', fontSize: '.78rem'
};
const activeButtonStyle: React.CSSProperties = {
  ...buttonStyle, background: 'rgba(66,139,212,.42)', borderColor: 'rgba(115,184,246,.6)'
};
const mutedStyle: React.CSSProperties = { color: 'var(--muted, #9db0c4)', fontSize: '.78rem' };
const rowStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
  flexWrap: 'wrap', padding: '10px 0', borderBottom: '1px solid rgba(150,190,230,.10)'
};

export function VylaPanel({ mediaId, mediaType, season, episode, onPlay }: VylaPanelProps) {
  const [tab, setTab] = useState<Tab>('streams');
  const [status, setStatus] = useState<VylaStatus | null>(null);
  const [sources, setSources] = useState<VylaSource[]>([]);
  const [downloadSources, setDownloadSources] = useState<VylaSource[]>([]);
  const [embedTemplates, setEmbedTemplates] = useState<VylaEmbed[]>([]);
  const [streams, setStreams] = useState<VylaPlayback[]>([]);
  const [failures, setFailures] = useState<Array<{ sourceKey: string; sourceLabel: string; error: string }>>([]);
  const [embeds, setEmbeds] = useState<VylaEmbedUrl[]>([]);
  const [subtitles, setSubtitles] = useState<VylaSubtitle[]>([]);
  const [downloads, setDownloads] = useState<VylaDownload[]>([]);
  const [health, setHealth] = useState<Record<string, VylaHealth>>({});
  const [sourceFilter, setSourceFilter] = useState<'all' | 'dedicated' | 'aggregator'>('all');
  const [adsFilter, setAdsFilter] = useState<'all' | 'false' | 'true'>('false');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [catalogError, setCatalogError] = useState('');

  const mediaQuery = useMemo(() => qs({
    type: mediaType,
    season: mediaType === 'series' ? season || 1 : undefined,
    episode: mediaType === 'series' ? episode || 1 : undefined
  }), [mediaType, season, episode]);

  const hasId = /^\d{1,16}$/.test(mediaId) || /^tt\d{5,12}$/.test(mediaId);

  const loadCatalogs = useCallback(async () => {
    setCatalogError('');
    try {
      const [statusResult, sourceResult, downloadSourceResult, embedResult] = await Promise.all([
        request<{ installed: boolean; sourceCount: number; dedicatedCount: number; aggregatorCount: number; embedTemplateCount: number; downloadSourceCount: number; success: boolean }>('/status'),
        request<{ sources: VylaSource[] }>('/sources'),
        request<{ sources: VylaSource[] }>('/download-sources'),
        request<{ embeds: VylaEmbed[] }>('/embeds')
      ]);
      setStatus(statusResult);
      setSources(sourceResult.sources || []);
      setDownloadSources(downloadSourceResult.sources || []);
      setEmbedTemplates(embedResult.embeds || []);
    } catch (err: any) {
      setCatalogError(err?.message || 'Could not load the Vyla catalogs.');
    }
  }, []);

  useEffect(() => { void loadCatalogs(); }, [loadCatalogs]);

  const run = useCallback(async (name: string, action: () => Promise<void>) => {
    setBusy(name);
    setError('');
    try {
      await action();
    } catch (err: any) {
      setError(err?.message || 'Vyla request failed.');
    } finally {
      setBusy(null);
    }
  }, []);

  const resolveOneSource = (source: VylaSource) => run(`source:${source.key}`, async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ stream: VylaStreamCandidate | null }>(
      `/stream/${encodeURIComponent(source.key)}/${encodeURIComponent(mediaId)}${mediaQuery}`
    );
    const response = result.stream;
    const candidates = response?.allUrls?.length
      ? response.allUrls
      : response?.url ? [response] : [];
    const mapped = candidates
      .filter((item): item is VylaStreamCandidate & { url: string } => typeof item.url === 'string')
      .map((item): VylaPlayback => ({
        ...item,
        title: item.label || `${source.label}${item.quality ? ` · ${item.quality}` : ''}`,
        name: item.label || source.label,
        sourceKey: source.key,
        sourceLabel: source.label,
        isIframe: item.isIframe ?? !isDirectMedia(item.url)
      }));
    setStreams(current => [
      ...mapped.filter(item => !current.some(existing => existing.url === item.url)),
      ...current
    ]);
    setTab('streams');
    if (!mapped.length) throw new Error(`${source.label} returned no stream candidate.`);
  });

  const probeOneSource = (source: VylaSource) => run(`probe:${source.key}`, async () => {
    const result = await request<VylaHealth>(`/health/${encodeURIComponent(source.key)}`);
    setHealth(current => ({ ...current, [source.key]: result }));
  });

  const generateOneEmbed = (embed: VylaEmbed) => run(`embed:${embed.key}`, async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ url: string }>(
      `/embed-url/${encodeURIComponent(embed.key)}/${encodeURIComponent(mediaId)}${mediaQuery}`
    );
    const entry = { key: embed.key, label: embed.label, ads: !!embed.ads, url: result.url };
    setEmbeds(current => [entry, ...current.filter(item => item.key !== entry.key)]);
    setTab('embeds');
  });

  const downloadOneSource = (source: VylaSource) => run(`download:${source.key}`, async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ downloads: VylaDownload | VylaDownload[] | null }>(
      `/download/${encodeURIComponent(source.key)}/${encodeURIComponent(mediaId)}${mediaQuery}`
    );
    const found = normalizeDownloads(result.downloads);
    setDownloads(current => mergeDownloads(current, found));
    setTab('downloads');
    if (!found.length) throw new Error(`${source.label} returned no download results.`);
  });

  const resolveStreams = () => run('streams', async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{
      streams: VylaPlayback[];
      failures: Array<{ sourceKey: string; sourceLabel: string; error: string }>;
      providersQueried: number;
      providersWithStreams: number;
    }>(`/resolve/${encodeURIComponent(mediaId)}${mediaQuery}`);
    setStreams(result.streams || []);
    setFailures(result.failures || []);
    setTab('streams');
  });

  // Resolve providers automatically whenever a valid TMDB/IMDb title or
  // selected TV episode changes. Ignore stale responses if the user selects
  // another title before the previous provider queries finish.
  useEffect(() => {
    if (!hasId) {
      setStreams([]);
      setFailures([]);
      setBusy(current => current === 'streams' ? null : current);
      return;
    }

    let active = true;
    setBusy('streams');
    setError('');
    setStreams([]);
    setFailures([]);
    setEmbeds([]);
    setSubtitles([]);
    setDownloads([]);

    request<{
      streams: VylaPlayback[];
      failures: Array<{ sourceKey: string; sourceLabel: string; error: string }>;
    }>(`/resolve/${encodeURIComponent(mediaId)}${mediaQuery}`)
      .then((result) => {
        if (!active) return;
        setStreams(result.streams || []);
        setFailures(result.failures || []);
        setTab('streams');
      })
      .catch((err: any) => {
        if (active) setError(err?.message || 'Automatic stream resolution failed.');
      })
      .finally(() => {
        if (active) setBusy(current => current === 'streams' ? null : current);
      });

    return () => { active = false; };
  }, [mediaId, mediaType, season, episode, mediaQuery, hasId]);

  const loadEmbeds = () => run('embeds', async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ embeds: VylaEmbedUrl[] }>(
      `/embed-urls/${encodeURIComponent(mediaId)}${mediaQuery}${mediaQuery ? '&' : '?'}ads=${adsFilter}`
    );
    setEmbeds(result.embeds || []);
    setTab('embeds');
  });

  const loadSubtitles = () => run('subtitles', async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ subtitles: VylaSubtitle[] }>(`/subtitles/${encodeURIComponent(mediaId)}${mediaQuery}`);
    setSubtitles(result.subtitles || []);
    setTab('subtitles');
  });

  const loadDownloads = () => run('downloads', async () => {
    if (!hasId) throw new Error('Choose a movie or TV title first.');
    const result = await request<{ downloads: VylaDownload | VylaDownload[] | null }>(`/downloads/${encodeURIComponent(mediaId)}${mediaQuery}`);
    const found = normalizeDownloads(result.downloads);
    setDownloads(found);
    setTab('downloads');
    if (!found.length) setError('No download results were returned by the configured SDK providers.');
  });

  const probeHealth = () => run('health', async () => {
    const result = await request<{ health: Record<string, VylaHealth> }>('/health');
    setHealth(result.health || {});
    setTab('health');
  });

  const filteredSources = useMemo(() => sources.filter((source) => {
    if (source.disabled) return false;
    if (sourceFilter === 'dedicated') return !!source.dedicated;
    if (sourceFilter === 'aggregator') return !source.dedicated;
    return true;
  }), [sources, sourceFilter]);

  const play = (item: VylaPlayback, label?: string) => {
    onPlay({
      ...item,
      title: item.title || label || item.name || item.sourceLabel || 'Vyla stream',
      name: item.name || label || item.sourceLabel || 'Vyla stream',
      externalUrl: item.externalUrl || item.url,
      isIframe: item.isIframe ?? !isDirectMedia(item.url)
    });
  };

  const setTabAndRefresh = (next: Tab) => {
    setTab(next);
    if (next === 'sources' && sources.length === 0) void loadCatalogs();
  };

  return (
    <section style={panelStyle} aria-label="Vyla media tools">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '9px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'inherit' }}>Vyla Media Engine</h2>
            <span style={{ ...mutedStyle, padding: '3px 8px', borderRadius: '999px', background: 'rgba(76,160,113,.16)' }}>
              {status?.installed ? 'Connected' : 'Checking SDK'}
            </span>
          </div>
          <p style={{ ...mutedStyle, margin: '5px 0 0' }}>
            Active providers, alternate embeds, subtitles, download sources and source health.
          </p>
        </div>
        <button type="button" style={buttonStyle} onClick={() => void loadCatalogs()} disabled={!!busy}>
          Refresh catalogs
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(115px,1fr))', gap: '8px', margin: '15px 0' }}>
        {[
          ['Active sources', status?.sourceCount ?? '—'],
          ['Dedicated', status?.dedicatedCount ?? '—'],
          ['Aggregators', status?.aggregatorCount ?? '—'],
          ['Embeds', status?.embedTemplateCount ?? '—'],
          ['Download sources', status?.downloadSourceCount ?? '—']
        ].map(([label, value]) => (
          <div key={String(label)} style={{ padding: '9px 11px', borderRadius: '10px', background: 'rgba(90,130,170,.12)', border: '1px solid rgba(150,190,230,.10)' }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 700 }}>{value}</div>
            <div style={mutedStyle}>{label}</div>
          </div>
        ))}
      </div>

      {catalogError && <p role="alert" style={{ color: '#ff9da9', fontSize: '.8rem' }}>{catalogError}</p>}
      {error && <p role="alert" style={{ color: '#ff9da9', fontSize: '.8rem' }}>{error}</p>}
      {!hasId && <p style={mutedStyle}>Search for a movie or TV title above to load title-specific Vyla results.</p>}

      <div style={{ display: 'flex', gap: '7px', flexWrap: 'wrap', margin: '12px 0' }}>
        <button type="button" style={busy === 'streams' ? activeButtonStyle : buttonStyle} onClick={resolveStreams} disabled={!hasId || !!busy}>
          {busy === 'streams' ? 'Resolving…' : 'Resolve streams'}
        </button>
        <button type="button" style={busy === 'embeds' ? activeButtonStyle : buttonStyle} onClick={loadEmbeds} disabled={!hasId || !!busy}>
          {busy === 'embeds' ? 'Loading…' : 'Load embeds'}
        </button>
        <button type="button" style={busy === 'subtitles' ? activeButtonStyle : buttonStyle} onClick={loadSubtitles} disabled={!hasId || !!busy}>
          {busy === 'subtitles' ? 'Searching…' : 'Find subtitles'}
        </button>
        <button type="button" style={busy === 'downloads' ? activeButtonStyle : buttonStyle} onClick={loadDownloads} disabled={!hasId || !!busy}>
          {busy === 'downloads' ? 'Searching…' : 'Find downloads'}
        </button>
        <button type="button" style={busy === 'health' ? activeButtonStyle : buttonStyle} onClick={probeHealth} disabled={!!busy}>
          {busy === 'health' ? 'Probing…' : 'Probe providers'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', borderBottom: '1px solid rgba(150,190,230,.13)', paddingBottom: '9px' }}>
        {([
          ['streams', `Streams (${streams.length})`],
          ['embeds', `Embeds (${embeds.length})`],
          ['subtitles', `Subtitles (${subtitles.length})`],
          ['downloads', `Downloads (${downloads.length})`],
          ['sources', `Sources (${sources.length})`],
          ['health', `Health (${Object.keys(health).length})`]
        ] as Array<[Tab, string]>).map(([value, label]) => (
          <button key={value} type="button" style={tab === value ? activeButtonStyle : buttonStyle} onClick={() => setTabAndRefresh(value)}>{label}</button>
        ))}
      </div>

      <div style={{ paddingTop: '8px', minWidth: 0 }}>
        {tab === 'streams' && (
          <>
            <div style={mutedStyle}>{streams.length ? `${streams.length} distinct stream candidates found.` : 'Resolve streams to query every active scraper. (not responsible for ads).'}</div>
            {streams.map((stream, index) => (
              <div key={`${stream.sourceKey || stream.name}-${stream.url}-${index}`} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '.84rem', fontWeight: 650, overflowWrap: 'anywhere' }}>{stream.title || stream.name || `Stream ${index + 1}`}</div>
                  <div style={mutedStyle}>{[stream.sourceLabel || stream.sourceKey, stream.quality, stream.type, stream.server].filter(Boolean).join(' · ')}</div>
                </div>
                <button type="button" style={buttonStyle} onClick={() => play(stream)}>Play</button>
              </div>
            ))}
            {failures.length > 0 && <details style={{ marginTop: '12px' }}>
              <summary style={{ ...mutedStyle, cursor: 'pointer' }}>{failures.length} providers did not return a stream</summary>
              {failures.map((failure) => <div key={failure.sourceKey} style={{ ...mutedStyle, padding: '5px 0' }}>{failure.sourceLabel}: {failure.error}</div>)}
            </details>}
          </>
        )}

        {tab === 'embeds' && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <span style={mutedStyle}>Embed tag:</span>
              {(['false', 'true', 'all'] as const).map((value) => (
                <button key={value} type="button" style={adsFilter === value ? activeButtonStyle : buttonStyle} onClick={() => setAdsFilter(value)}>
                  {value === 'false' ? 'Ad-free' : value === 'true' ? 'Tagged ads' : 'All'}
                </button>
              ))}
              <button type="button" style={buttonStyle} onClick={loadEmbeds} disabled={!hasId || !!busy}>Refresh URLs</button>
            </div>
            {embeds.map((embed) => (
              <div key={`${embed.key}-${embed.url}`} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '.84rem', fontWeight: 650 }}>{embed.label || embed.key}</div>
                  <div style={mutedStyle}>{embed.key} · {embed.ads ? 'ads tagged' : 'no ads tagged'}</div>
                  <div style={{ ...mutedStyle, overflowWrap: 'anywhere' }}>{embed.url}</div>
                </div>
                <button type="button" style={buttonStyle} onClick={() => play({ url: embed.url, title: embed.label, name: embed.key, isIframe: true })}>Play</button>
              </div>
            ))}
            {!embeds.length && <p style={mutedStyle}>Load embeds to generate movie or episode URLs.</p>}
          </>
        )}

        {tab === 'subtitles' && (
          <>
            {subtitles.map((subtitle, index) => (
              <div key={`${subtitle.file}-${index}`} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '.84rem', fontWeight: 650 }}>{subtitle.label || `Subtitle ${index + 1}`}</div>
                  <div style={mutedStyle}>{subtitle.type?.toUpperCase()} · {subtitle.source || 'Provider'}</div>
                </div>
                <a href={subtitle.file} target="_blank" rel="noopener noreferrer" style={{ ...buttonStyle, textDecoration: 'none' }}>Open track</a>
              </div>
            ))}
            {!subtitles.length && <p style={mutedStyle}>Find subtitles to query the configured subtitle providers.</p>}
          </>
        )}

        {tab === 'downloads' && (
          <>
            {downloads.map((download, index) => (
              <div key={`${download.url}-${index}`} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '.84rem', fontWeight: 650 }}>{download.label || download.source}</div>
                  <div style={mutedStyle}>{[download.source, download.quality, download.type].filter(Boolean).join(' · ')}</div>
                </div>
                <button
                  type="button"
                  style={buttonStyle}
                  onClick={() => {
                    // Open a tab immediately so the browser allows the delayed navigation.
                    const downloadTab = window.open('about:blank', '_blank');
                    window.setTimeout(() => {
                      if (downloadTab && !downloadTab.closed) {
                        downloadTab.location.href = download.url;
                      } else {
                        window.location.href = download.url;
                      }
                    }, 5000);
                  }}
                >
                  Download (wait 5s)
                </button>
              </div>
            ))}
            {!downloads.length && <p style={mutedStyle}>Find downloads to query enabled download providers.</p>}
          </>
        )}

        {tab === 'sources' && (
          <>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {(['all', 'dedicated', 'aggregator'] as const).map((value) => (
                <button key={value} type="button" style={sourceFilter === value ? activeButtonStyle : buttonStyle} onClick={() => setSourceFilter(value)}>
                  {value === 'all' ? 'All' : value === 'dedicated' ? 'Dedicated' : 'Aggregators'}
                </button>
              ))}
            </div>
            {filteredSources.map((source) => (
              <div key={source.key} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '.84rem', fontWeight: 650 }}>{source.label}</div>
                  <div style={mutedStyle}>{source.key} · {source.dedicated ? 'Dedicated' : 'Aggregator'}{source.timeout ? ` · ${source.timeout}ms timeout` : ''}</div>
                </div>
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  <button type="button" style={buttonStyle} onClick={() => probeOneSource(source)} disabled={!!busy}>Probe</button>
                  <button type="button" style={buttonStyle} onClick={() => resolveOneSource(source)} disabled={!hasId || !!busy}>Resolve</button>
                </div>
              </div>
            ))}
            <h3 style={{ fontSize: '.88rem', margin: '17px 0 5px' }}>Download provider catalog</h3>
            {downloadSources.map((source) => (
              <div key={source.key} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontSize: '.82rem', fontWeight: 600 }}>{source.label}</div><div style={mutedStyle}>{source.key}</div></div>
                <button type="button" style={buttonStyle} onClick={() => downloadOneSource(source)} disabled={!hasId || !!busy}>Query</button>
              </div>
            ))}
            <h3 style={{ fontSize: '.88rem', margin: '17px 0 5px' }}>Embed template catalog</h3>
            {embedTemplates.map((embed) => (
              <div key={embed.key} style={rowStyle}>
                <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontSize: '.82rem', fontWeight: 600 }}>{embed.label}</div><div style={mutedStyle}>{embed.key} · {embed.ads ? 'Ads tagged' : 'No ads tagged'}</div></div>
                <button type="button" style={buttonStyle} onClick={() => generateOneEmbed(embed)} disabled={!hasId || !!busy}>Generate</button>
              </div>
            ))}
          </>
        )}

        {tab === 'health' && (
          <>
            {Object.entries(health).map(([key, value]) => (
              <div key={key} style={rowStyle}>
                <div style={{ fontSize: '.84rem', fontWeight: 650 }}>{key}</div>
                <div style={{ ...mutedStyle, color: value.ok ? '#79d5a2' : '#ff9da9' }}>
                  {value.ok ? `Online · ${value.ms ?? '—'}ms · movie ${value.movie ? 'yes' : 'no'} · TV ${value.tv ? 'yes' : 'no'}` : 'Offline'}
                </div>
              </div>
            ))}
            {!Object.keys(health).length && <p style={mutedStyle}>Probe providers to check source responsiveness.</p>}
          </>
        )}
      </div>
    </section>
  );
}

export default VylaPanel;
