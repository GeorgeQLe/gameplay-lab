import { describe, expect, it } from 'vitest';
import config from '../gameplay-lab.config';
import { LabStore, type KeyValueStorage } from '../src/storage';

class MemoryStorage implements KeyValueStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  removeItem(key: string) { this.data.delete(key); }
}

describe('lab store', () => {
  it('isolates parent and variant results and exports both', () => {
    const storage = new MemoryStorage();
    const store = new LabStore('test', storage);
    store.write('movement-feel', { verdict: 'pass', checks: [true, true, true], note: 'baseline' });
    store.write('movement-feel:weighty', { verdict: 'issue', checks: [false], note: 'slow reversal' });
    expect(store.read('movement-feel').verdict).toBe('pass');
    expect(store.read('movement-feel:weighty').note).toBe('slow reversal');
    expect(store.export(config).records['movement-feel:weighty']?.verdict).toBe('issue');
  });
});
