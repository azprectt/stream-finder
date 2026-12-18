import 'dotenv/config';
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { createApp } from './app';

const app = createApp();

// Health check for Vite dev server
app.get('/api/health', (c) => c.json({ status: 'ok' }));

export default app;
