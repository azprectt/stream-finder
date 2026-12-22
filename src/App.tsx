import { useState, useRef, useEffect } from 'react';
import HLS from 'hls.js';
import { VideoPlayer } from './VideoPlayer';
import VylaPanel from './VylaPanel';
import { PPV_STREAMS } from './ppvData';
import heroBackground from '../portal-hero.webp';

interface Stream {
  title?: string;
  name?: string;
  url?: string;
  externalUrl?: string;
  type?: string;
  quality?: string;
  language?: string;
  description?: string;
  poster?: string;
  imdbID?: string;
  isIframe?: boolean;
  isPPVStream?: boolean;
  [key: string]: unknown;
}

// Get manifest URLs from secure backend
async function getManifestUrls(): Promise<string[]> {
  try {
    const res = await fetch('/api/streams/manifest');
    const data = await res.json();
    return data.urls || [];
  } catch (err) {
    console.error('Failed to load manifest URLs:', err);
    return [];
  }
}

interface StreamResponse {
  streams: Stream[];
}

interface PPVStream {
  name: string;
  starts_at: number;
  ends_at: number;
  always_live: number;
  iframe: string;
  poster?: string;
}

interface PPVCategory {
  category: string;
  streams: PPVStream[];
}

interface Query {
  type: 'movie' | 'series' | 'anime';
  id: string;
  season?: number;
  episode?: number;
}

interface LiveChannel {
  title: string;
  url: string;
  image?: string;
  id?: string;
  tvgId?: string;
  group?: string;
  country?: string;
  language?: string;
  languages?: string[];
  source?: 'pengu' | 'highfly' | 'flixnest' | 'free-tv' | 'iptv-org';
  catalogType?: string;
}

interface EpgProgram {
  title: string;
  start: number;
  stop: number;
}

const isEventChannel = (title: string) =>
  /\bvs\.?\b|\bversus\b|\s@\s/i.test(title);

// Hide channels whose names are prefixed with TV or clock emojis.
const hasHiddenChannelPrefix = (title: string) =>
  /^\s*(?:📺|[\u{1F550}-\u{1F567}]|⏰|⌚|⏱️?|⏲️?|🕰️?|⏳|⌛)/u.test(title);

const isSportsProgram = (title: string) =>
  /\b(nba|wnba|nfl|mlb|nhl|ncaa|ufc|fifa|mls|premier league|champions league|basketball|football|baseball|hockey|soccer|tennis|golf|boxing|racing|motorsport)\b/i.test(title);

interface AniListResult {
  id: number;
  title: { english?: string; romaji?: string; native?: string };
  coverImage?: { medium?: string };
  startDate?: { year?: number };
  format?: string;
  episodes?: number;
}

interface TMDBResult {
  id: number;
  title?: string;
  name?: string;
  media_type: 'movie' | 'tv' | 'person';
  poster_path?: string;
  overview?: string;
  release_date?: string;
  first_air_date?: string;
  external_ids?: { imdb_id?: string };
}

const MANIFEST_URLS = [
  'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D/manifest.json',
  'https://cncverse.dpdns.org/u/p_aea9adv2j73xlu/manifest.json'
];

async function findStreams(query: Query): Promise<Stream[] | null> {
  // Handle anime with dedicated sources
  if (query.type === 'anime') {
    const id = query.id;
    const episode = query.episode || 1;
    const streams: Stream[] = [];
    
    // AniSrc SUB
    streams.push({
      name: `🎌 AniSrc (SUB) - Ep ${episode}`,
      url: `https://anisrc.ru/embed/anime/${id}/${episode}?autoplay=0&autonext=1&theme=ocean`,
      isIframe: true,
      type: 'anime',
      quality: 'SUB'
    });
    
    // AniSrc DUB
    streams.push({
      name: `🎌 AniSrc (DUB) - Ep ${episode}`,
      url: `https://anisrc.ru/embed/anime/${id}/${episode}-dub?autoplay=0&autonext=1&theme=ocean`,
      isIframe: true,
      type: 'anime',
      quality: 'DUB'
    });
    
    // Marin
    streams.push({
      name: `🌊 Marin - Ep ${episode}`,
      url: `https://marin.moe/embed/anime/${id}/${episode}`,
      isIframe: true,
      type: 'anime'
    });
    
    return streams.length > 0 ? streams : null;
  }
  
  // Handle movies and series through backend API (with deduplication and all 4 sources)
  try {
    const streamId = `${query.id}${query.season ? `:${query.season}:${query.episode || 1}` : ''}`;
    const res = await fetch(`/api/streams/search?id=${query.id}&type=${query.type}${query.season ? `&season=${query.season}` : ''}${query.episode ? `&episode=${query.episode}` : ''}`);
    const data = await res.json();
    return data.streams && data.streams.length > 0 ? data.streams : null;
  } catch (err) {
    console.error('Stream search error:', err);
  }
  return null;
}

