import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import devServer from '@hono/vite-dev-server';

export default defineConfig({
  plugins: [
    react(),
    devServer({
      entry: 'api/dev.ts',
      exclude: [/^(?!\/api)/]
    })
  ],
  server: { 
    host: true,
    middlewareMode: false
  },
  root: '.',
});
