# Security & Token Protection

## How Your Tokens Stay Safe

All sensitive API keys and authentication tokens are now protected:

### Backend Only Storage
- **OMDB API Key**: Stored in `.env`, loaded only on the server
- **Manifest URLs**: Served through `/api/streams/manifest` endpoint
- **PPV Tokens**: Loaded securely from `api/dev.ts`

### What Frontend Never Sees
- No API keys in React code
- No tokens in JavaScript bundles
- No secrets exposed in `dist/` production build
- All requests proxy through secure backend endpoints

## Configuration

### Local Development
1. Copy `.env.example` to `.env`
2. Add your API keys to `.env`:
   ```
   OMDB_KEY=your_key_here
   MANIFEST_URL_1=https://your-api-url-1
   MANIFEST_URL_2=https://your-api-url-2
   MANIFEST_URL_3=https://your-api-url-3
   ```
3. Backend loads from environment on startup
4. Frontend calls `/api/*` endpoints instead of external APIs

### Production Deployment
- Set environment variables in your hosting platform
- Cloudflare Workers: use Wrangler secrets
- Vercel/Netlify: use dashboard env var settings
- Docker: pass as build/runtime args

## API Endpoints

### `/api/omdb/search?t=title&y=year&type=movie|series`
- Backend sends OMDB API key securely
- Frontend never sees the key

### `/api/streams/manifest`
- Returns array of streaming manifest URLs
- URLs kept in environment variables only

### `/api/ppv`
- Returns PPV stream data from local cache

## Security Checklist
✅ No hardcoded secrets in source code
✅ No tokens in frontend bundles
✅ Environment variables for all credentials
✅ Backend validation on all requests
✅ HTTPS recommended for production
