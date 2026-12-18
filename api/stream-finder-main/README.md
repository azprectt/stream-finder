# StreamFinder - Secure Streaming Web App

A production-ready streaming website with **all tokens and API keys protected on the backend**.

## Features
- 🔒 **Secure**: No API keys exposed to frontend
- 🎬 Search movies, series, and anime with IMDb ID
- 📺 Stream from multiple sources with auto-detection
- 🎨 Responsive design (desktop & mobile)
- ⚡ Fast HLS video playback
- 🌙 Dark/light theme support

## Quick Start

### Installation
```bash
npm install
```

### Configuration
1. Copy environment template:
   ```bash
   cp .env.example .env
   ```

2. Add your API keys to `.env`:
   ```
   OMDB_KEY=your_omdb_api_key
   MANIFEST_URL_1=https://your-streaming-api-1
   MANIFEST_URL_2=https://your-streaming-api-2
   MANIFEST_URL_3=https://your-streaming-api-3
   ```

3. Get free OMDB key: https://www.omdbapi.com/apikey.aspx

### Development
```bash
npm run dev
```
Open http://localhost:5173 in your browser.

### Production Build
```bash
npm run build
```

## Security

All sensitive tokens are **kept on the backend only**:
- API keys in `.env` (never in frontend)
- Manifest URLs served through `/api/streams/manifest`
- OMDB calls proxied through `/api/omdb/search`
- Zero secrets in `dist/` production bundle

See [SECURITY.md](SECURITY.md) for full details.

## API Endpoints

### Search OMDB
```
GET /api/omdb/search?t=Inception&y=2010&type=movie
```

### Get Streaming URLs
```
GET /api/streams/manifest
```

### Get PPV Streams
```
GET /api/ppv
```

## Usage

1. Enter an IMDb ID (e.g., `tt1375666` for Inception)
2. Click Search
3. Select a stream source and quality
4. Click Play

## Stack

- **Frontend**: React + TypeScript + HLS.js
- **Backend**: Hono (Node.js)
- **Build**: Vite
- **Dev**: WebContainer (npm, Node)

## Deployment

### Cloudflare Workers (Recommended)
1. Click Deploy button in top bar
2. Connect your Cloudflare account
3. Environment variables become Wrangler secrets
4. Automatically deployable on first run

### Other Platforms
- **Vercel/Netlij**: Use Build & Dev commands, set env vars in dashboard
- **Docker**: Build with npm, pass env vars at runtime
- **Traditional hosting**: Deploy `dist/` to static hosting, run Node API separately

## License

MIT
