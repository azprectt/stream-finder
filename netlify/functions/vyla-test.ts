/*
 * TEMPORARY VYLA TEST MODE
 *
 * Install at: netlify/functions/vyla-test.ts
 * Test endpoint: /.netlify/functions/vyla-test
 *
 * This file uses MOCK responses only. It does not call streaming scrapers,
 * remote subtitle providers, or download providers. It is safe to remove
 * after checking that the Netlify function routes and response shapes work.
 */

type Event = {
  path?: string;
  httpMethod?: string;
  rawQuery?: string;
  headers?: Record<string, string>;
  body?: string | null;
};

const json = (statusCode: number, data: unknown) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Vyla-Test-Mode": "true"
  },
  body: JSON.stringify(data, null, 2)
});

const mockSources = [
  {
    key: "test-source-movie",
    label: "Test Movie Source",
    movie: true,
    tv: false,
    disabled: true,
    testOnly: true
  },
  {
    key: "test-source-tv",
    label: "Test TV Source",
    movie: false,
    tv: true,
    disabled: true,
    testOnly: true
  }
];

const mockDownloads = [
  {
    key: "personal-library-placeholder",
    label: "Personal Media Library (placeholder)",
    disabled: true,
    testOnly: true,
    description: "Placeholder for files you own or are authorized to use."
  }
];

const mockEmbeds = [
  {
    key: "test-embed",
    label: "Test Embed Template",
    movie: true,
    tv: true,
    ads: false,
    testOnly: true,
    template: "https://example.invalid/embed/{id}"
  }
];

export const handler = async (event: Event) => {
  const path = (event.path || "/").replace(
    /^\/\.netlify\/functions\/vyla-test/,
    ""
  ) || "/";
  const method = (event.httpMethod || "GET").toUpperCase();
  const query = new URLSearchParams(event.rawQuery || "");

  if (method !== "GET") {
    return json(405, { success: false, error: "GET only in temporary test mode." });
  }

  if (path === "/" || path === "/status") {
    return json(200, {
      success: true,
      testMode: true,
      liveProvidersCalled: false,
      message: "Temporary Vyla test function is running.",
      routes: [
        "/status",
        "/sources",
        "/download-sources",
        "/embeds",
        "/embed-urls/:id",
        "/embed-url/:key/:id",
        "/subtitles/:id",
        "/stream/:key/:id",
        "/download/:key/:id",
        "/health"
      ]
    });
  }

  if (path === "/sources") {
    const dedicated = query.get("dedicated");
    return json(200, {
      success: true,
      testMode: true,
      sources: dedicated === "true"
        ? mockSources.filter((source) => source.movie)
        : dedicated === "false"
          ? mockSources.filter((source) => source.tv)
          : mockSources
    });
  }

  if (path === "/download-sources") {
    return json(200, {
      success: true,
      testMode: true,
      sources: mockDownloads
    });
  }

  if (path === "/embeds") {
    return json(200, {
      success: true,
      testMode: true,
      ads: query.get("ads") === "true",
      embeds: mockEmbeds
    });
  }

  const embedUrlsMatch = path.match(/^\/embed-urls\/([^/]+)$/);
  if (embedUrlsMatch) {
    const id = decodeURIComponent(embedUrlsMatch[1]);
    const season = query.get("season");
    const episode = query.get("episode");

    if (!id || (season && Number(season) < 1) || (episode && Number(episode) < 1)) {
      return json(400, { success: false, testMode: true, error: "Invalid media or episode ID." });
    }

    return json(200, {
      success: true,
      testMode: true,
      id,
      season: season ? Number(season) : null,
      episode: episode ? Number(episode) : null,
      embeds: [
        {
          key: "test-embed",
          label: "Test Embed Template",
          url: `https://example.invalid/embed/${encodeURIComponent(id)}`,
          testOnly: true
        }
      ]
    });
  }

  const embedUrlMatch = path.match(/^\/embed-url\/([^/]+)\/([^/]+)$/);
  if (embedUrlMatch) {
    const [, key, id] = embedUrlMatch.map(decodeURIComponent);
    if (key !== "test-embed") {
      return json(404, { success: false, testMode: true, error: "Unknown test embed key." });
    }
    return json(200, {
      success: true,
      testMode: true,
      url: `https://example.invalid/embed/${encodeURIComponent(id)}`
    });
  }

  const subtitlesMatch = path.match(/^\/subtitles\/([^/]+)$/);
  if (subtitlesMatch) {
    return json(200, {
      success: true,
      testMode: true,
      id: decodeURIComponent(subtitlesMatch[1]),
      disabled: true,
      tracks: [],
      message: "Mock subtitle response. No remote subtitle provider was called."
    });
  }

  const streamMatch = path.match(/^\/stream\/([^/]+)\/([^/]+)$/);
  if (streamMatch) {
    return json(200, {
      success: true,
      testMode: true,
      source: decodeURIComponent(streamMatch[1]),
      id: decodeURIComponent(streamMatch[2]),
      disabled: true,
      result: null,
      message: "Mock stream response. No scraper or third-party stream was contacted."
    });
  }

  const downloadMatch = path.match(/^\/download\/([^/]+)\/([^/]+)$/);
  if (downloadMatch) {
    return json(200, {
      success: true,
      testMode: true,
      source: decodeURIComponent(downloadMatch[1]),
      id: decodeURIComponent(downloadMatch[2]),
      disabled: true,
      downloads: [],
      message: "Mock download response. No remote download provider was called."
    });
  }

  if (path === "/health") {
    return json(200, {
      success: true,
      testMode: true,
      liveProvidersCalled: false,
      results: Object.fromEntries(mockSources.map((source) => [
        source.key,
        { ok: false, disabled: true, testOnly: true, message: "Mock probe; provider not contacted." }
      ]))
    });
  }

  return json(404, {
    success: false,
    testMode: true,
    error: "Unknown test route.",
    path
  });
};
