import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  resolve: { alias: { '#gameplay-lab-config': path.resolve(mode === 'daisenjutsu' ? 'examples/daisenjutsu/gameplay-lab.config.ts' : 'gameplay-lab.config.ts') } },
  server: { port: mode === 'daisenjutsu' ? 4174 : 4173 },
  preview: { port: 4173 },
}));
