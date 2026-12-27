import type { AcceptanceCheck, LabManifest, LabRun, LabSessionExport, ReviewIdentity, SliceRecord } from './types';
import { isGameMessage } from './protocol';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

// Accessing the storage property itself can throw in a restricted browser.
const browserStorage: KeyValueStorage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
};

const blankRecord = (): SliceRecord => ({
  schemaVersion: 2, verdict: 'untested', checks: {}, note: '', updatedAt: new Date(0).toISOString(),
});
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const verdict = (value: unknown): value is SliceRecord['verdict'] => value === 'pass' || value === 'issue' || value === 'untested';
const revision = (value: unknown) => value === null || (typeof value === 'string' && Boolean(value.trim()));
const validIdentity = (value: unknown): value is ReviewIdentity => object(value)
  && revision(value.build) && revision(value.contentRevision)
  && (value.manifestSha256 === null || (typeof value.manifestSha256 === 'string' && /^[a-f0-9]{64}$/.test(value.manifestSha256)));
const scope = (pin: ReviewIdentity) => JSON.stringify([pin.build, pin.contentRevision, pin.manifestSha256]);
const run = (value: unknown): value is LabRun => object(value) && value.schemaVersion === 1
  && (value.identity === undefined || validIdentity(value.identity))
  && typeof value.id === 'string' && typeof value.savedAt === 'string' && typeof value.sliceId === 'string'
  && (value.variantId === undefined || typeof value.variantId === 'string') && Number.isSafeInteger(value.seed)
  && verdict(value.verdict) && object(value.checks) && Object.values(value.checks).every((item) => typeof item === 'boolean')
  && typeof value.note === 'string' && Array.isArray(value.events) && value.events.every(isGameMessage);

export class LabStore {
  // Drafts kept only in this page: those the browser refused to store, and all of
  // them when an incomplete identity cannot safely reopen a previous build's draft.
  private readonly temporary = new Map<string, string>();
  // Runs the browser refused to store. They stay in exports and are retried.
  private unsavedRuns: LabRun[] = [];
  readonly transient: boolean;
  constructor(
    private readonly namespace: string,
    private readonly storage: KeyValueStorage = browserStorage,
    private readonly seed?: number,
    private readonly identity?: ReviewIdentity,
  ) {
    if (identity !== undefined) {
      if (!validIdentity(identity) || seed === undefined) throw new Error('Invalid review identity or missing seed');
      this.identity = Object.freeze({ ...identity });
    }
    this.transient = Boolean(identity && (!identity.build || !identity.contentRevision || !identity.manifestSha256));
  }

  private key(caseId: string): string {
    const suffix = this.seed === undefined ? '' : `@${this.seed}`;
    const version = this.identity ? '#' + scope(this.identity) : '';
    return `gameplay-lab:${this.namespace}:${caseId}${suffix}${version}`;
  }
  private runsKey(): string { return `gameplay-lab:${this.namespace}:__runs__`; }