async function findStreamsOld(query: Query): Promise<Stream[] | null> {
  // Handle anime separately with multiple sources
  if (query.type === 'anime') {
    const id = query.id;
    const episode = query.episode || 1;
    
    // Create multiple anime sources
    const streams: Stream[] = [];
    
    // anisrc.ru with responsive container and customization
    const anisrcUrl = `https://anisrc.ru/embed/anime/${id}/${episode}?autoplay=0&autonext=1&theme=ocean`;
    streams.push({
      title: `Anime - AniSrc (SUB)`,
      url: anisrcUrl,
      isIframe: true,
      type: 'anime',
      quality: 'SUB'
    });
    
    // anisrc.ru DUB version
    const anisrcDubUrl = `https://anisrc.ru/embed/anime/${id}/${episode}-dub?autoplay=0&autonext=1&theme=ocean`;
    streams.push({
      title: `Anime - AniSrc (DUB)`,
      url: anisrcDubUrl,
      isIframe: true,
      type: 'anime',
      quality: 'DUB'
    });
    
    // FMOV as backup
    const fmovUrl = `https://fmov.my/embed/anime/${id}/${query.season || 1}/${episode}`;
    streams.push({
      title: `Anime - FMOV`,
      url: fmovUrl,
      isIframe: true,
      type: 'anime'
    });
    
    return streams;
  }

  let id = query.id;
  if (!id.startsWith('tt')) {
    id = `tt${id}`;
  }

  let endpoint = `/stream/movie/${id}.json`;
  if (query.type === 'series') {
    endpoint = `/stream/series/${id}:${query.season}:${query.episode}.json`;
  }

  // Direct API calls to streaming sources
  const MANIFEST_URLS = [
    'https://pengu.uk/%7B%22auth_token%22%3A%2246UZ76T76tmn5aSNZp9kzDXYtyn89Fh_2JvExlgiZtI%22%7D',
    'https://cncverse.dpdns.org/u/p_aea9adv2j73xlu',
    'https://st.111477.xyz/config/aHR0cHM6Ly9hLjExMTQ3Ny54eXov',
    'https://hdhub.thevolecitor.qzz.io/eyJ0b3Jib3giOiJ1bnNldCIsInF1YWxpdGllcyI6IjIxNjBwLDEwODBwLDcyMHAiLCJzb3J0IjoiZGVzYyIsImNhdGFsb2dzIjoiIn0'
  ];
  
  try {
    const promises = MANIFEST_URLS.map(url =>
      fetch(`${url}${endpoint}`)
        .then(r => r.ok ? r.json() : null)
        .then(data => data?.streams || [])
        .catch(() => [])
    );
    
    const results = await Promise.all(promises);
    let allStreams = results.flat();

    // Filter out sports/TV streams for movies (not series)
    if (query.type === 'movie') {
      const sportsKeywords = ['⚽', '🏀', '🎾', '⚾', '🏈', '🎯', '🎱', '🏒', '🥊', 'sports', 'espn', 'nfl', 'nba', 'premier', 'bundesliga', 'champions', 'laliga', 'serie', 'ligue', 'mls'];
      allStreams = allStreams.filter(stream => {
        const title = (stream.title || stream.name || '').toLowerCase();
        return !sportsKeywords.some(keyword => title.includes(keyword));
      });
    }

    return allStreams.length > 0 ? allStreams : null;
  } catch (err) {
    console.error('Stream search error:', err);
    return null;
  }
}

// IMDb IDs use the tt prefix; numeric movie/series IDs are TMDB IDs.
const valid = (v: string) => /^tt\d{7,8}$/.test(v) || /^\d{1,12}$/.test(v);

