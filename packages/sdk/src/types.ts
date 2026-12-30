/**
 * Canonical substrate contracts shared across every Laplace-UI product.
 */

export type EntityId = string; // 32 lowercase hex chars (BLAKE3-128)

export type ModalityId =
  | 'image'
  | 'audio'
  | 'video'
  | 'document'
  | 'lexical'
  | 'world'
  | 'chess-player'
  | 'chess-game'
  | 'math'
  | 'code'
  | 'unicode'
  | 'claim'
  | 'witness';

export type StrandState = 'confirmed' | 'contested' | 'refuted' | 'thin' | 'prior' | 'structural';

export type StrandKind =
  | 'contains'
  | 'contained-in'
  | 'precedes'
  | 'follows'
  | 'co-occurs'
  | 'shape-similar'
  | `attested:${string}`;

export interface EntityRef {
  id: EntityId;
  label: string;
  tier?: number;
  kind?: string;
}

export interface Spider {
  witness: EntityRef;
  trust: string;
  count: number;
  lineage?: string;
  score?: number;
  position?: number;
}

export interface Strand {
  from: EntityRef;
  to: EntityRef;
  kind: StrandKind;
  strength: number | null;
  uncertainty: number | null;
  state: StrandState;
  spiders: Spider[];
  via?: EntityRef;
  claimId?: EntityId;
  position?: number;
  run?: number;
  pathTier?: number;
  occurrences?: number;
  paths?: number;
  distances?: { geodesic: number | null; frechet: number | null };
}

export type TruncationReason = 'limit' | 'candidate_budget' | 'hop_budget' | 'timeout' | null;

/**
 * Honest coverage metadata required on every bounded substrate or admin read.
 * Prevents presenting a capped slice as an exact total or a timeout as an empty result.
 */
export interface CoverageMeta {
  loaded: number;
  total: number | null;
  offset?: number;
  limit?: number;
  cursor?: string | null;
  truncated: boolean;
  truncationReason?: TruncationReason;
  scope?: string;
  elapsedMs?: number;
}

export interface CoverageEnvelope<T> {
  items: T[];
  coverage: CoverageMeta;
  sources?: Spider[];
}

export interface MediaInfo {
  mediaKind: 'image' | 'audio' | 'video' | 'pdf' | 'binary';
  mimeType: string;
  width?: number;
  height?: number;
  channels?: number;
  sampleRate?: number;
  durationMs?: number;
  frameCount?: number;
  metadata?: Record<string, string>;
}

export interface EpistemicSummary {
  evidenceCount: number;
  confirmed: number;
  contested: number;
  refuted: number;
  thin: number;
  witnessCount: number;
  rating?: number | null;
  deviation?: number | null;
}

export interface StatementPart {
  id: EntityId;
  label: string;
  role: string;
  gloss?: string;
}

export interface EntitySheetBootstrap {
  ref: EntityRef;
  exists: boolean;
  coord: [number, number, number, number] | null;
  hilbert: string | null;
  size: number;
  banks: Record<string, string>;
  physicalityBanks?: Record<string, string>[];
  highways: string[];
  media: MediaInfo | null;
  standing: EpistemicSummary | null;
  statement?: {
    parts: StatementPart[];
    confidence: number | null;
    rating: number | null;
    deviation: number | null;
    witnesses: number;
    matches: number;
  } | null;
  isWitness?: boolean;
  detectedModalities?: ModalityId[];
}

export type ResourceStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'partial'
  | 'empty'
  | 'error'
  | 'gated'
  | 'cancelled';

export interface AuthPrincipal {
  kind: 'user' | 'api_key' | 'operator' | 'dev';
  id: string;
  label: string;
  email?: string | null;
  tenantId: string;
  permissions: string[];
}
