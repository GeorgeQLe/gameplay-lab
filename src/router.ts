import type { ActiveCase, GameplaySlice, LabManifest, SliceVariant } from './types';

const FALLBACK_SEED = 1337;

export function routeToCase(manifest: LabManifest, params: URLSearchParams): ActiveCase {
  const requested = params.get('slice');
  const slice = manifest.slices.find((candidate) => candidate.id === requested) ?? manifest.slices[0]!;
  const variant = slice.variants?.find((candidate) => candidate.id === params.get('variant'));
  const seedParam = params.get('seed')?.trim();
  const parsedSeed = seedParam ? Number(seedParam) : NaN;
  const seed = Number.isSafeInteger(parsedSeed) && parsedSeed >= 0
    ? parsedSeed
    : manifest.defaultSeed ?? FALLBACK_SEED;
  return { slice, variant, seed };
}

export function caseKey(active: Pick<ActiveCase, 'slice' | 'variant'>): string {
  return active.variant ? `${active.slice.id}:${active.variant.id}` : active.slice.id;
}

function queryEntries(query?: Record<string, string | number | boolean>): [string, string][] {
  return Object.entries(query ?? {}).map(([key, value]) => [key, String(value)]);
}

export function launchUrl(active: ActiveCase): string {
  const launch = active.variant?.launch;
  const url = new URL(launch?.url ?? active.slice.launch.url, window.location.href);
  for (const [key, value] of queryEntries(active.slice.launch.query)) url.searchParams.set(key, value);
  for (const [key, value] of queryEntries(launch?.query)) url.searchParams.set(key, value);
  url.searchParams.set('seed', String(active.seed));
  url.searchParams.set('lab', '1');
  return url.href;
}

export function labUrl(slice: GameplaySlice, variant?: SliceVariant, seed?: number): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('slice', slice.id);
  if (variant) url.searchParams.set('variant', variant.id);
  if (seed !== undefined) url.searchParams.set('seed', String(seed));
  return `${url.pathname}${url.search}`;
}

