import path from 'node:path';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Starter slices are self-contained. External games must supply their own immutable revisions.
function starterRevision() {
  const folder = path.resolve('public/slices');
  if (!existsSync(folder)) return undefined;
  const files = readdirSync(folder, { withFileTypes: true }).filter(f => f.isFile()).map(f => f.name).sort();
  const pins = files.map(name => [name, createHash('sha256').update(readFileSync(path.join(folder, name))).digest('hex')]);
  return createHash('sha256').update(JSON.stringify(pins)).digest('hex');
}

export default defineConfig(({ mode }) => ({
  define: { __STARTER_CONTENT__: JSON.stringify(starterRevision()) ?? 'undefined' },
  resolve: { alias: { '#gameplay-lab-config': path.resolve(mode === 'daisenjutsu' ? 'examples/daisenjutsu/gameplay-lab.config.ts' : 'gameplay-lab.config.ts') } },
  server: { port: mode === 'daisenjutsu' ? 4174 : 4173 },
  preview: { port: 4173 },
}));
