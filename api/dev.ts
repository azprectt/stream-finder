import 'dotenv/config';
import { createApp } from './app';
import { createVylaRouter } from './vyla-routes';

const app = createApp();

// Keep the same Vyla endpoints available in local Vite/Hono development
// and in the dedicated Netlify function.
app.route('/api/vyla', createVylaRouter());

app.get('/api/health', (c) => c.json({ status: 'ok' }));

export default app;
