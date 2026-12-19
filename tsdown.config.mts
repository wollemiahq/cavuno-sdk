import { defineConfig } from 'tsdown';

const isomorphicEntries = {
  index: 'src/index.ts',
  format: 'src/format/index.ts',
  email: 'src/email/index.ts',
  filters: 'src/filters/index.ts',
  suggest: 'src/suggest/index.ts',
  seo: 'src/seo/index.ts',
  sitemap: 'src/sitemap/index.ts',
  paths: 'src/paths/index.ts',
  go: 'src/go/index.ts',
  mcp: 'src/mcp/index.ts',
  'route-contract': 'src/route-contract/index.ts',
  'well-known': 'src/well-known/index.ts',
  analytics: 'src/analytics/index.ts',
  'seo-files': 'src/seo-files/index.ts',
  server: 'src/server/index.ts',
} as const;

export default defineConfig([
  // Isomorphic core + helper subpaths — platform-neutral, dual
  // ESM+CJS, zero deps. Each helper is its own entry so consumers (and
  // bundlers) pull only the domain they import, with shared helpers split into
  // chunks so selective imports (e.g. `@cavuno/board/paths`) stay tree-shakeable.
  {
    entry: isomorphicEntries,
    format: ['esm', 'cjs'],
    dts: true,
    platform: 'neutral',
    target: 'es2022',
    outDir: 'dist',
    clean: false,
    fixedExtension: false,
    sourcemap: false,
    minify: false,
    checks: { legacyCjs: false },
  },
  // Browser-global build for classic <script> consumers. This is a separate,
  // self-contained artifact: npm consumers continue to use the tree-shakeable
  // ESM entries above, while static HTML gets one stable CavunoBoard global.
  {
    entry: {
      'browser/cavuno-board.global.min': 'src/browser-global.ts',
    },
    format: ['iife'],
    globalName: 'CavunoBoard',
    platform: 'browser',
    target: 'es2020',
    outDir: 'dist',
    // Keep the published CDN URL at an explicit, stable `.js` path.
    clean: false,
    dts: false,
    sourcemap: false,
    minify: true,
    outputOptions: {
      entryFileNames: '[name].js',
      codeSplitting: false,
    },
  },
  // Types-only manifest shapes for the `./skills/types` subpath export —
  // isomorphic, no imports at all. A dedicated subpath is deliberate: the
  // remote-mcp worker's tsc program cannot type-check either `./skills`
  // (drags `node:fs` types into a Workers program) or the package root
  // (drags the core graph incl. DOM `Storage` in storage.ts) — `import
  // type` erasure is a runtime property, not a type-check one.
  {
    entry: { 'skills-types': 'src/skills/types.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    platform: 'neutral',
    target: 'es2022',
    outDir: 'dist',
    clean: false,
    fixedExtension: false,
    sourcemap: false,
    minify: false,
    checks: { legacyCjs: false },
    outputOptions: {
      codeSplitting: false,
    },
  },
  // Node-only skill-corpus loader for the `./skills` subpath export.
  // `shims: true` ensures CJS/ESM path shims work cleanly across both formats.
  {
    entry: { skills: 'src/skills.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    tsconfig: './tsconfig.node.json',
    platform: 'node',
    target: 'node20',
    outDir: 'dist',
    clean: false,
    fixedExtension: false,
    shims: true,
    sourcemap: false,
    minify: false,
    checks: { legacyCjs: false },
    outputOptions: {
      codeSplitting: false,
    },
  },
  // Node-only programmatic doctor surface (`./doctor`) — 's
  // verification port wraps runDoctor for structured results.
  {
    entry: { doctor: 'src/doctor/index.ts' },
    // Bundle the build-time HTML parser; the published SDK has no runtime dependencies.
    deps: {
      alwaysBundle: ['parse5', 'entities'],
      onlyBundle: false,
    },
    format: ['esm', 'cjs'],
    dts: true,
    tsconfig: './tsconfig.node.json',
    platform: 'node',
    target: 'node20',
    outDir: 'dist',
    clean: false,
    fixedExtension: false,
    shims: true,
    sourcemap: false,
    minify: false,
    checks: { legacyCjs: false },
    outputOptions: {
      codeSplitting: false,
    },
  },
  // Node-only `setup` CLI bin (ESM, executable shebang).
  {
    entry: { bin: 'src/bin.ts' },
    deps: {
      alwaysBundle: ['parse5', 'entities'],
      onlyBundle: false,
    },
    format: ['esm'],
    dts: false,
    platform: 'node',
    target: 'node20',
    outDir: 'dist',
    banner: { js: '#!/usr/bin/env node' },
    clean: false,
    fixedExtension: false,
    sourcemap: false,
    minify: false,
    outputOptions: {
      codeSplitting: false,
    },
  },
]);
