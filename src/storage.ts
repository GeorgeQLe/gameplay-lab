import type { AcceptanceCheck, LabManifest, LabRun, LabSessionExport, SliceRecord } from './types';
import { isGameMessage } from './protocol';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const blankRecord = (): SliceRecord => ({
  schemaVersion: 2, verdict: 'untested', checks: {}, note: '', updatedAt: new Date(0).toISOString(),
});
const object = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const verdict = (value: unknown): value is SliceRecord['verdict'] => value === 'pass' || value === 'issue' || value === 'untested';
const run = (value: unknown): value is LabRun => object(value) && value.schemaVersion === 1
  && typeof value.id === 'string' && typeof value.savedAt === 'string' && typeof value.sliceId === 'string'
  && (value.variantId === undefined || typeof value.variantId === 'string') && Number.isSafeInteger(value.seed)
  && verdict(value.verdict) && object(value.checks) && Object.values(value.checks).every((item) => typeof item === 'boolean')
  && typeof value.note === 'string' && Array.isArray(value.events) && value.events.every(isGameMessage);

export class LabStore {
  constructor(
    private readonly namespace: string,
    private readonly storage: KeyValueStorage = window.localStorage,
    private readonly seed?: number,
  ) {}

  private key(caseId: string): string {
    const suffix = this.seed === undefined ? '' : `@${this.seed}`;
    return `gameplay-lab:${this.namespace}:${caseId}${suffix}`;
  }
  private runsKey(): string { return `gameplay-lab:${this.namespace}:__runs__`; }

  read(caseId: string, checks: AcceptanceCheck[] = []): SliceRecord {
    try {
      const value = this.storage.getItem(this.key(caseId));
      if (!value) return blankRecord();
      const parsed: unknown = JSON.parse(value);
      if (!object(parsed)) return blankRecord();
      const legacyChecks = Array.isArray(parsed.checks) ? parsed.checks : null;
      const migratedChecks = legacyChecks
        ? Object.fromEntries(checks.map((check, index) => [check.id, legacyChecks[index] === true]))
        : object(parsed.checks) ? Object.fromEntries(Object.entries(parsed.checks).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean')) : {};
      return {
        schemaVersion: 2,
        verdict: verdict(parsed.verdict) ? parsed.verdict : 'untested',
        checks: migratedChecks,
        note: typeof parsed.note === 'string' ? parsed.note : '',
        updatedAt: typeof parsed.updatedAt === 'string' && !Number.isNaN(Date.parse(parsed.updatedAt)) ? parsed.updatedAt : new Date(0).toISOString(),
      };
    } catch {
      return blankRecord();
    }
  }

  write(caseId: string, record: Omit<SliceRecord, 'updatedAt' | 'schemaVersion'>): SliceRecord {
    const saved = { schemaVersion: 2 as const, ...record, updatedAt: new Date().toISOString() };
    this.storage.setItem(this.key(caseId), JSON.stringify(saved));
    return saved;
  }

  clear(caseId: string): void { this.storage.removeItem(this.key(caseId)); }

  runs(): LabRun[] {
    try {
      const value: unknown = JSON.parse(this.storage.getItem(this.runsKey()) ?? '[]');
      return Array.isArray(value) ? value.filter(run) : [];
    } catch { return []; }
  }

  saveRun(run: LabRun): void {
    this.storage.setItem(this.runsKey(), JSON.stringify([...this.runs(), run]));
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
    // Historical drafts have no reliable seed. Keep them available for export only.
    const legacy: Record<string, SliceRecord> = this.seed === undefined ? {} : new LabStore(this.namespace, this.storage).records(manifest);
    const unseededRecords = Object.fromEntries(Object.entries(legacy).filter(([, record]) =>
      record.verdict !== 'untested' || record.note || Object.keys(record.checks).length));
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      lab: { name: manifest.name, build: manifest.build },
      ...(this.seed === undefined ? {} : { seed: this.seed }),
      ...(Object.keys(unseededRecords).length ? { unseededRecords } : {}),
      records: this.records(manifest), runs: this.runs(),
    };
  }
}
