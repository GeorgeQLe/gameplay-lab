import { beforeEach, describe, expect, it } from 'vitest';
import config from '../gameplay-lab.config';
import { caseKey, launchUrl, routeToCase } from '../src/router';

describe('router', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', { value: { location: { href: 'http://localhost:4173/' } }, configurable: true });
  });

  it('resolves a slice, variant, and deterministic seed', () => {
    const active = routeToCase(config, new URLSearchParams('slice=movement-feel&variant=weighty&seed=42'));
    expect(caseKey(active)).toBe('movement-feel:weighty');
    expect(launchUrl(active)).toBe('http://localhost:4173/slices/movement.html?model=weighty&seed=42&lab=1');
  });

  it('falls back safely for unknown routes and invalid seeds', () => {
    const active = routeToCase(config, new URLSearchParams('slice=unknown&variant=unknown&seed=nope'));
    expect(active.slice.id).toBe('movement-feel');
    expect(active.variant).toBeUndefined();
    expect(active.seed).toBe(1337);
  });

  it('distinguishes a missing seed from an explicit zero', () => {
    for (const search of ['', 'seed=', 'seed=%20']) {
      expect(routeToCase(config, new URLSearchParams(search)).seed).toBe(config.defaultSeed);
    }
    expect(routeToCase(config, new URLSearchParams('seed=0')).seed).toBe(0);
  });
});

