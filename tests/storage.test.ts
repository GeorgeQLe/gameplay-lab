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
  it('keeps per-seed drafts separate and includes unscoped history only as legacy evidence', () => {
    const storage = new MemoryStorage();
    const id = 'movement-feel:snappy';
    const legacy = new LabStore('test', storage);
    const zero = new LabStore('test', storage, 0);
    const other = new LabStore('test', storage, 42);
    legacy.write(id, { verdict: 'pass', checks: { 'responsive-direction': true }, note: 'old draft' });
    expect(zero.read(id)).toMatchObject({ verdict: 'untested', checks: {}, note: '' });
    zero.write(id, { verdict: 'issue', checks: { 'no-trap': false }, note: 'zero only' });
    expect(other.read(id).verdict).toBe('untested');
    other.write(id, { verdict: 'pass', checks: { 'no-trap': true }, note: '42 only' });
    const session = zero.export(config);
    expect(session.seed).toBe(0);
    expect(session.records[id]).toMatchObject({ verdict: 'issue', note: 'zero only' });
    expect(session.unseededRecords).toEqual({ [id]: legacy.read(id) });
    zero.clear(id);
    expect(zero.read(id).verdict).toBe('untested');
    expect(other.read(id).note).toBe('42 only');
    expect(legacy.read(id).note).toBe('old draft');
  });

  it('isolates parent and variant results and exports both', () => {
    const storage = new MemoryStorage();
    const store = new LabStore('test', storage);
    store.write('movement-feel', { verdict: 'pass', checks: { 'responsive-direction': true }, note: 'baseline' });
    store.write('movement-feel:weighty', { verdict: 'issue', checks: { 'responsive-direction': false }, note: 'slow reversal' });
    expect(store.read('movement-feel').verdict).toBe('pass');
    expect(store.read('movement-feel:weighty').note).toBe('slow reversal');
    expect(store.export(config).records['movement-feel:weighty']?.verdict).toBe('issue');
  });

  it('migrates index-based checks and keeps immutable runs in exports', () => {
    const storage = new MemoryStorage();
    storage.setItem('gameplay-lab:test:movement-feel', JSON.stringify({ verdict: 'pass', checks: [true, false], note: 'legacy' }));
    const store = new LabStore('test', storage);
    const record = store.read('movement-feel', config.slices[0]!.checks);
    expect(record.checks).toMatchObject({ 'responsive-direction': true, 'predictable-stop': false });
    store.saveRun({ schemaVersion: 1, id: 'run-1', savedAt: '2026-08-13T00:00:00.000Z', sliceId: 'movement-feel', seed: 1337, verdict: 'pass', checks: record.checks, note: 'kept', events: [] });
    expect(store.export(config).runs.map((run) => run.id)).toEqual(['run-1']);
  });

  it('drops malformed stored runs without affecting valid history', () => {
    const storage = new MemoryStorage();
    storage.setItem('gameplay-lab:test:__runs__', JSON.stringify([{ schemaVersion: 1, id: 'bad' }]));
    expect(new LabStore('test', storage).runs()).toEqual([]);
  });
});
