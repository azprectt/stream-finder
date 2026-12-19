import esbuild from 'esbuild';
import fs from 'fs';

if (!fs.existsSync('netlify/functions')) {
  fs.mkdirSync('netlify/functions', { recursive: true });
}

const functions = [
  'netlify/functions/api.ts',
  'netlify/functions/vyla.ts'
];

for (const entryPoint of functions) {
  const outputName = entryPoint.replace(/\.ts$/, '.js');

  await esbuild.build({
    entryPoints: [entryPoint],
    bundle: true,
    platform: 'node',
    target: 'node20',
    format: 'esm',
    outfile: outputName,

    // Keep Vyla's ESM package intact. Netlify will include it as a
    // runtime dependency instead of trying to fold its top-level await
    // into this function bundle.
    external: ['@vyla-entertainment/sdk'],

    logLevel: 'info',
    loader: { '.ts': 'ts' },
    define: {
      'process.env.NODE_ENV': '"production"'
    }
  });
}

console.log('✓ Netlify functions compiled');
