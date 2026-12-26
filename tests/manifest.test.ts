import { describe, expect, it } from 'vitest';
import config from '../gameplay-lab.config';
import { reviewIdentity, validateManifest } from '../src/manifest';

describe('manifest', () => {
  it('pins the evaluated manifest including actual checks and launch options', async () => {
    const pin = await reviewIdentity(config);
    expect(pin.manifestSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(await reviewIdentity(structuredClone(config))).toEqual(pin);
    const other = structuredClone(config);
    other.slices[0]!.checks[0]!.text += '?';
    expect((await reviewIdentity(other)).manifestSha256).not.toBe(pin.manifestSha256);
    expect(() => validateManifest({ ...config, contentRevision: ' ' })).toThrow(/contentRevision/);
  });
  it('accepts the starter manifest', () => {
    expect(validateManifest(config)).toBe(config);
  });

  it('rejects duplicate and malformed slice ids', () => {
    expect(() => validateManifest({ ...config, slices: [config.slices[0]!, config.slices[0]!] })).toThrow(/duplicate slice id/);
    expect(() => validateManifest({ ...config, slices: [{ ...config.slices[0]!, id: 'Bad ID' }] })).toThrow(/kebab-case/);
  });
});

