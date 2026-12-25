#!/usr/bin/env node
/**
 * Build Nextora front-end TypeScript entries:
 * - assets/js/vendor-gsap.js    (shared GSAP + ScrollTrigger)
 * - assets/js/vendor-swiper.js  (shared Swiper + modules)
 * - assets/js/comment-tiptap.js (on-demand Tiptap editor)
 * - assets/js/main.js           (core frontend bundle, GSAP externalized)
 */

import esbuild from 'esbuild';
import { nextoraVendorExternalsPlugin } from './vendor-externals-plugin.mjs';

const isWatch = process.argv.includes('--watch');

const entries = [
  {
    entryPoint: './resources/ts/vendors/gsap.ts',
    outfile: './assets/js/vendor-gsap.js',
    plugins: [],
  },
  {
    entryPoint: './resources/ts/vendors/swiper.ts',
    outfile: './assets/js/vendor-swiper.js',
    plugins: [],
  },
  {
    entryPoint: './resources/ts/comment-tiptap-entry.ts',
    outfile: './assets/js/comment-tiptap.js',
    plugins: [],
  },
  {
    entryPoint: './resources/ts/main.ts',
    outfile: './assets/js/main.js',
    plugins: [nextoraVendorExternalsPlugin],
  },
];

const buildOptions = ({ entryPoint, outfile, plugins }) => ({
  entryPoints: [entryPoint],
  bundle: true,
  format: 'iife',
  outfile,
  target: 'es2020',
  platform: 'browser',
  minify: !isWatch,
  sourcemap: isWatch,
  logLevel: isWatch ? 'warning' : 'info',
  plugins,
});

if (isWatch) {
  const contexts = await Promise.all(
    entries.map((entry) => esbuild.context(buildOptions(entry)))
  );
  await Promise.all(contexts.map((ctx) => ctx.watch()));
  console.log('Watching Nextora TypeScript entries...');
} else {
  await Promise.all(entries.map((entry) => esbuild.build(buildOptions(entry))));
}
