import { copyFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const rspack = require('@rspack/core');

process.env.NODE_ENV ??= 'production';

await rm(path.join(rootDirectory, 'dist'), { recursive: true, force: true });

const config = require(path.join(rootDirectory, 'rspack.config.js'));
const compiler = rspack(config);

await new Promise((resolve, reject) => {
  compiler.run((error, stats) => {
    compiler.close(() => {});

    if (error) {
      reject(error);
      return;
    }

    if (stats?.hasErrors()) {
      reject(new Error(stats.toString({ all: false, errors: true, colors: true })));
      return;
    }

    process.stdout.write(`${stats?.toString({ all: false, assets: true, modules: false })}\n`);
    resolve();
  });
});

await copyFile(
  path.join(rootDirectory, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs'),
  path.join(rootDirectory, 'dist/worker/pdf.worker.mjs'),
);
