import { useState, useRef, useEffect } from 'react';
import HLS from 'hls.js';
import { VideoPlayer } from './VideoPlayer';
import { PPV_STREAMS } from './ppvData';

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

const valid = (v: string) => /^tt\d{7,8}$/.test(v);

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
  const [isPPV, setIsPPV] = useState(false);
  const [tmdbQuery, setTmdbQuery] = useState('');
  const [tmdbResults, setTmdbResults] = useState<any[]>([]);
  const [tmdbLoading, setTmdbLoading] = useState(false);
  const [submitAfterIdUpdate, setSubmitAfterIdUpdate] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const idInputRef = useRef<HTMLInputElement>(null);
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

  // Load sports TV channels - fetch from GitHub IPTV and penguplay
  useEffect(() => {
    const loadLiveChannels = async () => {
      const channels: LiveChannel[] = [];
      let gitChannels: LiveChannel[] = [];
      
      try {
        // Fetch from GitHub Free-TV IPTV
        const gitRes = await fetch('https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8');
        const gitText = await gitRes.text();
        const lines = gitText.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.startsWith('#EXTINF:')) {
            const nameMatch = line.match(/tvg-name="([^"]+)"/);
            const channelMatch = line.match(/,(.+)$/);
            const title = nameMatch?.[1] || channelMatch?.[1] || 'Stream';
            const url = lines[i + 1]?.trim();
            if (url && url.startsWith('http')) {
              channels.push({ title: title.trim(), url });
              i++;
            }
          }
        }
        
        // Limit and dedupe GitHub channels
        gitChannels = channels.slice(0, 150).filter((ch, idx, arr) => 
          arr.findIndex(c => c.url === ch.url) === idx
        );
      } catch (err) {
        console.error('Failed to fetch GitHub IPTV:', err);
      }
      
      // Add comprehensive penguplay live sports channels
      const penguLiveChannels: LiveChannel[] = [
        { title: '⚽ 433', url: 'https://framextv.fun/embed/433' },
        { title: '⚽ Bundesliga', url: 'https://framextv.fun/embed/bundesliga' },
        { title: '⚽ Champions League', url: 'https://framextv.fun/embed/champions-league' },
        { title: '⚽ Copa del Rey', url: 'https://framextv.fun/embed/copa-del-rey' },
        { title: '⚽ Coppa Italia', url: 'https://framextv.fun/embed/coppa-italia' },
        { title: '⚽ Coupe de France', url: 'https://framextv.fun/embed/coupe-de-france' },
        { title: '⚽ DFB Pokal', url: 'https://framextv.fun/embed/dfb-pokal' },
        { title: '⚽ EFL Championship', url: 'https://framextv.fun/embed/efl-championship' },
        { title: '⚽ Europa League', url: 'https://framextv.fun/embed/europa-league' },
        { title: '⚽ FA Cup', url: 'https://framextv.fun/embed/fa-cup' },
        { title: '⚽ La Liga', url: 'https://framextv.fun/embed/laliga' },
        { title: '⚽ League Cup', url: 'https://framextv.fun/embed/league-cup' },
        { title: '⚽ Ligue 1', url: 'https://framextv.fun/embed/ligue1' },
        { title: '⚽ Ligue 2', url: 'https://framextv.fun/embed/ligue2' },
        { title: '⚽ MLS', url: 'https://framextv.fun/embed/mls' },
        { title: '⚽ Premier League', url: 'https://framextv.fun/embed/premier-league' },
        { title: '⚽ Serie A', url: 'https://framextv.fun/embed/seriea' },
        { title: '⚽ Serie B', url: 'https://framextv.fun/embed/serieb' },
        { title: '⚽ Super Cup', url: 'https://framextv.fun/embed/super-cup' },
        { title: '⚾ MLB', url: 'https://framextv.fun/embed/mlb' },
        { title: '🏀 College Basketball', url: 'https://framextv.fun/embed/cbb' },
        { title: '🏀 NBA', url: 'https://framextv.fun/embed/nba' },
        { title: '🏈 College Football', url: 'https://framextv.fun/embed/cfb' },
        { title: '🏈 NFL', url: 'https://framextv.fun/embed/nfl' },
        { title: '🏈 UFC/MMA', url: 'https://framextv.fun/embed/ufc' },
        { title: '🏒 Hockey', url: 'https://framextv.fun/embed/hockey' },
        { title: '🏒 NHL', url: 'https://framextv.fun/embed/nhl' },
        { title: '🏌️ Golf', url: 'https://framextv.fun/embed/golf' },
        { title: '🏌️ PGA Tour', url: 'https://framextv.fun/embed/pga' },
        { title: '🎾 Tennis', url: 'https://framextv.fun/embed/tennis' },
        { title: '🎾 US Open', url: 'https://framextv.fun/embed/us-open' },
        { title: '🎾 Wimbledon', url: 'https://framextv.fun/embed/wimbledon' },
        { title: '🏐 Volleyball', url: 'https://framextv.fun/embed/volleyball' },
        { title: '🏈 XFL', url: 'https://framextv.fun/embed/xfl' },
        { title: '🥎 Softball', url: 'https://framextv.fun/embed/softball' },
        { title: '🥊 Boxing', url: 'https://framextv.fun/embed/boxing' },
        { title: '🏌️ DP World Tour', url: 'https://framextv.fun/embed/dp-world-tour' },
        { title: '📺 Pengu TV Sports', url: 'https://framextv.fun/embed/pengu-sports' },
        { title: '🏏 Cricket', url: 'https://framextv.fun/embed/cricket' },
        { title: '🏈 Rugby', url: 'https://framextv.fun/embed/rugby' },
        { title: '🎯 Darts', url: 'https://framextv.fun/embed/darts' },
        { title: '🎱 Snooker', url: 'https://framextv.fun/embed/snooker' },
      ];
      
      // Fetch from iptv-org/iptv
      let iptvOrgChannels: LiveChannel[] = [];
      try {
        const iptvRes = await fetch('https://iptv-org.github.io/iptv/index.m3u');
        const iptvText = await iptvRes.text();
        const iptvLines = iptvText.split('\n');
        
        for (let i = 0; i < iptvLines.length; i++) {
          const line = iptvLines[i];
          if (line.startsWith('#EXTINF:')) {
            const nameMatch = line.match(/tvg-name="([^"]+)"/) || line.match(/group-title="([^"]+)"/);
            const channelMatch = line.match(/,(.+)$/);
            const title = nameMatch?.[1] || channelMatch?.[1] || 'Stream';
            const url = iptvLines[i + 1]?.trim();
            if (url && url.startsWith('http')) {
              iptvOrgChannels.push({ title: title.trim(), url });
              i++;
            }
          }
        }
        // Limit and dedupe iptv-org channels
        iptvOrgChannels = iptvOrgChannels.slice(0, 300).filter((ch, idx, arr) => 
          arr.findIndex(c => c.url === ch.url) === idx
        );
      } catch (err) {
        console.error('Failed to fetch iptv-org:', err);
      }
      
      // Combine all channels from three sources
      const allChannels = [...gitChannels, ...iptvOrgChannels, ...penguLiveChannels];
      
      // Dedupe: keep sports channels (from penguLiveChannels) even with duplicate URLs,
      // but remove duplicate non-sports channels and generic names
      const genericNames = new Set(['General', 'Entertainment', 'News', 'Music', 'Movies', 'Series', 'Sports', 'Documentary', 'Education', 'Kids', 'Undefined', 'Unknown', 'Live', 'TV', 'Stream']);
      const sportsTitles = new Set(penguLiveChannels.map(ch => ch.url));
      const titleSeen = new Set<string>();
      const urlSeen = new Set<string>();
      const dedupedChannels = allChannels.filter(ch => {
        const isSports = sportsTitles.has(ch.url);
        const isDuplicate = urlSeen.has(ch.url);
        const isGeneric = genericNames.has(ch.title);
        const titleDuplicate = titleSeen.has(ch.title);
        
        if (isGeneric) return false;
        
        if (isSports) {
          urlSeen.add(ch.url);
          titleSeen.add(ch.title);
          return true;
        }
        
        if (!isDuplicate && !titleDuplicate) {
          urlSeen.add(ch.url);
          titleSeen.add(ch.title);
          return true;
        }
        
        return false;
      }).sort((a, b) => a.title.localeCompare(b.title));
      
      if (dedupedChannels.length > 0) {
        setLiveChannels(dedupedChannels);
      } else {
        // Fallback if all fail
        const fallback = penguLiveChannels.sort((a, b) => a.title.localeCompare(b.title));
        setLiveChannels(fallback);
      }
    };
    loadLiveChannels();
  }, []);

  // Fetch PPV streams from API with smart refresh when unlocked
  const [ppvStreams, setPpvStreams] = useState<any[]>([]);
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
    const inLink = v.match(/title\/(tt\d+)/);
    if (inLink) v = inLink[1];
    else if (/^\d/.test(v) && type !== 'anime') v = 'tt' + v;
    return v;
  };

  const handleIdChange = (val: string) => {
    const tidied = tidy(val, contentType);
    setImdbId(tidied);
    const isBad = contentType === 'anime' ? false : (tidied.length > 1 && !/^tt\d{0,8}$/.test(tidied));
    setIdValid(isBad ? 'bad' : (valid(tidied) ? 'ok' : 'neutral'));
  };

  const handleIdBlur = () => {
    if (imdbId !== '' && !valid(imdbId)) {
      setIdValid('bad');
    }
  };

  const label = (q: Query) => q.type === 'series' ? `${q.id} · S${q.season} E${q.episode}` : q.id;

  const handleRecentClick = (q: Query) => {
    setContentType(q.type);
    setImdbId(q.id);
    if (q.type === 'series') {
      setSeason(String(q.season));
      setEpisode(String(q.episode));
    }
    setIdValid('neutral');
    setTimeout(() => formRef.current?.requestSubmit(), 0);
  };

  const handleTmdbSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmdbQuery.trim()) return;
    (document.activeElement as HTMLElement | null)?.blur(); // close the phone keyboard

    setTmdbLoading(true);
    try {
      const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(tmdbQuery)}`);
      const data = await res.json();
      setTmdbResults(data.results || []);
    } catch (err) {
      console.error('TMDB search error:', err);
      setTmdbResults([]);
    } finally {
      setTmdbLoading(false);
    }
  };

  const selectTmdbResult = async (result: any) => {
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
    if (contentType !== 'anime' && !valid(tidied)) {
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

  // Listen to frameXTV player events for state tracking
  useEffect(() => {
    const handlePlayerMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data?.event?.startsWith('frameXTV:')) return;

      switch (data.event) {
        case 'frameXTV:ready':
          console.log('Player ready:', data.title, data.mediaType, data.id);
          break;
        case 'frameXTV:progress':
          // Save progress to localStorage
          try {
            localStorage.setItem(
              `progress:${data.mediaType}:${data.id}`,
              JSON.stringify(data)
            );
          } catch {}
          break;
        case 'frameXTV:episodechange':
          console.log(`Switched to S${data.season}E${data.episode}`);
          break;
        case 'frameXTV:play':
        case 'frameXTV:pause':
        case 'frameXTV:ended':
          console.log(data.event, data.currentTime, '/', data.duration);
          break;
      }
    };

    window.addEventListener('message', handlePlayerMessage);
    return () => window.removeEventListener('message', handlePlayerMessage);
  }, []);

  const playStream = (stream: Stream) => {
    setSelectedStream(stream);
    setPlayerOpen(true);
  };

  const closePlayer = () => {
    setPlayerOpen(false);
  };

  return (
    <>
      <header style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <h1>
            <button onClick={() => window.location.href = '/'} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 'inherit', padding: 0 }}>
              <span className="icon">🎬</span>
            </button>
            <span className="title">Stream Finder</span>
          </h1>
          <p>Powered by Azprect</p>
        </div>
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
            top: '16px',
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
          onMouseEnter={(e) => {
            const btn = e.target as HTMLButtonElement;
            btn.style.transform = 'scale(1.05)';
          }}
          onMouseLeave={(e) => {
            const btn = e.target as HTMLButtonElement;
            btn.style.transform = 'scale(1)';
          }}
          title="Toggle live TV channels"
        >
          📺
        </button>
      </header>

      <main>
        {!tvMode && (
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
            placeholder={contentType === 'anime' ? "Anime ID (AniList/TMDB)" : "IMDb ID (e.g., tt1375666 or 1375666)"}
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

        {playerOpen && selectedStream && (
          <div className="player-modal open">
            <div className="player-container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>
                {selectedStream.title || selectedStream.name}
              </h2>
              <button
                onClick={closePlayer}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text)',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  padding: 0,
                  width: '32px',
                  height: '32px'
                }}
              >
                ×
              </button>
            </div>
            <VideoPlayer
              url={selectedStream.url || selectedStream.externalUrl}
              title={selectedStream.title || selectedStream.name}
              isLive={selectedStream.url?.includes('framextv') || liveChannels.some(ch => ch.url === selectedStream.url)}
              isIframe={selectedStream.isIframe}
            />
            </div>
          </div>
        )}

        {!tvMode && (
        <>
        {!loading && streams.length === 0 && !message && (
          <div className="status">
            Enter an IMDb ID and search to find streams
          </div>
        )}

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
        )}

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

        {(tvMode || showLiveTV) && liveChannels.length > 0 && (
          <>
            <div style={{ marginTop: '48px', marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ marginBottom: 0, fontSize: '1.2rem', fontWeight: 700 }}>📺 Channels</h2>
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '12px' }}>
                  {liveChannels
                    .filter((channel, idx, arr) => {
                      const title = channel.title.toLowerCase();
                      const isDuplicate = ['general', 'entertainment', 'news'].some(dup => title.includes(dup));
                      if (isDuplicate) return false;
                      return arr.findIndex(c => c.title === channel.title) === idx && channel.title.toLowerCase().includes(tvSearchQuery.toLowerCase());
                    })
                    .map((channel, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedStream({ 
                      title: channel.title, 
                      url: channel.url, 
                      externalUrl: channel.url,
                      isIframe: channel.url.includes('framextv') || channel.url.includes('pengu.uk/play')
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
                  <span style={{ fontSize: '1.5rem' }}>📡</span>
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
                            isIframe: true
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

      {!tvMode && (
        <footer>
          <form onSubmit={handleTmdbSearch}>
            <input
              type="text"
              placeholder="Search TMDB..."
              enterKeyHint="search"
              value={tmdbQuery}
              onChange={(e) => setTmdbQuery(e.target.value)}
            />
            <button
              type="submit"
              disabled={tmdbLoading}
            >
              {tmdbLoading ? '⏳' : '🔍'}
            </button>
          </form>
          {tmdbResults.length > 0 && (
            <div>
              {tmdbResults.slice(0, 5).map((result, idx) => (
                <button
                  key={idx}
                  onClick={() => selectTmdbResult(result)}
                >
                  <div>{result.title || result.name}</div>
                  <div>
                    {result.media_type === 'tv' ? '📺 Series' : result.media_type === 'movie' ? '🎬 Movie' : ''}
                    {result.release_date && ` • ${new Date(result.release_date).getFullYear()}`}
                  </div>
                </button>
              ))}
            </div>
          )}
          <div>
            Search data from TMDB; not endorsed by TMDB.
          </div>
        </footer>
      )}
    </>
  );
}
