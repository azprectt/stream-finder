import esbuild from 'esbuild';
import fs from 'node:fs';

fs.mkdirSync('netlify/functions', { recursive: true });

// Remove old generated files so Netlify cannot discover stale functions.
for (const file of ['api.js', 'api.mjs', 'vyla.js', 'vyla.mjs']) {
  const path = `netlify/functions/${file}`;
  if (fs.existsSync(path)) fs.unlinkSync(path);
}

const functions = [
  {
    entry: 'netlify/functions/api.ts',
    output: 'netlify/functions/api.mjs'
  },
  {
    entry: 'api/netlify-vyla.ts',
    output: 'netlify/functions/vyla.mjs'
  }
];

for (const fn of functions) {
  await esbuild.build({
    entryPoints: [fn.entry],
    outfile: fn.output,
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    packages: 'bundle',
    logLevel: 'info',
    loader: { '.ts': 'ts' },
    define: {
      'process.env.NODE_ENV': '"production"'
    }
  });
}

console.log('Netlify ESM functions compiled.');