  read(caseId: string, checks: AcceptanceCheck[] = []): SliceRecord {
    try {
      const key = this.key(caseId);
      const value = this.temporary.get(key) ?? (this.transient ? null : this.storage.getItem(key));
      if (!value) return blankRecord();
      const parsed: unknown = JSON.parse(value);
      if (!object(parsed)) return blankRecord();
      if (this.identity && (!validIdentity(parsed.identity) || scope(parsed.identity) !== scope(this.identity))) return blankRecord();
      const legacyChecks = Array.isArray(parsed.checks) ? parsed.checks : null;
      const migratedChecks = legacyChecks
        ? Object.fromEntries(checks.map((check, index) => [check.id, legacyChecks[index] === true]))
        : object(parsed.checks) ? Object.fromEntries(Object.entries(parsed.checks).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')) : {};
      return {
        schemaVersion: 2,
        ...(this.identity && { identity: this.identity }),
        verdict: verdict(parsed.verdict) ? parsed.verdict : 'untested',
        checks: migratedChecks,
        note: typeof parsed.note === 'string' ? parsed.note : '',
        updatedAt: typeof parsed.updatedAt === 'string' && !Number.isNaN(Date.parse(parsed.updatedAt)) ? parsed.updatedAt : new Date(0).toISOString(),
      };
    } catch {
      return blankRecord();
    }
  }

  /** True when some work exists only in this page and is lost on reload unless exported. */
  get hasUnsavedWork(): boolean {
    return this.unsavedRuns.length > 0 || (!this.transient && this.temporary.size > 0);
  }

  /** Never throws because storage is full: the draft is then kept in this page, see hasUnsavedWork. */
  write(caseId: string, record: Omit<SliceRecord, 'updatedAt' | 'schemaVersion'>): SliceRecord {
    if (record.identity !== undefined && (!this.identity || !validIdentity(record.identity) ||
      scope(record.identity) !== scope(this.identity))) throw new Error('Draft belongs to another review');
    const saved = { schemaVersion: 2 as const, ...record, identity: this.identity, updatedAt: new Date().toISOString() };
    const key = this.key(caseId);
    this.temporary.set(key, JSON.stringify(saved));
    if (!this.transient && this.store(key, JSON.stringify(saved))) this.temporary.delete(key);
    return saved;
  }

  clear(caseId: string): void {
    this.temporary.delete(this.key(caseId));
    if (!this.transient) this.storage.removeItem(this.key(caseId));
  }

  private store(key: string, value: string): boolean {
    try {
      this.storage.setItem(key, value);
      return true;
    } catch {
      return false; // The browser's quota is used up, or it blocks storage.
    }
  }

  runs(): LabRun[] {
    return [...this.storedRuns(), ...this.unsavedRuns];
  }

  private storedRuns(): LabRun[] {
    try {
      const value: unknown = JSON.parse(this.storage.getItem(this.runsKey()) ?? '[]');
      return Array.isArray(value) ? value.filter(run) : [];
    } catch { return []; }
  }

  /**
   * Returns whether the run is stored in the browser. If not, it is kept in this
   * page: exports include it, and the next saveRun tries to store it again.
   */
  saveRun(run: LabRun): boolean {
    if (this.identity && (run.seed !== this.seed || (run.identity !== undefined &&
      (!validIdentity(run.identity) || scope(run.identity) !== scope(this.identity))))) {
      throw new Error('Run belongs to another review');
    }
    const saved = this.identity ? { ...run, identity: this.identity } : run;
    const pending = [...this.unsavedRuns, saved];
    // Do not overwrite a history we cannot read. Keep new runs for export and retry.
    let previous: string | null;
    try {
      previous = this.storage.getItem(this.runsKey());
    } catch {
      this.unsavedRuns = pending;
      return false;
    }
    const history: unknown = JSON.parse(previous ?? '[]');
    if (!Array.isArray(history)) throw new Error('Cannot append to invalid run history');
    const stored = this.store(this.runsKey(), JSON.stringify([...history, ...pending]));
    this.unsavedRuns = stored ? [] : pending;
    return stored;
  }

  private records(manifest: LabManifest): Record<string, SliceRecord> {
    const records: Record<string, SliceRecord> = {};
    for (const slice of manifest.slices) {
      records[slice.id] = this.read(slice.id, slice.checks);
      for (const variant of slice.variants ?? []) records[`${slice.id}:${variant.id}`] = this.read(`${slice.id}:${variant.id}`, slice.checks);
    }
    return records;
  }

  export(manifest: LabManifest): LabSessionExport {
    if (this.identity && ((manifest.build ?? null) !== this.identity.build ||
      (manifest.contentRevision ?? null) !== this.identity.contentRevision)) {
      throw new Error('Manifest belongs to another build or content revision');
    }
    // Historical drafts have no reliable seed. Keep them available for export only.
    const legacy: Record<string, SliceRecord> = this.seed === undefined ? {} : new LabStore(this.namespace, this.storage).records(manifest);
    const edited = (records: Record<string, SliceRecord>) => Object.fromEntries(Object.entries(records).filter(([, record]) =>
      record.verdict !== 'untested' || record.note || Object.keys(record.checks).length));
    const unseededRecords = edited(legacy);
    const unversionedRecords = this.identity
      ? edited(new LabStore(this.namespace, this.storage, this.seed).records(manifest)) : {};
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      lab: { name: manifest.name, build: manifest.build },
      ...(this.identity && { identity: this.identity }),
      ...(Object.keys(unversionedRecords).length ? { unversionedRecords } : {}),
      ...(this.seed === undefined ? {} : { seed: this.seed }),
      ...(Object.keys(unseededRecords).length ? { unseededRecords } : {}),
      records: this.records(manifest), runs: this.runs(),
    };
  }
}
