import type { EntityRef } from '../types.js';

export interface RawEntityPreview {
  id_hex: string;
  label: string;
  type?: string | null;
  category?: string | null;
  tier?: number | null;
  exists?: boolean;
  evidence_count?: number;
}

export interface RawConsensusRow {
  direction: 'in' | 'out';
  type: string;
  entity_id_hex: string;
  entity_label: string;
  eff_mu?: number | null;
  witnesses?: number;
  claim_id_hex?: string | null;
  spiders?: {
    witness_id_hex: string;
    witness_label: string;
    trust: number;
    games: number;
    lineage_id_hex?: string | null;
    score?: number;
    position?: number | null;
  }[];
}

export interface RawEntityDetail {
  id_hex: string;
  label: string;
  type?: string | null;
  category?: string | null;
  tier?: number | null;
  exists: boolean;
  hilbert?: string | null;
  banks?: Record<string, string> | null;
  highway_list?: string | null;
  highway_say?: string | null;
  physicalities?: {
    tier?: number | null;
    type?: number | null;
    n_constituents: number;
    x: number;
    y: number;
    z: number;
    m: number;
    radius?: number;
    vertices?: {
      ordinal: number;
      child_id_hex: string;
      child_label?: string;
      run_length: number;
      flags?: number;
    }[];
  }[];
  packed_vertices?: {
    ordinal: number;
    x: number;
    y: number;
    z: number;
    m: number;
    child_id_hex: string;
    run_length: number;
    flags?: number;
  }[];
  realized_vertices?: {
    ordinal: number;
    x: number;
    y: number;
    z: number;
    m: number;
    child_id_hex: string;
    child_label?: string;
    radius: number;
  }[];
  constituents?: {
    ordinal: number;
    child_id_hex: string;
    child_label?: string;
    run_length: number;
    flags?: number;
  }[];
  consensus_out?: RawConsensusRow[];
  consensus_in?: RawConsensusRow[];
  senses?: {
    sense_id_hex?: string;
    synset_id_hex?: string;
    synset_label?: string;
    eff_mu?: number | null;
    witnesses?: number;
  }[];
  salient_facts?: {
    type?: string;
    fact?: string;
    eff_mu?: number | null;
    witnesses?: number;
  }[];
  scan?: {
    full?: boolean;
    consensus_limit?: number | null;
    evidence_limit?: number | null;
    hops?: number;
    fanout?: number;
    max_nodes?: number | null;
    consensus_out_truncated?: boolean;
    consensus_in_truncated?: boolean;
    evidence_truncated?: boolean;
    graph_truncated?: boolean;
    members_truncated?: boolean | null;
    peers_truncated?: boolean | null;
    members_limit?: number | null;
    peers_limit?: number | null;
    members_loaded?: number | null;
    peers_loaded?: number | null;
    peer_scope?: string | null;
  };
  statement?: {
    parts: { id: string; label: string; role: string; gloss?: string }[];
    confidence: number | null;
    rating: number | null;
    deviation: number | null;
    witnesses: number;
    matches: number;
  } | null;
}

export interface RawMediaMeta {
  id_hex: string;
  media_kind: 'image' | 'audio' | 'video' | 'pdf' | 'binary';
  mime_type: string;
  codec: string;
  width: number;
  height: number;
  channels: number;
  sample_rate: number;
  frame_count: number;
}

export interface RawEntityRecord {
  id_hex: string;
  confirmed: number;
  contested: number;
  refuted: number;
  thin: number;
  evidence_count?: number;
  witness_count?: number;
  rating?: number | null;
  deviation?: number | null;
}

export type GraphEdgeFamily = 'consensus' | 'attestation' | 'path';

export interface GraphResponse {
  center_id_hex?: string;
  hops?: number;
  fanout?: number;
  max_nodes?: number;
  nodes: {
    id_hex: string;
    label: string;
    tier?: number | null;
    kind?: string;
    depth?: number;
    hop?: number;
    belief_x?: number | null;
    belief_y?: number | null;
    belief_z?: number | null;
  }[];
  edges: {
    source: string;
    target: string;
    relation: string;
    kind?: GraphEdgeFamily;
    hop?: number;
    ordinal?: number | null;
    run_length?: number | null;
    eff_mu?: number | null;
    witnesses?: number;
    complete_weight?: number | null;
    refuted?: boolean;
    rating?: number | null;
    rd?: number | null;
    claim_id_hex?: string | null;
  }[];
  truncated?: boolean;
  elapsed_ms?: number;
}

export interface ContainersResponse {
  containers: {
    container_id_hex: string;
    container_label: string;
    source_id_hex?: string | null;
    source_label?: string | null;
    tier?: number;
    occurrences?: number;
  }[];
  total?: number | null;
  offset?: number;
  limit?: number;
  has_more?: boolean;
}

export interface NeighborsResponse {
  neighbors: {
    id_hex: string;
    structural: {
      neighbor_id_hex?: string | null;
      neighbor: string;
      geodesic?: number | null;
      frechet?: number | null;
      radius?: number | null;
      x?: number | null;
      y?: number | null;
      z?: number | null;
      m?: number | null;
    }[];
  };
}

export interface TaxonomyResponse {
  entity?: EntityRef;
  up?: { id: string; label: string; eff_mu?: number }[];
  children?: { id: string; label: string; eff_mu?: number }[];
  broader?: { id_hex: string; label: string; relation?: string; witnesses?: number; eff_mu?: number }[];
  narrower?: { id_hex: string; label: string; relation?: string; witnesses?: number; eff_mu?: number }[];
}

export interface LexiconResponse {
  readings?: { text: string; witnesses?: number; claim_ids: string[] }[];
  connections?: { from: string; from_id?: string; relation: string; to: string; to_id?: string; claim_id: string }[];
}

export interface ExploreMemberItem {
  member: string;
  relation: string;
  member_id_hex?: string | null;
  eff_mu?: number | null;
  witnesses?: number | null;
}

export interface ExplorePeerItem {
  peer: string;
  kind: string;
  strength?: number | null;
  peer_id_hex?: string | null;
  relation_id_hex?: string | null;
  route?: number | null;
}

export interface ExploreMembersResult {
  id_hex: string;
  members: ExploreMemberItem[];
  truncated: boolean;
  limit: number | null;
  scope: string;
}

export interface ExplorePeersResult {
  id_hex: string;
  peers: ExplorePeerItem[];
  truncated: boolean;
  limit: number | null;
  peer_scope: string;
}
