import type { LabManifest } from '../../src/types';

const manifest: LabManifest = {
  schemaVersion: 2,
  name: 'Daisenjutsu Gameplay Lab',
  description: 'Compare presentation variants against one deterministic tactical fixture.',
  build: 'stage-1 pilot',
  defaultSeed: 1947,
  slices: [{
    id: 'maneuver-basics',
    title: 'Maneuver Basics',
    group: 'Daisenjutsu',
    description: 'Compare information hierarchy without changing the fixture, rules, commands, or checkpoints.',
    checks: [
      { id: 'costs', text: 'One-AP and two-AP previews show path, AP, and fuel cost.' },
      { id: 'exhaustion', text: 'A two-AP move leaves ordinary follow-up fire unavailable.' },
      { id: 'fog', text: 'Fog-safe preview hides the interceptor until the move is committed.' },
      { id: 'workflow', text: 'The shell makes comparison and reproducible feedback easier.' },
    ],
    instructions: ['Run the guide to its checkpoint', 'Record the first confusing moment', 'Reset before switching variants'],
    launch: { url: 'http://127.0.0.1:4173/#/slices/maneuver-basics/costs' },
    variants: [
      { id: 'battlefield-first', title: 'Battlefield first', description: 'Current production information hierarchy.', launch: { query: { presentation: 'battlefield-first' } } },
      { id: 'brief-first', title: 'Brief first', description: 'Mission intent and verification controls lead the workspace.', launch: { query: { presentation: 'brief-first' } } },
    ],
    tags: ['strategy', 'movement', 'ui'],
  }],
};

export default manifest;
