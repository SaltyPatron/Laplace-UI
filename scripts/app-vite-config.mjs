import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiOrigin = process.env.LAPLACE_API_URL ?? 'http://localhost:5187';

/**
 * Shared Vite configuration factory for every app under Laplace-UI/apps/*.
 * Keeps mount base, proxy rules, chunking, and sourcemaps uniform across all products.
 */
export function createLaplaceAppConfig({ base = '/', port = 5173 } = {}) {
  return defineConfig({
    base,
    plugins: [react()],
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
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            icons: ['lucide-react'],
          },
        },
      },
    },
  });
}
