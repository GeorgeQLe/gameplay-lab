# Integrating a game

## Level 0: launch only

Set `launch.url`. The shell adds `lab=1` and `seed=<number>`. No other work is
required. Use this for captures, hosted builds, or an engine export that cannot
yet communicate with the shell.

## Level 1: query parameters

Read `seed`, plus variant-specific parameters from your game startup code. Seed
all random systems that affect the experiment and display the seed in crash or
replay output.

## Level 2: protocol events

The protocol uses `window.postMessage` and the marker `gameplay-lab/v1`.

Game to lab:

```ts
type GameToLab =
  | { protocol: 'gameplay-lab/v1'; type: 'ready'; capabilities?: string[] }
  | { protocol: 'gameplay-lab/v1'; type: 'status'; status: string; detail?: string }
  | { protocol: 'gameplay-lab/v1'; type: 'metric'; name: string; value: number; unit?: string }
  | { protocol: 'gameplay-lab/v1'; type: 'log'; level: 'info' | 'warn' | 'error'; message: string };
```

Lab to game:

```ts
type LabToGame =
  | { protocol: 'gameplay-lab/v1'; type: 'configure'; seed: number; slice: string; variant?: string }
  | { protocol: 'gameplay-lab/v1'; type: 'command'; command: 'play' | 'pause' | 'reset' };
```

Validate the sender, origin, and complete message shape before acting. Derive
the parent origin from an allowlist or the iframe referrer and never use `'*'`
for production messages. The reference shell rejects messages that do not come
from both its active iframe window and the iframe URL's origin.

## Engine patterns

- **Browser/custom engine:** host the focused scene directly and use the full
  protocol.
- **Godot/Unity Web export:** add a small JavaScript bridge around the exported
  player; forward commands to engine messages and metrics back to the parent.
- **Unreal Pixel Streaming:** launch a dedicated map and seed through URL args;
  use the stream page as the slice URL and forward protocol commands through
  the page's player messaging.
- **Native editor build:** point at a companion instruction page that provides
  the exact map, seed, console command, and expected checks. Later, connect that
  page to a local launcher or stream without changing the manifest model.

## Recommended scene contract

Every focused scene should support a known initial state, same-seed reset,
direct entry without menus, visible build/variant identity, and capture of the
first meaningful divergence. Automated smoke tests should at minimum prove the
slice loads and reset does not crash.
