import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib';

import type { Compilation, Compiler } from '@rspack/core';

const COMPRESSIBLE = /\.(js|mjs|css|html|svg|json|txt|wasm|webmanifest)$/;
const MIN_SIZE = 8 * 1024;

function gzipAsync(buf: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    gzip(buf, { level: 9 }, (err, out) => (err ? reject(err) : resolve(out)));
  });
}

function brotliAsync(buf: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    brotliCompress(
      buf,
      {
        params: {
          [zlibConstants.BROTLI_PARAM_QUALITY]: 9,
          [zlibConstants.BROTLI_PARAM_SIZE_HINT]: buf.length,
        },
      },
      (err, out) => (err ? reject(err) : resolve(out))
    );
  });
}

/**
 * Emits .gz and .br siblings for compressible static assets so any static
 * host with precompressed-asset support (nginx gzip_static/brotli_static,
 * caddy, CDNs) can serve them without compressing on the fly.
 */
export class PrecompressPlugin {
  apply(compiler: Compiler) {
    compiler.hooks.compilation.tap('PrecompressPlugin', compilation => {
      compilation.hooks.processAssets.tapPromise(
        {
          name: 'PrecompressPlugin',
          stage: compiler.webpack.Compilation.PROCESS_ASSETS_STAGE_ANALYSE,
        },
        async (assets: Compilation['assets']) => {
          const { RawSource } = compiler.webpack.sources;
          await Promise.all(
            Object.keys(assets).map(async name => {
              if (!COMPRESSIBLE.test(name)) {
                return;
              }
              const source = assets[name].source();
              const buf = Buffer.isBuffer(source)
                ? source
                : Buffer.from(source);
              if (buf.length < MIN_SIZE) {
                return;
              }
              const [gz, br] = await Promise.all([
                gzipAsync(buf),
                brotliAsync(buf),
              ]);
              if (gz.length < buf.length) {
                compilation.emitAsset(`${name}.gz`, new RawSource(gz));
              }
              if (br.length < buf.length) {
                compilation.emitAsset(`${name}.br`, new RawSource(br));
              }
            })
          );
        }
      );
    });
  }
}
