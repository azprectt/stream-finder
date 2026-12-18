STREAM FINDER — MKV PLAYBACK UPDATE

Files in this bundle replace or add these paths in the repository:

REPLACE
- src/VideoPlayer.tsx
- api/app.ts
- package.json
- package-lock.json

ADD
- src/MkvPlayer.tsx
- copy-libav-assets.mjs

WHAT CHANGED
- MKV URLs are handled by a browser-side remuxer instead of being sent directly to the native HTML video player.
- The remuxer reads the file in HTTP byte ranges and remuxes supported streams into fragmented MP4 for Media Source Extensions.
- The /api/video endpoint now forwards upstream byte ranges and streams the response instead of buffering the entire file in memory.
- The proxy rejects non-HTTP(S), local/private-network destinations, and unsafe redirect targets.
- The build copies libav-wasm's worker and both WASM builds into public/libav before Vite builds the site.

IMPORTANT LIMITATIONS
- This is container remuxing, not full video transcoding. The library documents video pass-through for H.264, HEVC, VP9, and AV1. Video encoded with a codec the browser cannot decode (for example MPEG-2, MPEG-4 Part 2, Theora, or VC-1) still will not play.
- The stream host must support HTTP byte-range requests. If it ignores Range requests, the player will show an explanatory error instead of downloading the whole file.
- The browser and device still need to support the converted MP4 codecs and Media Source Extensions.
- HLS and iframe playback are left on their existing paths. Pengu resolution remains unchanged.

INSTALL / DEPLOY
1. Add or replace the files at the exact paths above in the GitHub repository.
2. Let Netlify run a fresh deploy. The build script installs no packages itself; Netlify's normal dependency-install step installs libav-wasm from package.json/package-lock.json.
3. If Netlify reports a dependency-lock mismatch, regenerate package-lock.json with npm install and commit the updated lockfile.

TESTING STATUS
The changed TypeScript files passed a syntax/transpilation check. A complete npm install, production build, and live Netlify playback test were not possible in this environment, so treat this as an untested code update until the deploy is checked.

The libav-wasm package is pinned to 0.8.19. Its README and API documentation:
https://www.npmjs.com/package/libav-wasm
