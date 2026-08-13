import type { LabManifest, LabSessionExport, SliceRecord } from './types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const blankRecord = (): SliceRecord => ({
  verdict: 'untested', checks: [], note: '', updatedAt: new Date(0).toISOString(),
});

export class LabStore {
  constructor(
    private readonly namespace: string,
    private readonly storage: KeyValueStorage = window.localStorage,
  ) {}

  private key(caseId: string): string { return `gameplay-lab:${this.namespace}:${caseId}`; }

  read(caseId: string): SliceRecord {
    try {
      const value = this.storage.getItem(this.key(caseId));
      return value ? { ...blankRecord(), ...JSON.parse(value) as SliceRecord } : blankRecord();
    } catch {
      return blankRecord();
    }
  }

  write(caseId: string, record: Omit<SliceRecord, 'updatedAt'>): SliceRecord {
    const saved = { ...record, updatedAt: new Date().toISOString() };
    this.storage.setItem(this.key(caseId), JSON.stringify(saved));
    return saved;
  }

  clear(caseId: string): void { this.storage.removeItem(this.key(caseId)); }

  export(manifest: LabManifest): LabSessionExport {
    const records: Record<string, SliceRecord> = {};
    for (const slice of manifest.slices) {
      records[slice.id] = this.read(slice.id);
      for (const variant of slice.variants ?? []) records[`${slice.id}:${variant.id}`] = this.read(`${slice.id}:${variant.id}`);
    }
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      lab: { name: manifest.name, build: manifest.build },
      records,
    };
  }
}

