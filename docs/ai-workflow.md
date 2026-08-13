# Iterating on gameplay with AI

AI performs best when the feedback loop exposes one observable difference at a
time. “Make movement better” has no stopping condition. “In the weighty variant
at seed 1337, reverse direction within 250 ms without exceeding a two-meter
stopping distance” can be implemented, measured, and rejected.

## Shape a useful slice

A good slice has one mechanic, a known initial state, direct access to the
interaction, a cheap reset, and two to five checks visible to a playtester. It
uses the real production code path unless the experiment explicitly replaces
that path.

Avoid miniature replicas of the mechanic. They often validate behavior that
disappears during integration. Prefer a small scene importing the actual player
controller, combat component, camera, or simulation package.

## Compare implementations

Use variants when two implementations answer the same brief. Keep the scene,
seed, inputs, and acceptance checks fixed. Change only the implementation flag:

```text
?slice=grappling-hook&variant=current&seed=1337
?slice=grappling-hook&variant=ai-spring&seed=1337
```

Do not quietly rewrite checks to make a new implementation pass. If the design
intent changes, change the slice brief in a separate commit.

## Give the agent evidence

After a run, mark the exact failed check and write a note using this pattern:

```text
Input: release grapple while moving down-right at the second anchor.
Expected: retain horizontal momentum and cap downward speed.
Observed: horizontal velocity becomes zero for one frame.
First divergence: release frame, immediately after detaching constraint.
```

Then use **Copy AI handoff**. Add a screenshot, replay, trace, or exported run
when available. Ask for the smallest automated test that distinguishes the
fixed behavior from the current behavior.

## Integrate without losing the win

Move the production code and its distinguishing test together. Keep the slice
as a regression harness when the behavior is high-risk, highly subjective, or
expensive to reach in the full game. Archive it only when another cheaper test
fully covers the same failure.

