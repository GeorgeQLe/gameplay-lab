import type { LabManifest } from './src/types';

/** Replace these examples with focused scenes from your game. */
const manifest: LabManifest = {
  schemaVersion: 1,
  name: 'Gameplay Lab',
  description: 'Small experiments. Fast feedback. Reproducible results.',
  build: 'starter 0.1',
  defaultSeed: 1337,
  slices: [
    {
      id: 'movement-feel',
      title: 'Movement feel',
      group: 'Player controller',
      description: 'Compare acceleration models in a controlled obstacle lane.',
      checks: [
        'Direction changes feel responsive',
        'Stopping distance is predictable',
        'Collision never traps the player',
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
        'The attack tell is readable',
        'Impact timing matches the effect',
        'Recovery leaves a fair punish window',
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
      checks: ['The scene starts from a known state', 'Reset reproduces the same result', 'The feature has one clear success signal'],
      launch: { url: '/slices/empty.html' },
      tags: ['template'],
    },
  ],
};

export default manifest;

