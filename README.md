# Gameplay Lab

Gameplay Lab is an open-source workbench for building and evaluating small,
focused gameplay slices outside a full game. It gives humans and AI coding
agents the same reproducible scene, seed, acceptance checks, implementation
variant, and field notes—so iteration converges instead of turning into an
endless describe/change/reload loop.

The project was extracted from the field-lab workflow used to develop
[Three K Stars](https://github.com/GeorgeQLe/three-k-stars), then redesigned as
a game-agnostic shell. Your slice can be a browser build, an engine Web export,
a remote stream, a recorded capture, or any URL that represents one focused
test. The optional 1 KB `postMessage` protocol adds reset/play/pause and live
telemetry.

## What you get

- A manifest that organizes slices, acceptance checks, instructions, and tags.
- Deep links to an exact slice, implementation variant, and deterministic seed.
- Side-by-side iteration through named variants such as `current`, `ai-a`, and
  `ai-b` without changing the verification brief.
- Persistent checklists, pass/issue verdicts, and reproduction notes.
- A **Copy AI handoff** action that creates a compact, testable implementation
  prompt from the current run.
- JSON run export for bug reports, pull requests, and playtest history.
- A tiny optional bridge for status, metrics, logs, and playback controls.
- No runtime dependencies and no required game-engine integration.

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the printed URL. The repository includes movement, combat-timing, and blank
starter slices. Run the full validation before committing:

```bash
npm run check
```

## Add your first real slice

Edit [`gameplay-lab.config.ts`](gameplay-lab.config.ts):

```ts
{
  id: 'grappling-hook',
  title: 'Grappling hook feel',
  group: 'Traversal',
  description: 'Tune acquire, pull, release, and retained momentum.',
  checks: [
    { id: 'anchor-readability', text: 'A valid anchor is obvious before firing' },
    { id: 'retained-momentum', text: 'Release preserves readable momentum' },
    { id: 'repeatable-reset', text: 'Reset reproduces the same obstacle layout' },
  ],
  launch: { url: 'http://localhost:9000/grapple-lab' },
  variants: [
    { id: 'current', title: 'Current implementation' },
    { id: 'ai-spring', title: 'AI: spring model', launch: { query: { model: 'spring' } } },
  ],
}
```

The launch URL automatically receives `lab=1` and the selected `seed`. It may
ignore both. It can live in this repository, another local dev server, a hosted
web build, or a thin page that embeds/links to a native-engine workflow.

## The AI iteration loop

1. Reduce the feature to one player decision or one system interaction.
2. Give it a known starting state and a deterministic seed when practical.
3. Write three observable acceptance checks before asking AI to implement it.
4. Add each materially different implementation as a named variant.
5. Test one variant, mark checks, and record the first divergence as a note.
6. Use **Copy AI handoff** and ask the agent to change only the isolated slice.
7. Keep the winning test with the feature when integrating into the main game.

This keeps the unit of conversation concrete: a URL, a seed, a behavior, and a
binary observation. See [the full AI workflow](docs/ai-workflow.md).

## Optional game bridge

A slice can signal readiness and metrics with plain browser messages:

```js
const labOrigin = new URL(document.referrer).origin;
parent.postMessage({
  protocol: 'gameplay-lab/v1',
  type: 'metric',
  name: 'landing-speed',
  value: 8.4,
  unit: 'm/s',
}, labOrigin);
```

Import `createLabBridge` from `src/protocol.ts` when your slice shares this
TypeScript project. For cross-origin builds, copy the documented message shapes
instead of adding a dependency. The protocol and engine adapter patterns are in
[docs/integration.md](docs/integration.md).

## Daisenjutsu pilot example

Run Daisenjutsu at `http://127.0.0.1:4173`, then start the generic shell on its
separate port:

```bash
npm run dev:daisenjutsu
```

The example in `examples/daisenjutsu/` compares battlefield-first and
brief-first presentations of the same Maneuver Basics fixture. Save each
completed comparison with **Save immutable run**; exports include both current
progress and the append-only run ledger.

## Design boundaries

Gameplay Lab intentionally does not become your game engine, test runner, or
bug tracker. It owns experiment organization and the feedback record. The game
owns simulation, rendering, inputs, and authoritative automated tests. This
boundary makes the shell useful across custom engines, Unity, Unreal, Godot,
and browser games.

See [docs/architecture.md](docs/architecture.md) for the extraction decisions
and [templates/slice-brief.md](templates/slice-brief.md) for planning a slice
before it has a build.

## Contributing

Issues and focused pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md).
Gameplay Lab is available under the [MIT License](LICENSE).
