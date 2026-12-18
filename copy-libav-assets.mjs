import { access, copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const packageBuild = path.resolve('node_modules/libav-wasm/build');
const publicDir = path.resolve('public/libav');

const assets = ['worker.js', 'libav.wasm', 'libav-jspi.wasm'];

await mkdir(publicDir, { recursive: true });

for (const asset of assets) {
  const source = path.join(packageBuild, asset);
  const destination = path.join(publicDir, asset);

  try {
    await access(source);
  } catch {
    throw new Error(
      `Missing ${source}. Make sure libav-wasm@0.8.19 is installed before building.`
    );
  }

  await copyFile(source, destination);
  console.log(`Copied ${asset} to public/libav/`);
}
