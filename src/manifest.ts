import type { GameplaySlice, LabManifest, ReviewIdentity } from './types';

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Invalid gameplay lab manifest: ${message}`);
}

function validateSlice(slice: GameplaySlice, seen: Set<string>): void {
  assert(ID_PATTERN.test(slice.id), `slice id "${slice.id}" must be kebab-case`);
  assert(!seen.has(slice.id), `duplicate slice id "${slice.id}"`);
  seen.add(slice.id);
  assert(Boolean(slice.title.trim()), `${slice.id} needs a title`);
  assert(Boolean(slice.group.trim()), `${slice.id} needs a group`);
  assert(Boolean(slice.description.trim()), `${slice.id} needs a description`);
  assert(slice.checks.length > 0, `${slice.id} needs at least one acceptance check`);
  const checks = new Set<string>();
  for (const check of slice.checks) {
    assert(ID_PATTERN.test(check.id), `check id "${check.id}" in ${slice.id} must be kebab-case`);
    assert(!checks.has(check.id), `duplicate check "${check.id}" in ${slice.id}`);
    checks.add(check.id);
    assert(Boolean(check.text.trim()), `${slice.id}/${check.id} has empty check text`);
  }
  assert(Boolean(slice.launch.url.trim()), `${slice.id} needs a launch URL`);

  const variants = new Set<string>();
  for (const variant of slice.variants ?? []) {
    assert(ID_PATTERN.test(variant.id), `variant id "${variant.id}" must be kebab-case`);
    assert(!variants.has(variant.id), `duplicate variant "${variant.id}" in ${slice.id}`);
    variants.add(variant.id);
    assert(Boolean(variant.title.trim()), `${slice.id}/${variant.id} needs a title`);
  }
}

export function validateManifest(manifest: LabManifest): LabManifest {
  assert(manifest.schemaVersion === 2, 'schemaVersion must be 2');
  assert(Boolean(manifest.name.trim()), 'name is required');
  for (const key of ['build', 'contentRevision'] as const) {
    const value = manifest[key];
    assert(value === undefined || (typeof value === 'string' && value.trim()), key + ' must be nonempty');
  }
  assert(manifest.slices.length > 0, 'at least one slice is required');
  const seen = new Set<string>();
  manifest.slices.forEach((slice) => validateSlice(slice, seen));
  return manifest;
}

// Include the evaluated manifest, even when only a launch query or check text changed.
export async function reviewIdentity(manifest: LabManifest): Promise<ReviewIdentity> {
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  const digest = await globalThis.crypto?.subtle?.digest('SHA-256', bytes);
  return {
    build: manifest.build ?? null,
    contentRevision: manifest.contentRevision ?? null,
    manifestSha256: digest ? Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('') : null,
  };
}
