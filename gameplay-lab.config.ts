import type { LabManifest } from './src/types';

declare const __STARTER_CONTENT__: string;

/** Replace these examples with focused scenes from your game. */
const manifest: LabManifest = {
  schemaVersion: 2,
  name: 'Gameplay Lab',
  description: 'Small experiments. Fast feedback. Reproducible results.',
  build: 'starter 0.1',
  contentRevision: typeof __STARTER_CONTENT__ === 'string' ? __STARTER_CONTENT__
    : globalThis.document?.querySelector<HTMLMetaElement>('meta[name="starter-slice-revision"]')?.content,
  defaultSeed: 1337,
  slices: [
    {
      id: 'movement-feel',
      title: 'Movement feel',
      group: 'Player controller',
      description: 'Compare acceleration models in a controlled obstacle lane.',
      checks: [
        { id: 'responsive-direction', text: 'Direction changes feel responsive' },
        { id: 'predictable-stop', text: 'Stopping distance is predictable' },
        { id: 'no-trap', text: 'Collision never traps the player' },
      ],
      instructions: ['Move with WASD or arrow keys', 'Reach each checkpoint', 'Reset before comparing variants'],
      launch: { url: '/slices/movement.html' },
      variants: [
        { id: 'snappy', title: 'Snappy', description: 'Direct acceleration with short braking.' },
        { id: 'weighty', title: 'Weighty', description: 'Slower acceleration with momentum.', launch: { query: { model: 'weighty' } } },
      ],
      tags: ['input', 'physics', 'feel'],
    },
    {
      id: 'combat-readability',
      title: 'Combat readability',
      group: 'Combat',
      description: 'Tune wind-up, hit-stop, and recovery without loading the full game.',
      checks: [
        { id: 'readable-tell', text: 'The attack tell is readable' },
        { id: 'impact-timing', text: 'Impact timing matches the effect' },
        { id: 'fair-recovery', text: 'Recovery leaves a fair punish window' },
      ],
      instructions: ['Click or press Space to attack', 'Watch the wind-up marker', 'Compare three consecutive hits'],
      launch: { url: '/slices/combat.html' },
      tags: ['combat', 'timing', 'juice'],
    },
    {
      id: 'empty-slice',
      title: 'Your next slice',
      group: 'Template',
      description: 'A blank harness showing the integration contract for a new isolated feature.',
      checks: [
        { id: 'known-state', text: 'The scene starts from a known state' },
        { id: 'repeatable-reset', text: 'Reset reproduces the same result' },
        { id: 'success-signal', text: 'The feature has one clear success signal' },
      ],
      launch: { url: '/slices/empty.html' },
      tags: ['template'],
    },
  ],
};

export default manifest;
