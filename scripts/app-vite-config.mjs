import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiOrigin = process.env.LAPLACE_API_URL ?? 'http://localhost:5187';
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workspacesSrc = path.join(rootDir, 'packages', 'workspaces', 'src');

/**
 * Shared Vite configuration factory for every app under Laplace-UI/apps/*.
 * Keeps mount base, workspace aliases, proxy rules, chunking, and sourcemaps uniform across all products.
 */
export function createLaplaceAppConfig({ base = '/', port = 5173 } = {}) {
  return defineConfig({
    base,
    plugins: [react()],
    resolve: {
      alias: {
        '@ui': path.join(workspacesSrc, 'ui'),
        '@writer-host': path.join(workspacesSrc, 'WriterHost.tsx'),
      },
      dedupe: ['three', 'react', 'react-dom'],
    },
    optimizeDeps: {
      include: ['three', 'react-force-graph-3d', 'react-force-graph-2d'],
    },
    server: {
      port,
      proxy: {
        '/v1': apiOrigin,
        '/health': apiOrigin,
        '/openapi': apiOrigin,
        '^/chess/(bestmove|db|eval|explore|legal|move|new|lab|play|train|lichess)(/|$)': {
          target: apiOrigin,
          changeOrigin: false,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/three/')) return 'three';
            if (id.includes('node_modules/@react-three/')) return 'r3f';
            if (id.includes('node_modules/react-force-graph')) return 'force-graph';
            if (id.includes('node_modules/lucide-react/')) return 'icons';
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router')) {
              return 'react';
            }
            return undefined;
          },
        },
      },
    },
  });
}
