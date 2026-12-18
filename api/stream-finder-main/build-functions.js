import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';

const __dirname = path.dirname(new URL(import.meta.url).pathname);

// Ensure netlify/functions directory exists
if (!fs.existsSync('netlify/functions')) {
  fs.mkdirSync('netlify/functions', { recursive: true });
}

// Build the API handler
await esbuild.build({
  entryPoints: ['netlify/functions/api.ts'],
  bundle: true,
  platform: 'node',
  target: 'node18',
  format: 'esm',
  outfile: 'netlify/functions/api.js',
  external: [],
  logLevel: 'info',
  loader: { '.ts': 'ts' },
  define: {
    'process.env.NODE_ENV': '"production"',
  },
}).catch(() => process.exit(1));

console.log('✓ Netlify functions compiled');
