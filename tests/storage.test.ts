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
  it('separates the same case and seed across builds, content and manifest changes', () => {
    const storage = new MemoryStorage();
    const id = 'movement-feel:snappy';
    const old = new LabStore('test', storage, 42);
    const pin = { build: 'A', contentRevision: 'spring', manifestSha256: 'a'.repeat(64) };
    const open = (change = {}) => new LabStore('test', storage, 42, { ...pin, ...change });
    const result = { verdict: 'pass' as const, checks: { 'no-trap': true }, note: 'prior' };
    old.write(id, result);
    const a = open();
    expect(a.read(id).verdict).toBe('untested');
    a.write(id, { ...result, note: 'build A' });
    const run = { schemaVersion: 1 as const, id: 'a', savedAt: new Date().toISOString(),
      sliceId: 'movement-feel', variantId: 'snappy', seed: 42, events: [], ...result };
    old.saveRun({ ...run, id: 'legacy' });
    a.saveRun(run);
    for (const change of [{ build: 'B' }, { contentRevision: 'winter' }, { manifestSha256: 'b'.repeat(64) }]) {
      const other = open(change);
      expect(other.read(id)).toMatchObject({ verdict: 'untested', checks: {}, note: '' });
      other.write(id, { ...result, note: 'other' });
      expect(open().read(id).note).toBe('build A');
      other.clear(id);
    }
    const b = open({ build: 'B' });
    expect(() => b.write(id, a.read(id))).toThrow(/another review/);
    expect(b.read(id).verdict).toBe('untested');
    expect(() => a.export({ ...config, build: 'B', contentRevision: 'spring' })).toThrow();
    expect(() => a.export({ ...config, build: 'A', contentRevision: 'winter' })).toThrow();
    b.saveRun({ ...run, id: 'b' });
    const data = a.export({ ...config, build: 'A', contentRevision: 'spring' });
    expect(data.identity).toEqual(pin);
    expect(data.unversionedRecords?.[id]?.note).toBe('prior');
    expect(data.runs.map(r => r.identity)).toEqual([undefined, pin, { ...pin, build: 'B' }]);
    expect(old.read(id).note).toBe('prior');
  });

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

  it('never restores a missing or contradictory identity and retains raw historical entries', () => {
    const storage = new MemoryStorage();
    const id = 'movement-feel';
    const identity = { build: 'alpha', contentRevision: 'winter', manifestSha256: '0'.repeat(64) };
    const a = new LabStore('test', storage, 0, identity);
    const result = { verdict: 'pass' as const, checks: {}, note: 'first' };
    a.write(id, result);
    const key = [...storage.data.keys()][0]!;
    for (const altered of [undefined, {}, { ...identity, build: 'beta' }, null]) {
      storage.setItem(key, JSON.stringify({ ...result, identity: altered }));
      expect(a.read(id).verdict).toBe('untested');
    }
    const missing = { ...identity, contentRevision: null };
    const temporary = new LabStore('test', storage, 0, missing);
    temporary.write(id, result);
    expect(temporary.read(id).verdict).toBe('pass');
    expect(new LabStore('test', storage, 0, missing).read(id).verdict).toBe('untested');
    const run = { schemaVersion: 1 as const, id: 'r', savedAt: new Date().toISOString(),
      sliceId: id, seed: 0, events: [], ...result };
    expect(() => a.saveRun({ ...run, seed: 2 })).toThrow();
    expect(() => a.saveRun({ ...run, identity: missing })).toThrow();
    const history = 'gameplay-lab:test:__runs__';
    storage.setItem(history, JSON.stringify([{ ...run, identity: {} }]));
    a.saveRun(run);
    expect(a.runs()).toEqual([{ ...run, identity }]);
    expect(JSON.parse(storage.getItem(history)!)).toHaveLength(2);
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

  describe('when the browser refuses to store more', () => {
    class LimitedStorage extends MemoryStorage {
      full = false;
      setItem(key: string, value: string) {
        if (this.full) throw new DOMException('quota', 'QuotaExceededError');
        super.setItem(key, value);
      }
    }
    const id = 'movement-feel';
    const draft = (note: string) => ({ verdict: 'issue' as const, checks: {}, note });
    const run = (name: string) => ({ schemaVersion: 1 as const, id: name, savedAt: '2026-08-13T00:00:00.000Z',
      sliceId: id, seed: 1, events: [], ...draft(name) });

    it('keeps the draft in the page and exports it', () => {
      const storage = new LimitedStorage();
      const store = new LabStore('test', storage);
      store.write(id, draft('stored'));
      expect(store.hasUnsavedWork).toBe(false);
      storage.full = true;
      store.write(id, draft('newer'));
      expect(store.hasUnsavedWork).toBe(true);
      expect(store.read(id).note).toBe('newer');
      expect(store.export(config).records[id]?.note).toBe('newer');
      expect(new LabStore('test', storage).read(id).note).toBe('stored');

      storage.full = false;
      store.write(id, draft('newest'));
      expect(store.hasUnsavedWork).toBe(false);
      expect(new LabStore('test', storage).read(id).note).toBe('newest');
    });

    it('keeps the run in the page, exports it, and stores it with the next one', () => {
      const storage = new LimitedStorage();
      const store = new LabStore('test', storage);
      const ids = (from: LabStore) => from.runs().map((item) => item.id);
      expect(store.saveRun(run('a'))).toBe(true);
      storage.full = true;
      expect(store.saveRun(run('b'))).toBe(false);
      expect(store.hasUnsavedWork).toBe(true);
      expect(store.export(config).runs.map((item) => item.id)).toEqual(['a', 'b']);
      expect(ids(new LabStore('test', storage))).toEqual(['a']);

      storage.full = false;
      expect(store.saveRun(run('c'))).toBe(true);
      expect(store.hasUnsavedWork).toBe(false);
      expect(ids(new LabStore('test', storage))).toEqual(['a', 'b', 'c']);
    });

    it('forgets an unsaved draft when it is cleared', () => {
      const storage = new LimitedStorage();
      const store = new LabStore('test', storage);
      storage.full = true;
      store.write(id, draft('unsaved'));
      store.clear(id);
      expect(store.read(id).note).toBe('');
      expect(store.hasUnsavedWork).toBe(false);
    });
  });
});
