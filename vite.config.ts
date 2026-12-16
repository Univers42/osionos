/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   vite.config.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/05/18 21:19:26 by dlesieur          #+#    #+#             */
/*   Updated: 2026/05/18 21:19:26 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import { previewHeaders } from './scripts/vite/appCsp';
import { lucideIconChunks } from './scripts/vite/lucideIconChunks';
import { siblingSelectors } from './scripts/vite/siblingSelectors';
import { vendorChunkOf } from './scripts/vite/vendorChunks';

// Single source of truth for where the markdown engine lives on disk. Relocating
// it (e.g. into packages/ as a submodule) is a one-line change here plus the
// mirrored paths in tsconfig.json — no source file imports the physical path.
const MARKDOWN_ENGINE_ROOT = 'packages/markdown-engine';

// Dependency-free bundle analyzer: with ANALYZE=1, emit a per-chunk module-size
// breakdown to build/stats-chunks.json so we can see what inflates the warm
// entry chunk. Inert (and excluded from the served bundle) without the flag.
function bundleAnalyzer() {
  return {
    name: 'osionos-bundle-analyzer',
    apply: 'build' as const,
    generateBundle(_options: unknown, bundle: Record<string, { type: string; fileName?: string; code?: string; modules?: Record<string, { renderedLength: number }> }>) {
      if (!process.env.ANALYZE) return;
      const chunks = Object.values(bundle)
        .filter((c) => c.type === 'chunk')
        .map((c) => {
          const mods = Object.entries(c.modules ?? {})
            .map(([id, m]) => ({ id: id.replace(process.cwd(), ''), bytes: m.renderedLength }))
            .sort((a, b) => b.bytes - a.bytes);
          return { name: c.fileName ?? '?', size: c.code?.length ?? 0, mods: mods.slice(0, 25) };
        })
        .sort((a, b) => b.size - a.size);
      writeFileSync(path.resolve(__dirname, 'build/stats-chunks.json'), JSON.stringify(chunks, null, 2));
    },
  };
}

export default defineConfig(({ mode, isPreview }) => {
  const root = __dirname;

  const env = loadEnv(mode, root, '');
  const lucide = lucideIconChunks();
  return {
    root,
    cacheDir: path.resolve(tmpdir(), `track-binocle-osionos-vite-cache-${process.getuid?.() ?? 'user'}`),
    plugins: [
      react(),
      tailwindcss(),
      bundleAnalyzer(),
      lucide.plugin,
      siblingSelectors(),
    ],
    define: {
      __OBJECT_DATABASE_DISABLE_WASM__: JSON.stringify(
        env.VITE_OBJECT_DATABASE_DISABLE_WASM === 'true',
      ),
      'import.meta.env.VITE_API_URL': JSON.stringify(
        env.VITE_API_URL ?? '',
      ),
      'import.meta.env.VITE_AUTH_MODE': JSON.stringify(env.VITE_AUTH_MODE ?? ''),
      'import.meta.env.VITE_REQUIRE_BRIDGE_SESSION': JSON.stringify(env.VITE_REQUIRE_BRIDGE_SESSION ?? ''),
      'import.meta.env.VITE_ALLOW_OFFLINE_MODE': JSON.stringify(env.VITE_ALLOW_OFFLINE_MODE ?? ''),
      'import.meta.env.VITE_BAAS_URL': JSON.stringify(env.VITE_BAAS_URL ?? ''),
      // Build-time legacy second brain gate (src/shared/config/legacySecondBrain.ts):
      // always a literal so Rollup can fold the gate and drop the legacy chunk. Unset = OFF.
      'import.meta.env.VITE_LEGACY_SECOND_BRAIN': JSON.stringify(env.VITE_LEGACY_SECOND_BRAIN ?? ''),
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: [
        {
          find: /^@notion-db\/object-database$/,
          replacement: path.resolve(root, 'src/shared/notion-database-sys/src/component/index.ts'),
        },
        {
          find: /^@notion-db\/object-database\/theme\.css$/,
          replacement: path.resolve(root, 'src/shared/notion-database-sys/src/index.css'),
        },
        {
          find: /^@notion-db\/object-database\/styles\.css$/,
          replacement: path.resolve(root, 'src/shared/notion-database-sys/src/index.css'),
        },
        {
          find: /^@notion-db\/contract-types$/,
          replacement: path.resolve(root, 'src/shared/notion-database-sys/packages/contract-types/src/index.ts'),
        },
        // The built hydrawn board library (vendor/hydrawn-board/README.md), loaded lazily.
        {
          find: /^@hydrawn\/board$/,
          replacement: path.resolve(root, 'vendor/hydrawn-board/index.js'),
        },
        {
          find: /^@osionos\/legacy-graph-engine$/,
          replacement: path.resolve(root, 'packages/legacy-graph-engine/src/index.ts'),
        },
        {
          find: /^@osionos\/legacy-graph-engine\//,
          replacement: `${path.resolve(root, 'packages/legacy-graph-engine/src')}/`,
        },
        // markdown-engine subpaths. These MUST stay above the '@' catch-all
        // below: that entry is a bare STRING, which Vite prefix-matches, so it
        // would rewrite '@osionos/markdown-engine' to '<root>/srcosionos/...'.
        // tsc resolves by longest-pattern-wins and would stay green while the
        // bundle broke — keep this order, and mirror it in tsconfig.json.
        {
          find: /^@osionos\/markdown-engine$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'index.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\/blocks$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'blocks.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\/inline$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'inline.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\/dom$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'dom.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\/react$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'react.tsx'),
        },
        {
          find: /^@osionos\/markdown-engine\/tables$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'tableConfig.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\/terminal$/,
          replacement: path.resolve(root, MARKDOWN_ENGINE_ROOT, 'terminal.ts'),
        },
        {
          find: /^@osionos\/markdown-engine\//,
          replacement: `${path.resolve(root, MARKDOWN_ENGINE_ROOT)}/`,
        },
        {
          find: /^@osionos\/outbox-ledger$/,
          replacement: path.resolve(root, 'packages/outbox-ledger/src/index.ts'),
        },
        {
          find: /^@osionos\/perf-probe$/,
          replacement: path.resolve(root, 'packages/perf-probe/src/index.ts'),
        },
        {
          find: /^@osionos\/feature-flags$/,
          replacement: path.resolve(root, 'packages/feature-flags/src/index.ts'),
        },
        {
          find: /^@osionos\/http-gate$/,
          replacement: path.resolve(root, 'packages/http-gate/src/index.ts'),
        },
        {
          find: /^@osionos\/http-gate\/react$/,
          replacement: path.resolve(root, 'packages/http-gate/src/react.ts'),
        },
        {
          find: /^@osionos\/ui$/,
          replacement: path.resolve(root, 'packages/osionos-ui/src/index.ts'),
        },
        {
          find: /^@osionos\/ui\//,
          replacement: `${path.resolve(root, 'packages/osionos-ui/src')}/`,
        },
        {
          find: '@',
          replacement: path.resolve(root, 'src'),
        },
      ],
    },
    build: {
      outDir: path.resolve(root, 'build'),
      // FI-5 (file-icons ruling): the Modern pack's SVGs are hashed static files drawn as
      // <img src> from 'self' — never data: URIs inside a JS chunk. Every other asset keeps
      // the 4 KiB inline default (returning undefined defers to it).
      assetsInlineLimit: (filePath) => (filePath.includes('/file-kinds/packs/modern/icons/') ? false : undefined),
      // TD22: emit the chunk manifest used to detect catalogue leaks into static entries.
      manifest: true,
      // No sourceMappingURL comments in the served prod bundle: Dockerfile.prod
      // strips the .map files, so a reference makes the browser fetch them and
      // get the SPA index.html fallback ("JSON.parse: unexpected character").
      sourcemap: false,
      rollupOptions: {
        output: {
          // Split the big, stable vendors into their own chunks so they cache
          // across deploys and download in parallel with the app entry instead
          // of inflating it. react-dom dominates; keep the React runtime together.
          manualChunks(id) {
            // Peel the large NDS icon registries (~125KB of app data) out of the
            // warm entry so they download in parallel instead of inflating it.
            if (/notion-database-sys[/\\].*[/\\]iconRegistry[AB]?\.ts$/.test(id)) return 'vendor-icon-registry';
            if (!id.includes('node_modules')) return undefined;
            // Icons used by name share one chunk; the rest stay in hash buckets that only
            // dynamicIconImports (the icon picker, page icons) loads (scripts/vite/lucideIconChunks.ts).
            const lucideChunk = lucide.chunkOf(id);
            if (lucideChunk) return lucideChunk;
            // NOT monaco-editor: a manual chunk absorbs its modules' static deps, and
            // Monaco's core has dynamic imports, so Vite's preload helper landed in
            // that chunk and every chunk using the helper — the entry included —
            // imported 3.3 MB of Monaco (measured 2026-09-19). Left to the import
            // graph, Monaco is reachable only through the lazy IDE editor.
            return vendorChunkOf(id);
          },
        },
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
      // Dev only. Optimised together, `lucide-react` and `lucide-react/dynamicIconImports` share
      // every icon module, so esbuild splits the barrel into ~1650 chunks and the first paint
      // requests all of them (3307 requests, 1493 in flight; probe in issue #336, 2026-11-21):
      // Chromium answers the overflow with ERR_INSUFFICIENT_RESOURCES, a module is lost and the
      // shell never mounts. Served raw, the lazy icon map costs nothing until an icon is picked.
      // Caveat: the raw icon files carry their own createLucideIcon copy, so an icon loaded
      // lazily is not the same module as the barrel's (no identity check relies on that).
      exclude: ['lucide-react/dynamicIconImports'],
    },
    // `vite preview` has no nginx: without these, a production-build e2e run (PLAYWRIGHT_BUILD) would
    // check no policy at all and pass vacuously (#314). Enforced only for PLAYWRIGHT_CSP=enforce.
    preview: isPreview
      ? {
          headers: previewHeaders(
            readFileSync(path.resolve(root, 'docker/services/node/nginx.conf'), 'utf8'),
            process.env.PLAYWRIGHT_CSP === 'enforce',
          ),
        }
      : {},
    server: {
      port: 3001,
      host: '0.0.0.0',
      allowedHosts: ['localhost', '127.0.0.1', 'playground'],
      hmr: mode === 'test' ? false : undefined,
      watch: mode === 'test' ? null : {
        usePolling: true,
        ignored: ['**/playwright-report/**', '**/test-results/**', '**/.git/**'],
      },
    },
  };
});
