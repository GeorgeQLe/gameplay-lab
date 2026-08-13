export type LabVerdict = 'pass' | 'issue' | 'untested';

export interface SliceLaunch {
  /** URL of a web build, local harness, stream, or explanatory page. */
  url: string;
  /** Extra query parameters passed to this slice. */
  query?: Record<string, string | number | boolean>;
}

export interface SliceVariant {
  id: string;
  title: string;
  description?: string;
  launch?: Partial<SliceLaunch>;
  tags?: string[];
}

export interface GameplaySlice {
  id: string;
  title: string;
  group: string;
  description: string;
  checks: string[];
  launch: SliceLaunch;
  variants?: SliceVariant[];
  tags?: string[];
  instructions?: string[];
}

export interface LabManifest {
  schemaVersion: 1;
  name: string;
  description?: string;
  build?: string;
  defaultSeed?: number;
  slices: GameplaySlice[];
}

export interface ActiveCase {
  slice: GameplaySlice;
  variant?: SliceVariant;
  seed: number;
}

export interface SliceRecord {
  verdict: LabVerdict;
  checks: boolean[];
  note: string;
  updatedAt: string;
}

export interface LabSessionExport {
  schemaVersion: 1;
  exportedAt: string;
  lab: Pick<LabManifest, 'name' | 'build'>;
  records: Record<string, SliceRecord>;
}