export default function App() {
  const [contentType, setContentType] = useState<'movie' | 'series' | 'anime'>('movie');
  const [imdbId, setImdbId] = useState('');
  const [season, setSeason] = useState('1');
  const [episode, setEpisode] = useState('1');
  const [streams, setStreams] = useState<Stream[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [idValid, setIdValid] = useState<'ok' | 'bad' | 'neutral'>('neutral');
  const [liveChannels, setLiveChannels] = useState<LiveChannel[]>([]);
  const [showLiveTV, setShowLiveTV] = useState(false);
  const [tvMode, setTvMode] = useState(false);
  const [sportsClickCount, setSportsClickCount] = useState(0);
  const [showPPVSecret, setShowPPVSecret] = useState(false);
  const [ppvRefreshKey, setPpvRefreshKey] = useState(0);
  const [idShaking, setIdShaking] = useState(false);
  const [history, setHistory] = useState<Query[]>([]);
  const [selectedStream, setSelectedStream] = useState<Stream | null>(null);
  const [playerOpen, setPlayerOpen] = useState(false);
  const [tvSearchQuery, setTvSearchQuery] = useState('');
  const [tvError, setTvError] = useState('');
  const [isPPV, setIsPPV] = useState(false);
  const [tmdbQuery, setTmdbQuery] = useState('');
  const [tmdbResults, setTmdbResults] = useState<any[]>([]);
  const [aniListResults, setAniListResults] = useState<AniListResult[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [submitAfterIdUpdate, setSubmitAfterIdUpdate] = useState(false);
  const [epgPrograms, setEpgPrograms] = useState<Record<string, EpgProgram>>({});
  const [tvSortMode, setTvSortMode] = useState<'az' | 'group'>('az');
  const [popularItems, setPopularItems] = useState<TMDBResult[]>([]);
  const [popularLoading, setPopularLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/tmdb/popular')
      .then((response) => {
        if (!response.ok) throw new Error(`Popular titles request failed: ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (active && Array.isArray(data.results)) {
          setPopularItems(data.results.filter((item: TMDBResult) =>
            (item.media_type === 'movie' || item.media_type === 'tv') && !!item.poster_path
          ).slice(0, 12));
        }
      })
      .catch((error) => console.warn('Could not load popular TMDB titles:', error))
      .finally(() => {
        if (active) setPopularLoading(false);
      });
    return () => { active = false; };
  }, []);

  const formRef = useRef<HTMLFormElement>(null);
  const idInputRef = useRef<HTMLInputElement>(null);
  const streamsAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loading && (streams.length > 0 || message)) {
      streamsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, streams.length, message]);
  useEffect(() => {
  if (!submitAfterIdUpdate) return;

  setSubmitAfterIdUpdate(false);
  formRef.current?.requestSubmit();
}, [imdbId, submitAfterIdUpdate]);

  const KEY = 'streamFinderRecent';

  // Load recent searches
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem(KEY) || '[]');
      setHistory(Array.isArray(list) ? list : []);
    } catch {}
  }, []);

  // Load live TV channels from all three sources
useEffect(() => {
  const loadLiveChannels = async () => {
    const [gitResult, penguResult, iptvResult, epgResult, channelMetadataResult, feedMetadataResult] = await Promise.allSettled([
      fetch('https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8').then(r => {
        if (!r.ok) throw new Error('Free-TV playlist request failed');
        return r.text();
      }),
      fetch('/api/tv/channels').then(r => r.json()),
      fetch('https://iptv-org.github.io/iptv/index.m3u').then(r => {
        if (!r.ok) throw new Error('IPTV-org playlist request failed');
        return r.text();
      }),
      fetch('/api/epg/current').then(r => r.json()),
      fetch('https://iptv-org.github.io/api/channels.json').then(r => {
        if (!r.ok) throw new Error('Channel metadata request failed');
        return r.json();
      }),
      fetch('https://iptv-org.github.io/api/feeds.json').then(r => {
        if (!r.ok) throw new Error('Feed metadata request failed');
        return r.json();
      })
    ]);

    const parseM3U = (text: string, source: 'free-tv' | 'iptv-org'): LiveChannel[] => {
      const result: LiveChannel[] = [];
      const lines = text.split('\n');

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];

        if (!line.startsWith('#EXTINF:')) continue;

        const nameMatch = line.match(/tvg-name="([^"]+)"/);
        const idMatch = line.match(/tvg-id="([^"]+)"/);
        const logoMatch = line.match(/tvg-logo="([^"]+)"/);
        const groupMatch = line.match(/group-title="([^"]+)"/);
        const countryMatch = line.match(/tvg-country="([^"]+)"/i);
        const languageMatch = line.match(/tvg-language="([^"]+)"/i);
        const channelMatch = line.match(/,(.+)$/);

        const title = nameMatch?.[1] || channelMatch?.[1] || 'Stream';
        const url = lines[i + 1]?.trim();

        if (url?.startsWith('http')) {
          result.push({
            title: title.trim(),
            url,
            tvgId: idMatch?.[1],
            image: logoMatch?.[1],
            group: groupMatch?.[1] || 'Other',
            country: countryMatch?.[1],
            language: languageMatch?.[1],
            source
          });
          i++;
        }
      }

      return result;
    };

    const gitChannels =
      gitResult.status === 'fulfilled'
        ? parseM3U(gitResult.value, 'free-tv')
        : [];

    const iptvOrgChannels =
      iptvResult.status === 'fulfilled'
        ? parseM3U(iptvResult.value, 'iptv-org')
        : [];

    const penguLiveChannels: LiveChannel[] =
      penguResult.status === 'fulfilled'
        ? (penguResult.value.channels || []).map((ch: {
            id: string;
            title: string;
            image?: string;
            country?: string;
            language?: string;
            languages?: string[];
            source?: 'pengu' | 'highfly' | 'flixnest';
            catalogType?: string;
          }) => ({
            title: ch.title,
            url: `${ch.source === 'highfly' ? 'highfly-tv' : ch.source === 'flixnest' ? 'flixnest-tv' : 'pengu-tv'}:${ch.id}`,
            id: ch.id,
            catalogType: ch.catalogType || 'tv',
            image: ch.image,
            country: ch.country,
            language: ch.language,
            languages: ch.languages,
            group: ch.source === 'highfly' ? 'Sports' : undefined,
            source: ch.source || 'pengu'
          }))
        : [];

    if (epgResult.status === 'fulfilled') {
      setEpgPrograms(epgResult.value.programmes || {});
    }

    const allChannels = [
      ...gitChannels,
      ...iptvOrgChannels,
      ...penguLiveChannels
    ];

    // IPTV-org stores broadcast languages on FEEDS, not CHANNELS.
    // Join each playlist channel to its channel metadata and then to the
    // channel's feeds to identify English and Russian broadcasts correctly.
    const englishSpeakingCountries = new Set([
      'ai', 'ag', 'au', 'bs', 'bb', 'bz', 'bm', 'bw', 'vg', 'ca', 'ky',
      'dm', 'fj', 'gm', 'gh', 'gd', 'gu', 'gy', 'in', 'ie', 'jm', 'ke',
      'ki', 'ls', 'lr', 'mw', 'mt', 'mh', 'mu', 'fm', 'ms', 'na', 'nr',
      'nz', 'ng', 'pk', 'pw', 'pg', 'ph', 'rw', 'kn', 'lc', 'vc', 'ws',
      'sc', 'sl', 'sg', 'sb', 'za', 'ss', 'sz', 'tz', 'to', 'tt', 'tv',
      'ug', 'gb', 'us', 'vu', 'zm', 'zw'
    ]);
    type ChannelMetadata = {
      id?: string;
      name?: string;
      alt_names?: string[];
      country?: string;
    };
    type FeedMetadata = {
      channel?: string;
      languages?: string[];
    };
    const channelMetadata: ChannelMetadata[] =
      channelMetadataResult.status === 'fulfilled' && Array.isArray(channelMetadataResult.value)
        ? channelMetadataResult.value
        : [];
    const feedMetadata: FeedMetadata[] =
      feedMetadataResult.status === 'fulfilled' && Array.isArray(feedMetadataResult.value)
        ? feedMetadataResult.value
        : [];

    const normalizeChannelName = (name: string) =>
      name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '');
    const metadataById = new Map<string, ChannelMetadata>();
    const metadataByName = new Map<string, ChannelMetadata>();
    const feedLanguagesByChannel = new Map<string, Set<string>>();

    channelMetadata.forEach(meta => {
      if (meta.id) metadataById.set(meta.id.toLowerCase(), meta);
      [meta.name, ...(meta.alt_names || [])].filter(Boolean).forEach(name => {
        const normalized = normalizeChannelName(name as string);
        if (normalized && !metadataByName.has(normalized)) {
          metadataByName.set(normalized, meta);
        }
      });
    });

    feedMetadata.forEach(feed => {
      if (!feed.channel) return;
      const channelId = feed.channel.toLowerCase();
      const languages = feedLanguagesByChannel.get(channelId) || new Set<string>();
      (feed.languages || []).forEach(language => languages.add(language.toLowerCase()));
      feedLanguagesByChannel.set(channelId, languages);
    });

    // Use IPTV-org's canonical channel name whenever its metadata matches.
    const metadataMatchedChannels = allChannels.map(channel => {
      if (channel.source === 'highfly' || channel.source === 'flixnest') return channel;

      const metadata = (channel.tvgId
        ? metadataById.get(channel.tvgId.toLowerCase())
        : undefined) || metadataByName.get(normalizeChannelName(channel.title));

      return metadata?.name?.trim()
        ? { ...channel, title: metadata.name.trim() }
        : channel;
    });

    const languageFilteredChannels = metadataMatchedChannels.filter(channel => {
      // Sports event catalogs do not carry IPTV-org broadcast language metadata.
      if (channel.source === 'highfly' || channel.source === 'flixnest') return true;

      const metadata = (channel.tvgId
        ? metadataById.get(channel.tvgId.toLowerCase())
        : undefined) || metadataByName.get(normalizeChannelName(channel.title));

      const languages = new Set<string>();
      (channel.languages || []).forEach(language => languages.add(language.toLowerCase()));
      if (channel.language) languages.add(channel.language.toLowerCase());
      if (metadata?.id) {
        (feedLanguagesByChannel.get(metadata.id.toLowerCase()) || new Set<string>())
          .forEach(language => languages.add(language));
      }
      if (channel.tvgId) {
        (feedLanguagesByChannel.get(channel.tvgId.toLowerCase()) || new Set<string>())
          .forEach(language => languages.add(language));
      }

      const country = (channel.country || metadata?.country || '').toLowerCase();
      const hasEnglishLanguage = languages.has('eng') || languages.has('en');
      const hasRussianLanguage = languages.has('rus') || languages.has('ru');

      // Use country only as a fallback when no feed/language metadata exists.
      // Do not relabel a known French/Spanish/etc. feed as English just because
      // it is broadcast from an English-speaking country.
      const hasNoLanguageMetadata = languages.size === 0;
      const isEnglish =
        hasEnglishLanguage ||
        (hasNoLanguageMetadata && englishSpeakingCountries.has(country));
      const isRussian =
        hasRussianLanguage ||
        (hasNoLanguageMetadata && country === 'ru');

      return isRussian || (isEnglish && englishSpeakingCountries.has(country));
    });

    const seenUrls = new Set<string>();

    const dedupedChannels = languageFilteredChannels.filter(channel => {
      // Highfly and FlixNest catalog entries bypass title-prefix and URL deduplication.
      if (channel.source === 'highfly' || channel.source === 'flixnest') return true;
      if (hasHiddenChannelPrefix(channel.title)) return false;
      if (seenUrls.has(channel.url)) return false;

      seenUrls.add(channel.url);
      return true;
    });

    setLiveChannels(dedupedChannels);
  };

  loadLiveChannels();
}, []);
  // Fetch PPV streams from API with smart refresh when unlocked
  const [ppvStreams, setPpvStreams] = useState<PPVCategory[]>([]);
  const [ppvError, setPpvError] = useState(false);
  
  useEffect(() => {
    if (!showPPVSecret) return;
    
    const fetchPPVStreams = async () => {
      try {
        // Try external PPV API first
        const res = await fetch('https://api.ppv.st/api/streams');
        const data = await res.json();
        console.log('PPV API response:', data);
        if (data.success && data.streams) {
          setPpvStreams(data.streams);
          setPpvError(false);
        } else {
          throw new Error('Invalid response');
        }
      } catch (err) {
        // Fallback to backend PPV data
        try {
          const res = await fetch('/api/ppv');
          const data = await res.json();
          console.log('Using backend PPV data:', data.data?.streams);
          setPpvStreams(data.data?.streams || []);
          setPpvError(false);
        } catch (fallbackErr) {
          console.error('PPV fetch failed:', err, fallbackErr);
          setPpvError(true);
        }
      }
    };
    
    fetchPPVStreams();
    // Refresh every 30 seconds to avoid rate limiting
    const interval = setInterval(fetchPPVStreams, 30000);
    
    return () => clearInterval(interval);
  }, [showPPVSecret]);

  const saveHistory = (newHistory: Query[]) => {
    setHistory(newHistory);
    try {
      localStorage.setItem(KEY, JSON.stringify(newHistory));
    } catch {}
  };

  const tidy = (val: string, type?: string) => {
    let v = val.trim().toLowerCase();
    if (type === 'anime') {
      const aniListUrlId = v.match(/anilist\.co\/anime\/(\d+)/i) || v.match(/\/anime\/(\d+)/i);
      return aniListUrlId ? aniListUrlId[1] : v;
    }
    const inLink = v.match(/title\/(tt\d+)/);
    if (inLink) v = inLink[1];
    return v;
  };

  const handleIdChange = (val: string) => {
    const tidied = tidy(val, contentType);
    setImdbId(tidied);
    const isBad = contentType === 'anime'
      ? (tidied.length > 0 && !/^\d{1,10}$/.test(tidied))
      : (tidied.length > 1 && !/^(tt\d{0,8}|\d{0,12})$/.test(tidied));
    setIdValid(isBad ? 'bad' : (valid(tidied) ? 'ok' : 'neutral'));
  };

  const handleIdBlur = () => {
    if (imdbId !== '' && (contentType === 'anime' ? !/^\d{1,10}$/.test(imdbId) : !valid(imdbId))) {
      setIdValid('bad');
    }
  };

  const label = (q: Query) => q.type === 'series'
    ? `${q.id} · S${q.season} E${q.episode}`
    : q.type === 'anime' ? `${q.id} · Ep ${q.episode}` : q.id;

  const handleRecentClick = (q: Query) => {
    setContentType(q.type);
    setImdbId(q.id);
    if (q.type === 'series' || q.type === 'anime') {
      setSeason(String(q.season || 1));
      setEpisode(String(q.episode || 1));
    }
    setIdValid('neutral');
    setTimeout(() => formRef.current?.requestSubmit(), 0);
  };

  const handleTmdbSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmdbQuery.trim()) return;
    (document.activeElement as HTMLElement | null)?.blur(); // close the phone keyboard

    setTmdbLoading(true);
    setTmdbResults([]);
    setAniListResults([]);
    try {
      const [tmdbResponse, aniListResponse] = await Promise.all([
        fetch(`/api/tmdb/search?q=${encodeURIComponent(tmdbQuery)}`),
        fetch(`/api/anilist/search?q=${encodeURIComponent(tmdbQuery)}`)
      ]);
      const [tmdbData, aniListData] = await Promise.all([
        tmdbResponse.ok ? tmdbResponse.json() : Promise.resolve({ results: [] }),
        aniListResponse.ok ? aniListResponse.json() : Promise.resolve({ results: [] })
      ]);
      setTmdbResults(tmdbData.results || []);
      setAniListResults(aniListData.results || []);
    } catch (err) {
      console.error('Media search error:', err);
      setTmdbResults([]);
      setAniListResults([]);
    } finally {
      setTmdbLoading(false);
    }
  };

  const selectAniListResult = (result: AniListResult) => {
    setContentType('anime');
    setImdbId(String(result.id));
    setSeason('1');
    setEpisode('1');
    setTmdbQuery('');
    setTmdbResults([]);
    setAniListResults([]);
    setIdValid('neutral');
    if (window.innerWidth <= 640) formRef.current?.scrollIntoView({ block: 'start' });
    setSubmitAfterIdUpdate(true);
  };

  const selectTmdbResult = async (result: any) => {
    setAniListResults([]);
    const type = result.media_type === 'tv' ? 'series' : result.media_type === 'movie' ? 'movie' : 'movie';
    setContentType(type);
    setTmdbQuery('');
    setTmdbResults([]);
    setIdValid('neutral');
    // On phones, bring the search box to the top so the streams are on screen
    if (window.innerWidth <= 640) formRef.current?.scrollIntoView({ block: 'start' });
    
    try {
  const tmdbType = result.media_type === 'tv' ? 'tv' : 'movie';
  const res = await fetch(`/api/tmdb/details/${result.id}/${tmdbType}`);
  const details = await res.json();
  console.log('TMDB response:', details);
  console.log('IMDb ID:', details.imdb_id);
  console.log('Current result:', result);

  if (details.imdb_id) {
    setImdbId(details.imdb_id);
  } else {
    setImdbId(result.id.toString());
  }

  setSubmitAfterIdUpdate(true);

} catch (err) {
  console.error('Failed to fetch IMDb ID:', err);
  setImdbId(result.id.toString());
  setSubmitAfterIdUpdate(true);
}
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const tidied = tidy(imdbId, contentType);
    setImdbId(tidied);

    // Skip IMDb validation for anime
    if (contentType === 'anime' ? !/^\d{1,10}$/.test(tidied) : !valid(tidied)) {
      setIdValid('bad');
      setIdShaking(true);
      setTimeout(() => setIdShaking(false), 400);
      idInputRef.current?.focus();
      return;
    }

    setIdValid('neutral');
    const q: Query = { type: contentType, id: tidied };
    if (contentType === 'series') {
      q.season = Number(season);
      q.episode = Number(episode);
    } else if (contentType === 'anime') {
      q.season = Number(season);
      q.episode = Number(episode);
    }

    const newHistory = [q, ...history.filter(old => label(old) !== label(q))].slice(0, 5);
    saveHistory(newHistory);

    setStreams([]);
    setMessage('Searching for streams…');
    setLoading(true);

    try {
      const list = await findStreams(q);
      if (!list) {
        setMessage("Search isn't connected yet. Add your code to findStreams().");
        setStreams([]);
      } else {
        // Set IMDb ID on streams
        list.forEach(s => {
          s.imdbID = tidied;
        });
        setStreams(list);
        setMessage(list.length > 0 ? '' : 'No streams found for that ID.');
      }
    } catch (err) {
      setMessage('Something went wrong. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const playStream = (stream: Stream) => {
    setSelectedStream(stream);
    setPlayerOpen(true);
  };

  const closePlayer = () => {
    setPlayerOpen(false);
  };

  return (
    <>
      <header className="site-header">
        <div className="brand-lockup">
          <h1>
            <button onClick={() => window.location.href = '/'} aria-label="Stream Finder home" style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'inherit', padding: 0 }}>
              <span className="icon">🎬</span>
            </button>
            <span className="title">Stream Finder</span>
          </h1>
          <p>Powered by Azprect</p>
        </div>
        <nav className="top-nav" aria-label="Main navigation">
          <button type="button" aria-current={!tvMode ? 'page' : undefined} onClick={() => { setTvMode(false); setShowLiveTV(false); }}>
            Movies
          </button>
          <span className="nav-context">{tvMode ? 'LIVE TV' : 'DISCOVER'}</span>
        </nav>
        <button
          onClick={() => {
            const newCount = sportsClickCount + 1;
            setSportsClickCount(newCount);
            setTvMode(!tvMode);
            setShowLiveTV(!showLiveTV);
            if (!tvMode) {
              setStreams([]);
              setSelectedStream(null);
            }
            if (newCount % 5 === 0) {
              setShowPPVSecret(!showPPVSecret);
            }
          }}
          style={{
            position: 'absolute',
            top: '50%',
            left: '16px',
            background: tvMode ? 'var(--a)' : 'rgba(139,92,246,.2)',
            border: '1px solid var(--a)',
            color: 'white',
            padding: '8px 12px',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: 600,
            fontSize: '0.9rem',
            transition: 'all 0.2s ease',
            zIndex: 10
          }}
          title="Toggle live TV channels"
          aria-label="Toggle live TV channels"
        >
          <span className="tv-button-icon" aria-hidden="true">📺</span>
        </button>
      </header>

      <main className={tvMode ? 'live-tv-main' : 'home-main'}>
        {!tvMode && (
          <>
            <section className="home-hero">
              <div className="hero-visual" aria-hidden="true" style={{ backgroundImage: `url("${heroBackground}")` }}>
                
              </div>
              <div className="hero-copy">
                <div className="hero-eyebrow"><span /> STREAM FINDER</div>
                <h2>Find Your<br /><span>Next Watch</span></h2>
                <p>Search for any movie or TV show and start streaming instantly.</p>
                <div className="hero-search-wrap">
                  <form className="hero-search" onSubmit={handleTmdbSearch}>
                    <span className="search-glyph" aria-hidden="true">⌕</span>
                    <input
                      type="text"
                      placeholder="Search movies, TV shows, or anime..."
                      value={tmdbQuery}
                      onChange={(event) => setTmdbQuery(event.target.value)}
                      aria-label="Search movies, TV shows, and anime"
                    />
                    <button type="submit" disabled={tmdbLoading} aria-label="Search TMDB and AniList">
                      {tmdbLoading ? '…' : '➜'}
                    </button>
                  </form>
                  {(tmdbResults.length > 0 || aniListResults.length > 0) && (
                    <div className="tmdb-results">
                      {tmdbResults.filter((item) => item.media_type !== 'person').length > 0 && (
                        <>
                          <div className="media-result-label">Movies &amp; TV</div>
                          {tmdbResults.slice(0, 6).filter((item) => item.media_type !== 'person').map((item, index) => (
                        <button className="tmdb-result" type="button" key={item.id || index} onClick={() => selectTmdbResult(item)}>
                          {item.poster_path && <img src={`https://image.tmdb.org/t/p/w92${item.poster_path}`} alt="" />}
                          <span className="tmdb-result-copy">
                            <strong>{item.title || item.name}</strong>
                            <small>{item.media_type === 'tv' ? 'TV series' : 'Movie'}{item.release_date ? ` · ${item.release_date.slice(0, 4)}` : ''}</small>
                          </span>
                        </button>
                          ))}
                        </>
                      )}
                      {aniListResults.length > 0 && (
                        <>
                          <div className="media-result-label">Anime · AniList</div>
                          {aniListResults.slice(0, 6).map((item) => (
                            <button className="tmdb-result" type="button" key={`anilist-${item.id}`} onClick={() => selectAniListResult(item)}>
                              {item.coverImage?.medium && <img src={item.coverImage.medium} alt="" />}
                              <span className="tmdb-result-copy">
                                <strong>{item.title.english || item.title.romaji || item.title.native || `Anime ${item.id}`}</strong>
                                <small>{item.format || 'Anime'}{item.startDate?.year ? ` · ${item.startDate.year}` : ''} · AniList ID {item.id}</small>
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </section>

            <section className="popular-section">
              <div className="section-heading">
                <h2>Popular Movies &amp; Series</h2>
                <span className="section-meta">Updated from TMDB</span>
              </div>
              {popularLoading && popularItems.length === 0 ? (
                <p className="popular-loading">Loading popular titles…</p>
              ) : (
              <div className="poster-row">
                {popularItems.map((item) => (
                  <button className="poster-card" type="button" key={`${item.media_type}-${item.id}`} onClick={() => selectTmdbResult(item)}>
                    <img
                      className="poster-image"
                      src={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
                      alt={item.title || item.name || 'Movie poster'}
                      loading="lazy"
                    />
                    <span className="poster-shade">
                      <span className="poster-title">{item.title || item.name}</span>
                      <span className="poster-kind">{item.media_type === 'tv' ? 'TV Series' : 'Movie'}{item.release_date ? ` · ${item.release_date.slice(0, 4)}` : item.first_air_date ? ` · ${item.first_air_date.slice(0, 4)}` : ''}</span>
                    </span>
                  </button>
                ))}
              </div>
              )}
            </section>
          </>
        )}

        {!tvMode && (
        <details className="manual-search">
          <summary>Have an IMDb or TMDB ID? Open manual search</summary>
          <form ref={formRef} className={`search-box ${contentType === 'series' || contentType === 'anime' ? 'is-series' : ''}`} onSubmit={handleSubmit}>
          <select
            id="type"
            value={contentType}
            onChange={(e) => setContentType(e.target.value as 'movie' | 'series' | 'anime')}
          >
            <option value="movie">Movie</option>
            <option value="series">Series</option>
            <option value="anime">Anime</option>
          </select>
          <input
            ref={idInputRef}
            id="imdb"
            type="text"
            placeholder={contentType === 'anime' ? "AniList ID (e.g., 21)" : "IMDb or TMDB ID (e.g., tt1375666 or 550)"}
            value={imdbId}
            onChange={(e) => handleIdChange(e.target.value)}
            onBlur={handleIdBlur}
            className={idShaking ? 'shake' : idValid === 'ok' ? 'ok' : idValid === 'bad' ? 'bad' : ''}
            aria-invalid={idValid === 'bad'}
          />
          <div className="episode">
            <label>
              S<input id="season" type="number" min="1" max="99" value={season} onChange={(e) => setSeason(e.target.value)} />
            </label>
            <label>
              E<input id="episode" type="number" min="1" max="99" value={episode} onChange={(e) => setEpisode(e.target.value)} />
            </label>
          </div>
          <button type="submit">Search</button>
          </form>
        </details>
        )}
        <div className="hint" />

        {history.length > 0 && (
          <div className="recent">
            {history.map((q) => (
              <button
                key={label(q)}
                type="button"
                className="chip"
                onClick={() => handleRecentClick(q)}
              >
                {label(q)}
              </button>
            ))}
            <button type="button" className="chip clear" onClick={() => saveHistory([])}>
              Clear
            </button>
          </div>
        )}

        {!tvMode && contentType !== 'anime' && (
          <VylaPanel
            mediaId={imdbId}
            mediaType={contentType === 'series' ? 'series' : 'movie'}
            season={Number(season) || 1}
            episode={Number(episode) || 1}
            onPlay={(stream) => {
              setSelectedStream(stream as Stream);
              setPlayerOpen(true);
            }}
          />
        )}

        {playerOpen && selectedStream && (
          <div className="player-modal open">
            <div className="player-container">
              <div className="player-topbar">
                <h2>{selectedStream.title || selectedStream.name}</h2>
                <button type="button" onClick={closePlayer} aria-label="Close player">×</button>
              </div>
              <div className="player-layout">
                <div className="player-main">
                  <VideoPlayer
                    url={selectedStream.url || selectedStream.externalUrl}
                    title={selectedStream.title || selectedStream.name}
                    isLive={liveChannels.some(ch => ch.url === selectedStream.url)}
                    isIframe={selectedStream.isIframe}
                    isPPV={selectedStream.isPPVStream}
                  />
                </div>
                {streams.length > 0 && (
                  <aside className="source-rail">
                    <h3>Stream Sources</h3>
                    {streams.map((stream, index) => (
                      <button
                        type="button"
                        className={stream === selectedStream ? 'source-option active' : 'source-option'}
                        key={`${stream.name || stream.title || 'source'}-${index}`}
                        onClick={() => setSelectedStream(stream)}
                        title={stream.title || stream.name}
                      >
                        <span className="source-dot" />
                        <span className="source-name">{stream.title || stream.name || `Source ${index + 1}`}</span>
                        <span className="source-quality">{stream.quality || 'HD'}</span>
                      </button>
                    ))}
                  </aside>
                )}
              </div>
            </div>
          </div>
        )}

        {!tvMode && (
        <div ref={streamsAnchorRef} id="stream-results" className="stream-results-anchor">
        <>
        {loading && (
          <div className="status loading">
            Searching for streams…
          </div>
        )}

        {message && !loading && (
          <div className="status">
            {message}
          </div>
        )}
        </>

        {!tvMode && streams.length > 0 && (
          <>
            <h2 style={{ marginTop: '32px', marginBottom: '16px', fontSize: '1.1rem' }}>
              {streams.length} Stream{streams.length !== 1 ? 's' : ''} Found
            </h2>
            <ul className="results">
              {streams.map((stream, idx) => (
                <li key={idx} className="result" style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                  {stream.poster && (
                    <img src={stream.poster} alt={stream.title} style={{ width: '36px', height: '54px', objectFit: 'cover', borderRadius: '3px', flexShrink: 0 }} />
                  )}
                  <span style={{ flex: 1 }}>
                    {stream.title || stream.name}
                    {stream.quality && (
                      <div style={{ fontSize: '0.85rem', color: 'var(--muted)', marginTop: '4px' }}>
                        {stream.quality}
                        {stream.language && ` • ${stream.language}`}
                        {stream.type && ` • ${stream.type}`}
                      </div>
                    )}
                  </span>
                  <button
                    onClick={() => playStream(stream)}
                    style={{
                      background: 'var(--a)',
                      border: 0,
                      color: 'white',
                      padding: '8px 2px',
                      borderRadius: '3px',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                      whiteSpace: 'nowrap',
                      flexShrink: 0
                    }}
                  >
                    ▶
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        </div>
        )}

        {(tvMode || showLiveTV) && liveChannels.length > 0 && (
          <>
            <div className="tv-heading" style={{ marginTop: '48px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h2 style={{ marginBottom: 0, fontSize: '1.2rem', fontWeight: 700 }}>Live TV</h2>
                <p className="tv-subtitle">Watch live TV channels from around the world.</p>
              </div>
              {showPPVSecret && (
              <button
                onClick={() => setIsPPV(!isPPV)}
                style={{
                  background: isPPV ? 'var(--a)' : 'rgba(139,92,246,.2)',
                  border: '1px solid var(--a)',
                  color: 'white',
                  padding: '6px 12px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  transition: 'all 0.2s ease'
                }}
              >
                PPV (ADS)
              </button>
              )}
            </div>
            {!isPPV && (
              <>
                <input
                  type="text"
                  placeholder="Search channels..."
                  value={tvSearchQuery}
                  onChange={(e) => setTvSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: 'var(--panel)',
                    border: '1px solid var(--line)',
                    borderRadius: '8px',
                    color: 'var(--text)',
                    fontSize: '0.95rem',
                    fontFamily: 'inherit',
                    marginBottom: '16px',
                    boxSizing: 'border-box'
                  }}
                />
                {tvError && <p style={{ color: 'var(--error)', textAlign: 'center', margin: '0 0 12px' }}>{tvError}</p>}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px' }}>
                  {liveChannels
                    .filter(channel => {
  const title = channel.title.toLowerCase();

  if (!title.includes(tvSearchQuery.trim().toLowerCase())) return false;

  if (channel.source !== 'highfly' && channel.source !== 'flixnest' && isEventChannel(channel.title)) {
    const programme = channel.tvgId
      ? epgPrograms[channel.tvgId]
      : undefined;

    const now = Date.now();

    if (
      !programme ||
      programme.start > now ||
      programme.stop <= now ||
      !isSportsProgram(programme.title)
    ) {
      return false;
    }
  }

  return true;
})
.sort((a, b) => {
  if (tvSortMode === 'group') {
    return (a.group || 'Other').localeCompare(b.group || 'Other', undefined, { sensitivity: 'base' })
      || a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
  }

  return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
})
.map((channel, idx) => (
                <button
                  key={idx}
                  onClick={async () => {
                    setTvError('');
                    if ((channel.source === 'pengu' || channel.source === 'highfly' || channel.source === 'flixnest') && channel.id) {
                      try {
                        const res = await fetch(
                          `/api/tv/stream?id=${encodeURIComponent(channel.id)}&source=${channel.source}&type=${encodeURIComponent(channel.catalogType || 'tv')}`
                        );
                        const data = await res.json();
                        if (!res.ok || !data.url) throw new Error(data.error || 'No stream');
                        const alternatives: Stream[] = Array.isArray(data.streams) && data.streams.length > 0
                          ? data.streams.map((stream: Stream, index: number) => ({
                              ...stream,
                              title: stream.title || stream.name || `${channel.title} · Source ${index + 1}`,
                              url: stream.url || stream.externalUrl,
                              externalUrl: stream.externalUrl || stream.url
                            }))
                          : [{
                              title: channel.title,
                              url: data.url,
                              externalUrl: data.url,
                              isIframe: !!data.isIframe
                            }];
                        setStreams(alternatives);
                        setSelectedStream(alternatives[0]);
                        setPlayerOpen(true);
                      } catch (err) {
                        console.error(`${channel.source} channel failed:`, err);
                        setTvError(`Couldn't load "${channel.title}" right now. Try another channel.`);
                      }
                      return;
                    }
                    setSelectedStream({
                      title: channel.title,
                      url: channel.url,
                      externalUrl: channel.url,
                      isIframe: channel.url.includes('pengu.uk/play')
                    });
                    setPlayerOpen(true);
                  }}
                  style={{
                    aspectRatio: '1',
                    padding: '12px',
                    background: 'var(--panel)',
                    border: '1px solid var(--line)',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    color: 'var(--text)',
                    textAlign: 'center',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '8px',
                    transition: 'all 0.2s ease',
                    fontSize: '0.85rem',
                    fontWeight: 500
                  }}
                  onMouseEnter={(e) => {
                    const btn = e.target as HTMLButtonElement;
                    btn.style.background = 'rgba(139,92,246,.14)';
                    btn.style.borderColor = 'var(--a)';
                    btn.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    const btn = e.target as HTMLButtonElement;
                    btn.style.background = 'var(--panel)';
                    btn.style.borderColor = 'var(--line)';
                    btn.style.transform = 'translateY(0)';
                  }}
                >
                  {channel.image
                    ? <img className="channel-logo" src={channel.image} alt="" loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                    : <span className="channel-fallback">▣</span>}
                  <span style={{ wordBreak: 'break-word', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', maxHeight: '2.5em' }}>
                    {channel.title}
                  </span>
                </button>
              ))}
                </div>
              </>
            )}
            {showPPVSecret && isPPV && (
              <>
                {ppvError && <p style={{ color: 'var(--error)', textAlign: 'center', marginTop: '20px' }}>Unable to load PPV streams. Please try again.</p>}
                {!ppvError && ppvStreams.length === 0 && <p style={{ color: 'var(--text-secondary)', textAlign: 'center', marginTop: '20px' }}>No live streams available.</p>}
                {!ppvError && ppvStreams.length > 0 && (
                <div key={ppvRefreshKey} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px' }}>
                  {ppvStreams.flatMap(cat =>
                    cat.streams.filter(stream => {
                      if (stream.always_live === 1) return true;
                      const now = Math.floor(Date.now() / 1000);
                      return stream.starts_at <= now && now <= stream.ends_at;
                    }).map((stream, idx) => {
                      const now = Math.floor(Date.now() / 1000);
                      const isLive = stream.always_live === 1 || (stream.starts_at <= now && now <= stream.ends_at);
                      const streamTitle = isLive ? `${stream.name} (live)` : `${stream.name} (upcoming)`;
                      return (
                      <button
                        key={`${cat.category}-${idx}`}
                        onClick={() => {
                          setSelectedStream({
                            title: stream.name,
                            url: stream.iframe,
                            externalUrl: stream.iframe,
                            isIframe: true,
                            isPPVStream: true
                          });
                          setPlayerOpen(true);
                        }}
                        style={{
                          aspectRatio: '1',
                          padding: '12px',
                          background: 'var(--panel)',
                          border: '1px solid var(--line)',
                          borderRadius: '10px',
                          cursor: 'pointer',
                          color: 'var(--text)',
                          textAlign: 'center',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          alignItems: 'center',
                          gap: '8px',
                          transition: 'all 0.2s ease',
                          fontSize: '0.85rem',
                          fontWeight: 500
                        }}
                        onMouseEnter={(e) => {
                          const btn = e.target as HTMLButtonElement;
                          btn.style.background = 'rgba(139,92,246,.14)';
                          btn.style.borderColor = 'var(--a)';
                          btn.style.transform = 'translateY(-2px)';
                        }}
                        onMouseLeave={(e) => {
                          const btn = e.target as HTMLButtonElement;
                          btn.style.background = 'var(--panel)';
                          btn.style.borderColor = 'var(--line)';
                          btn.style.transform = 'translateY(0)';
                        }}
                      >
                        <span style={{ fontSize: '1.2rem', background: stream.poster ? `url(${stream.poster})` : 'linear-gradient(135deg, var(--a), rgba(139,92,246,.4))', backgroundSize: 'cover', backgroundPosition: 'center', width: '100%', height: '100%', borderRadius: '6px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                          <span style={{ wordBreak: 'break-word', overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', maxHeight: '2.5em', background: 'rgba(0,0,0,.6)', padding: '4px', borderRadius: '4px', textShadow: '0 1px 2px rgba(0,0,0,.8)' }}>
                            {streamTitle}
                          </span>
                        </span>
                      </button>
                    );
                    })
                  )}
                </div>
                )}
              </>
            )}
          </>
        )}
      </main>

    </>
  );
}
