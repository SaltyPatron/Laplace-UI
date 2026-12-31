import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeConfig } from 'vite';
import { createLaplaceAppConfig } from '../../scripts/app-vite-config.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

export default mergeConfig(
  createLaplaceAppConfig({ base: '/writer/', port: 5178 }),
  {
    resolve: {
      alias: {
        '@writer-host': path.join(here, 'src', 'WriterHost.tsx'),
      },
    },
  },
);
