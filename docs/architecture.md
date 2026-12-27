# Architecture

## Extraction boundary

The original Three K Stars field lab proved five ideas in a real game:

1. Every feature is easier to judge in a small, deep-linked scene.
2. A stable seed turns subjective feedback into a reproducible conversation.
3. Acceptance checks belong beside the running build, not in a distant ticket.
4. Verdicts and notes must be isolated per slice and sub-demo.
5. The lab must run the real gameplay code whenever possible.

The original implementation mixed those reusable ideas with RTS-specific
autoplay controllers, path overlays, match rules, telemetry panels, and DOM
layout assumptions. This repository extracts the workflow while leaving those
game-specific systems behind.

## Components

| Component | Owns | Does not own |
| --- | --- | --- |
| Manifest | Slice taxonomy, briefs, checks, launch URLs, variants | Game data or scene loading |
| Router | Exact slice, variant, and seed deep links | In-game routing |
| Lab store | Stable check IDs, verdict, note, immutable run history, JSON export | Cloud accounts or issue tracking |
| Shell UI | Navigation, iframe, brief, controls, telemetry feed | Rendering or simulating gameplay |
| Protocol | Optional commands and observable events | Engine APIs or transport guarantees |
| Slice | The real focused gameplay feature | Lab navigation and run history |

The dependency points inward: the shell knows only the manifest and protocol;
a slice does not import shell internals. A slice that sends no messages still
works.

## Why URLs are the adapter

A URL is the smallest common launch contract. Browser games and engine Web
exports run directly. A native workflow can point to a companion page with
launch instructions, an editor deep link, a video stream, or a remote build.
This avoids pretending one JavaScript package can directly embed every engine.

## Data model

`LabManifest` contains ordered `GameplaySlice` records. Each slice can contain
variants that override its URL or query parameters. Draft keys use
`slice-id@seed` for a primary slice and `slice-id:variant-id@seed` for a variant.
Changing the seed loads that scenario's own verdict, checks and note. A new
seed starts untested. Returning to a previous seed restores its draft when the
review identity matches.

The shell appends a JSON tuple containing the manifest's `build`, its
`contentRevision` and the SHA-256 of the evaluated manifest JSON. Reordering
properties may invalidate a draft conservatively. Use immutable game revision
IDs for both fields, including for external adapters. Rotate them whenever the
target changes. The shell cannot verify the bytes served by a remote game.
The bundled starter uses a digest of the flat, self-contained files under
`public/slices` at build time or on each dev page load. Reload the dev page
or rebuild after a content edit. Replace this example identity when integrating your own game.

The movement example clears held directions when the game loses focus or
the page is hidden. The player coasts to a stop under the selected model.
Press a direction again after returning to resume movement. This is local
to the example and needs no adapter or protocol change. Rebuilding the
previous example restores its behavior and content identity.

If either field or Web Crypto is unavailable, the shell keeps drafts only
until navigation. Save a run or export before leaving. Unknown fields appear
as null. Each newly saved run and export carries its own identity. Mixed
history retains the original snapshots, including older runs with no identity.
An export's active identity applies only to its current drafts. Prior same-seed
drafts from before this change are export-only in `unversionedRecords`.
Rolling back restores the older keys. Export first and keep the current
reader for versioned drafts. No stored draft is migrated on load.

Storage is local-first and namespaced by lab name. Export format version 2
keeps the existing case keys in `records` and identifies their active `seed`.
The `runs` history still includes immutable snapshots across all seeds. A run
keeps the latest 5,000 protocol events and counts older ones in `droppedEvents`.
If the browser refuses to store a draft or run, the shell keeps it in the page,
includes it in exports, and shows a warning.
Older drafts without a known seed remain available as `unseededRecords` in
exports. Legacy index-based check arrays map to stable check IDs when read.

## Security note

The example shell accepts protocol messages only from its active iframe window.
The shell accepts protocol messages only when both the active iframe window and
its resolved origin match. Outbound messages use that exact origin. Integrated
slices must apply the same source-and-origin checks and should keep the iframe
`sandbox`/`allow` list minimal. Never embed an untrusted build with capabilities
it does not need.
