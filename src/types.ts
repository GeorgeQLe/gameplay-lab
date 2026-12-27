export type LabVerdict = 'pass' | 'issue' | 'untested';

export interface AcceptanceCheck {
  id: string;
  text: string;
}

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
  checks: AcceptanceCheck[];
  launch: SliceLaunch;
  variants?: SliceVariant[];
  tags?: string[];
  instructions?: string[];
}

export interface LabManifest {
  schemaVersion: 2;
  name: string;
  description?: string;
  build?: string;
  contentRevision?: string;
  defaultSeed?: number;
  slices: GameplaySlice[];
}

export interface ActiveCase {
  slice: GameplaySlice;
  variant?: SliceVariant;
  seed: number;
}

export interface ReviewIdentity {
  build: string | null;
  contentRevision: string | null;
  manifestSha256: string | null;
}

export interface SliceRecord {
  identity?: ReviewIdentity;
  schemaVersion: 2;
  verdict: LabVerdict;
  checks: Record<string, boolean>;
  note: string;
  updatedAt: string;
}

export interface LabRun {
  identity?: ReviewIdentity;
  schemaVersion: 1;
  id: string;
  savedAt: string;
  sliceId: string;
  variantId?: string;
  seed: number;
  verdict: LabVerdict;
  checks: Record<string, boolean>;
  note: string;
  events: import('./protocol').GameToLabMessage[];
  /** Number of older events left out because the slice sent more than a run keeps. */
  droppedEvents?: number;
}

export interface LabSessionExport {
  identity?: ReviewIdentity;
  unversionedRecords?: Record<string, SliceRecord>;
  schemaVersion: 2;
  exportedAt: string;
  lab: Pick<LabManifest, 'name' | 'build'>;
  seed?: number;
  unseededRecords?: Record<string, SliceRecord>;
  records: Record<string, SliceRecord>;
  runs: LabRun[];
}
