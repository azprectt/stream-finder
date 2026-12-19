// some dedicated sources in the config may be wrong :shrug:

export const SOURCES = [
    {
        key: '3eyedraven',
        label: '3eyedraven',
        sourceFile: '3eyedraven',
        proxyParam: '3er',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: false,
        cdnHeaders: [{
            pattern: /3eyedraven\.watch/i,
            headers: {
                Referer: 'https://3eyedraven.watch/',
                Origin: 'https://3eyedraven.watch',
            },
        }],
    },

    {
        key: '4movies',
        label: '4Movies',
        sourceFile: '4movies',
        proxyParam: '4m',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /4movie\.in|aapanel\.devcorp\.me/i,
            headers: {
                Referer: 'https://4movie.in/',
                Origin: 'https://4movie.in',
            },
        }],
    },

    {
        key: '123anime',
        label: '123Anime',
        sourceFile: '123anime',
        proxyParam: 'a1',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: false,
        dedicated: true,
        cdnHeaders: [{
            pattern: /hlsx\d+cdn\.|burntburst\d+\.store|echovideo\.ru/i,
            headers: {
                Referer: 'https://play2.echovideo.ru/',
                Origin: 'https://play2.echovideo.ru',
            },
        }],
    },

    {
        key: '111477',
        label: '111477',
        sourceFile: '111477',
        proxyParam: 'a11',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /111477\.xyz/i,
            headers: {
                Referer: 'https://st.111477.xyz/',
                Origin: 'https://st.111477.xyz',
            },
        }],
    },

    {
        key: 'aether',
        label: 'Aether',
        sourceFile: 'aether',
        proxyParam: 'aet',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /raccoonunbutteredbagel\.zip|1x2\.space|kaxate\.fun|mechanicalserenity\.xyz|reelvault\.click|visionaryfounderslab\.site|goldenkite\.top|aether\.ist/i,
            headers: {
                Referer: 'https://aether.st/',
                Origin: 'https://aether.st',
            },
        }],
    },

    {
        key: 'allaboutmovies',
        label: 'AllAboutMovies',
        sourceFile: 'allaboutmovies',
        proxyParam: 'aam',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /lorenzo-rapattoni-pc\.workers\.dev/i,
            headers: {
                Referer: 'https://allaboutmovies.pages.dev/',
                Origin: 'https://allaboutmovies.pages.dev',
            },
        }],
    },

    {
        key: 'anizone',
        label: 'AniZone',
        sourceFile: 'anizone',
        proxyParam: 'anz',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /anizone\.to/i,
            headers: {
                Referer: 'https://anizone.to/',
                Origin: 'https://anizone.to',
            },
        }],
    },

    {
        key: 'anv',
        label: 'ANV',
        sourceFile: 'anv',
        proxyParam: 'anv',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /anv\.to/i,
            headers: {
                Referer: 'https://anv.to/',
                Origin: 'https://anv.to',
            },
        }],
    },

    {
        key: 'braflix',
        label: 'Braflix',
        sourceFile: 'braflix',
        proxyParam: 'bf',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /braflix\.dev/i,
            headers: {
                Referer: 'https://braflix.dev/',
                Origin: 'https://braflix.dev',
            },
        }],
    },

    {
        key: 'bingebang',
        label: 'BingeBang',
        sourceFile: 'bingebang',
        proxyParam: 'bb',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /bingebang\.st/i,
            headers: {
                Referer: 'https://bingebang.st/',
                Origin: 'https://bingebang.st',
            },
        }],
    },

    {
        key: 'castle',
        label: 'Castle',
        sourceFile: 'castle',
        proxyParam: 'cst',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'chillflix',
        label: 'ChillFlix',
        sourceFile: 'chillflix',
        proxyParam: 'cf',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /chillflix\.pw|chillflix\.lol|nextgencloudfabric\.com/i,
            headers: {
                Referer: 'https://www.chillflix.pw/',
                Origin: 'https://www.chillflix.pw',
            },
        }],
    },

    {
        key: 'cinebros',
        label: 'CineBros',
        sourceFile: 'cinebros',
        proxyParam: 'cb',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /cinebros\.net|medialink\.[a-z0-9-]+\.workers\.dev/i,
            headers: {
                Referer: 'https://cinebros.net/',
                Origin: 'https://cinebros.net',
            },
        }],
    },

    {
        key: 'cinecat',
        label: 'CineCat',
        sourceFile: 'cinecat',
        proxyParam: 'cc',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: false,
        dedicated: true,
        cdnHeaders: [{
            pattern: /zcdn3\.c3204a347-edge\.workers\.dev/i,
            headers: {
                Referer: 'https://cinecat.eu/',
                Origin: 'https://cinecat.eu',
            },
        }],
    },

    {
        key: 'cinesrc',
        label: 'CineSrc',
        sourceFile: 'cinesrc',
        proxyParam: 'cs',
        timeout: 35000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /cinesrc\.st/i,
            headers: {
                Referer: 'https://cinesrc.st/',
                Origin: 'https://cinesrc.st',
            },
        }],
    },

    {
        key: 'cno',
        label: 'Cno',
        sourceFile: 'cno',
        proxyParam: 'cno',
        timeout: 25000,
        jitter: 300,
        retries: 1,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /cno\.to/i,
            headers: {
                Referer: 'https://cno.to/',
                Origin: 'https://cno.to',
            },
        }],
    },

    {
        key: 'flaxmovies',
        label: 'FlaxMovies',
        sourceFile: 'flaxmovies',
        proxyParam: 'fx',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /themoviebox\.uk|vidrock\.|orbitingdreams\.xyz|fastcloud\.live|deton444eik\.com/i,
            headers: {
                Referer: 'https://themoviebox.uk/',
                Origin: 'https://themoviebox.uk',
            },
        }],
    },

    {
        key: 'fmovies4u',
        label: 'Fmovies4U',
        sourceFile: 'fmovies4u',
        proxyParam: 'fm4u',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /fmfau\.com/i,
            headers: {
                Referer: 'https://fmfau.com/',
                Origin: 'https://fmfau.com',
            },
        }],
    },

    {
        key: 'framextv',
        label: 'FrameXTV',
        sourceFile: 'framextv',
        proxyParam: 'fxt',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /framextv\.cc|streamos\.top|workers\.dev|films365\.org/i,
            headers: {
                Referer: 'https://framextv.cc/',
                Origin: 'https://framextv.cc',
            },
        }],
    },

    {
        key: 'fsonline',
        label: 'FSOnline',
        sourceFile: 'fsonline',
        proxyParam: 'fo',
        timeout: 20000,
        retries: 1,
        jitter: 0,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'hdhub',
        label: 'HDHub',
        sourceFile: 'hdhub',
        proxyParam: 'hdh',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'hicine',
        label: 'Hicine',
        sourceFile: 'hicine',
        proxyParam: 'hc',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'hexa',
        label: 'Hexa',
        sourceFile: 'hexa',
        proxyParam: 'hx',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /hexa\.su|flixer\.su/i,
            headers: {
                Referer: 'https://hexa.su/',
                Origin: 'https://hexa.su',
            },
        }],
    },

    {
        key: 'kickassanime',
        label: 'KickAssAnime',
        sourceFile: 'kickassanime',
        proxyParam: 'kaa',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /krussdomi\.com/i,
            headers: {
                Referer: 'https://kaa.lt/',
                Origin: 'https://kaa.lt',
            },
        }],
    },

    {
        key: 'hyper',
        label: 'Hyper',
        sourceFile: 'hyper',
        proxyParam: 'hyp',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /hakunaymatata\.com/i,
            headers: {
                Referer: 'https://mzfi.me/',
                Origin: 'https://mzfi.me',
            },
        }],
    },

    {
        key: 'kisskh',
        label: 'KissKH',
        sourceFile: 'kisskh',
        proxyParam: 'kk',
        timeout: 30000,
        jitter: 500,
        retries: 1,
        dedicated: true,
    },

    {
        key: 'lmscript',
        label: 'LMScript',
        sourceFile: 'lmscript',
        proxyParam: 'lmsc',
        timeout: 20000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'lookmovie',
        label: 'LookMovie',
        sourceFile: 'lookmovie',
        proxyParam: 'lm',
        timeout: 20000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        verifyHeaders: {
            'Accept-Language': 'en-US,en;q=0.9',
        },
    },

    {
        key: 'mapple',
        label: 'Mapple',
        sourceFile: 'mapple',
        proxyParam: 'mp',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /mapple\.fun/i,
            headers: {
                Referer: 'https://mapple.fun/',
                Origin: 'https://mapple.fun',
            },
        }],
    },

    {
        key: 'meowtv',
        label: 'MeowTV',
        sourceFile: 'meowtv',
        proxyParam: 'mtv',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /meowtv\.ru/i,
            headers: {
                Referer: 'https://meowtv.ru/',
                Origin: 'https://meowtv.ru',
            },
        }],
    },

    {
        key: 'movenerds',
        label: 'MoverNerds',
        sourceFile: 'movenerds',
        proxyParam: 'mnr',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /movenerds\.space/i,
            headers: {
                Referer: 'https://movenerds.space/',
                Origin: 'https://movenerds.space',
            },
        }],
    },

    {
        key: 'moviebox',
        label: 'MovieBox',
        sourceFile: 'moviebox',
        proxyParam: 'mb',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /mzfi\.me|net79\.cc/i,
            headers: {
                Referer: 'https://mzfi.me/',
            },
        }],
    },

    {
        key: 'movienerds',
        label: 'MovieNerds',
        sourceFile: 'movienerds',
        proxyParam: 'mvi',
        timeout: 35000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'movy',
        label: 'Movy',
        sourceFile: 'movy',
        proxyParam: 'mv',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /wecollege\.net|movy\.sx|goldenkite\.top/i,
            headers: {
                Referer: 'https://www.movy.sx/',
                Origin: 'https://www.movy.sx',
            },
        }],
    },

    {
        key: 'mynimeku',
        label: 'Mynimeku',
        sourceFile: 'mynimeku',
        proxyParam: 'mnk',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'net79',
        label: 'Net79',
        sourceFile: 'net79',
        proxyParam: 'n79',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'netplayz',
        label: 'NetPlayz',
        sourceFile: 'netplayz',
        proxyParam: 'npz',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /fcxmb\.com|hscow\.com/i,
            headers: {
                Referer: 'https://netplayz.icu/',
                Origin: 'https://netplayz.icu',
            },
        }],
    },

    {
        key: 'pengu',
        label: 'Pengu',
        sourceFile: 'pengu',
        proxyParam: 'pg',
        timeout: 25000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
        disabled: false,

    },

    {
        key: 'purstream',
        sourceFile: 'purstream',
        label: 'Purstream',
        proxyParam: 'ps',
        timeout: 20000,
        jitter: 500,
        retries: 2,
        dedicated: true,
    },

    {
        key: 'rivestream',
        label: 'RiveStream',
        sourceFile: 'rivestream',
        proxyParam: 'rs',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'streamrip',
        label: 'Streamrip',
        sourceFile: 'streamrip',
        proxyParam: 'srip',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /streamrip\.fun/i,
            headers: {
                Referer: 'https://streamrip.fun/',
                Origin: 'https://streamrip.fun',
            },
        }],
    },

    {
        key: 'subsl',
        label: 'SubSL',
        sourceFile: 'subsl',
        proxyParam: 'sbl',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },


    {
        key: 'taroflix',
        label: 'TaroFlix',
        sourceFile: 'taroflix',
        proxyParam: 'tf',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /starkio\.cyou|taroflix\.net|workers\.dev/i,
            headers: {
                Referer: 'https://taroflix.net/',
                Origin: 'https://taroflix.net',
            },
        }],
    },

    {
        key: 'tattooin',
        label: 'Tattooin',
        sourceFile: 'tattooin',
        proxyParam: 'tt',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'streamaggregator',
        label: 'StreamAggregator',
        sourceFile: 'streamaggregator',
        proxyParam: 'sa',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /streamaggregator\.in/i,
            headers: {
                Referer: 'https://streamaggregator.in/',
                Origin: 'https://streamaggregator.in',
            },
        }],
    },

    {
        key: 'thugtv',
        label: 'ThugTV',
        sourceFile: 'thugtv',
        proxyParam: 'tv',
        timeout: 30000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /thugtv\.online|fcxmb\.com|hscow\.com/i,
            headers: {
                Referer: 'https://thugtv.online/',
                Origin: 'https://thugtv.online',
            },
        }],
    },

    {
        key: 'todaytvseries',
        label: 'TodayTVSeries',
        sourceFile: 'todaytvseries',
        proxyParam: 'tts',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'torrentio',
        label: 'Torrentio',
        sourceFile: 'torrentio',
        proxyParam: 'tio',
        timeout: 30000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /torrentio\.to|fcxmb\.com/i,
            headers: {
                Referer: 'https://stream.vidplay.to/',
                Origin: 'https://stream.vidplay.to',
            },
        }],
    },

    {
        key: 'trendimovies',
        label: 'TrendiMovies',
        sourceFile: 'trendimovies',
        proxyParam: 'tm',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /trendimovies\.com|tgstream/i,
            headers: {
                Referer: 'https://trendimovies.com/',
                Origin: 'https://trendimovies.com',
            },
        }],
    },

    {
        key: 'vidapi',
        label: 'VidAPI',
        sourceFile: 'vidapi',
        proxyParam: 'va',
        timeout: 25000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
    },

    {
        key: 'vidbolt',
        label: 'VidBolt',
        sourceFile: 'vidbolt',
        proxyParam: 'vb',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /rousav\.tech|vidbolt\.xyz/i,
            headers: {
                Referer: 'https://vidbolt.xyz/',
                Origin: 'https://vidbolt.xyz',
            },
        }],
    },

    {
        key: 'vidcore',
        label: 'VidCore',
        sourceFile: 'vidcore',
        proxyParam: 'vc',
        timeout: 35000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /vidcore\.io/i,
            headers: {
                Referer: 'https://vidcore.io/',
                Origin: 'https://vidcore.io',
            },
        }],
    },

    {
        key: 'vidfast',
        label: 'VidFast',
        sourceFile: 'vidfast',
        proxyParam: 'vf',
        timeout: 35000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
        dedicated: true,
        cdnHeaders: [{
            pattern: /vidfast\.vc/i,
            headers: {
                Referer: 'https://vidfast.vc/',
                Origin: 'https://vidfast.vc',
            },
        }],
    },

    {
        key: 'vidflix',
        label: 'VidFlix',
        sourceFile: 'vidflix',
        proxyParam: 'vfl',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /vidflix\.club|followguchimany\.workers\.dev|hakunaymatata\.com|claritybusinessacademy\.site|fcxmb\.com/i,
            headers: {
                Referer: 'https://player.vidflix.club/',
                Origin: 'https://player.vidflix.club',
            },
        }],
    },

    {
        key: 'vidlink',
        label: 'Vidlink',
        sourceFile: 'vidlink',
        proxyParam: 'vl',
        timeout: 20000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'vidlux',
        label: 'VidLux',
        sourceFile: 'vidlux',
        proxyParam: 'vlx',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /vidlux\.xyz/i,
            headers: {
                Referer: 'https://vidlux.xyz/',
                Origin: 'https://vidlux.xyz',
            },
        }],
    },

    {
        key: 'vidly',
        label: 'Vidly',
        sourceFile: 'vidly',
        proxyParam: 'vdly',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /rousav\.tech|hakunaymatata\.com|johndoesdmc\.workers\.dev|vidly\.pro/i,
            headers: {
                Referer: 'https://vidly.pro/',
                Origin: 'https://vidly.pro',
            },
        }],
    },

    {
        key: 'vidora',
        label: 'Vidora',
        sourceFile: 'vidora',
        proxyParam: 'vd',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /vidoraplayer\.duckdns\.org/i,
            headers: {
                Referer: 'https://vidoraplayer.duckdns.org/',
                Origin: 'https://vidoraplayer.duckdns.org',
            },
        }],
    },

    {
        key: 'vidspark',
        label: 'VidSpark',
        sourceFile: 'vidspark',
        proxyParam: 'vsp',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /vidspark\.to|paretocdn\.site|netrocdn\.site/i,
            headers: {
                Referer: 'https://vidspark.to/',
                Origin: 'https://vidspark.to',
            },
        }],
    },

    {
        key: 'vidup',
        label: 'VidUp',
        sourceFile: 'vidup',
        proxyParam: 'vu',
        timeout: 35000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'vidvault',
        label: 'VidVault',
        sourceFile: 'vidvault',
        proxyParam: 'vv',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        dedicated: true,
    },

    {
        key: 'vidy',
        label: 'Vidy',
        sourceFile: 'vidy',
        proxyParam: 'vy',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /wecollege\.net|vidy\.st/i,
            headers: {
                Referer: 'https://www.vidy.st/',
                Origin: 'https://www.vidy.st',
            },
        }],
    },

    {
        key: 'vidzee',
        label: 'VidZee',
        sourceFile: 'vidzee',
        proxyParam: 'vz',
        timeout: 20000,
        sourcesTimeout: 10000,
        jitter: 400,
        retries: 3,
        dedicated: true,
        verifyHeaders: {
            Accept: '/',
            'Accept-Language': 'en-US,en;q=0.9',
            Referer: 'https://player.vidzee.wtf',
            Origin: 'https://player.vidzee.wtf',
        },
    },

    {
        key: 'vixsrc',
        label: 'VixSrc',
        sourceFile: 'vixsrc',
        proxyParam: 'vx',
        timeout: 35000,
        jitter: 0,
        retries: 2,
        multiUrl: false,
        dedicated: true,
        verifyHeaders: {
            Accept: 'application/json, text/javascript, /; q=0.01',
            'Accept-Language': 'en-US,en;q=0.9',
            Referer: 'https://vixsrc.to/',
            Origin: 'https://vixsrc.to',
        },
    },

    {
        key: 'watchout',
        label: 'Watchout',
        sourceFile: 'watchout',
        proxyParam: 'wo',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'willow',
        label: 'Willow',
        sourceFile: 'willow',
        proxyParam: 'wl',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /hscow\.com|downloadwella\.com|willowmovies\.com/i,
            headers: {
                Referer: 'https://willowmovies.com/',
                Origin: 'https://willowmovies.com',
            },
        }],
    },

    {
        key: 'xdownloader',
        label: 'XDownloader',
        sourceFile: 'xdownloader',
        proxyParam: 'xd',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /films365\.org/i,
            headers: {
                Referer: 'https://www.films365.org/',
                Origin: 'https://www.films365.org',
            },
        }],
    },

    {
        key: 'yapgrid',
        label: 'YapGrid',
        sourceFile: 'yapgrid',
        proxyParam: 'yap',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
        cdnHeaders: [{
            pattern: /yapgrid\.com|embedwave\.cc/i,
            headers: {
                Referer: 'https://yapgrid.com/',
                Origin: 'https://yapgrid.com',
            },
        }],
    },

    {
        key: 'yastream',
        label: 'YaStream',
        sourceFile: 'yastream',
        proxyParam: 'ya',
        timeout: 25000,
        jitter: 500,
        retries: 2,
        multiUrl: true,
    },

    {
        key: 'youplex',
        label: 'YouPlex',
        sourceFile: 'youplex',
        proxyParam: 'ypx',
        timeout: 30000,
        jitter: 500,
        retries: 1,
        multiUrl: true,
    },

];

export const HEALTH_PROBE_ID = '155';
export const SOURCE_MAP = Object.fromEntries(SOURCES.map(s => [s.key, s]));
export const DEDICATED_SOURCES = SOURCES.filter(s => s.dedicated);
export const AGGREGATOR_SOURCES = SOURCES.filter(s => !s.dedicated);
export default SOURCES;