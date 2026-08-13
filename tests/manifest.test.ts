import { describe, expect, it } from 'vitest';
import config from '../gameplay-lab.config';
import { validateManifest } from '../src/manifest';

describe('manifest', () => {
  it('accepts the starter manifest', () => {
    expect(validateManifest(config)).toBe(config);
  });

  it('rejects duplicate and malformed slice ids', () => {
    expect(() => validateManifest({ ...config, slices: [config.slices[0]!, config.slices[0]!] })).toThrow(/duplicate slice id/);
    expect(() => validateManifest({ ...config, slices: [{ ...config.slices[0]!, id: 'Bad ID' }] })).toThrow(/kebab-case/);
  });
});

