import type { StorageProofNode, StorageProofPackedVertex, StorageProofRealizedVertex } from '@laplace/sdk';

export type GlomeProjection = 'placement' | 'packed' | 'carrier';
export type GlomeColorBy = 'kind' | 'tier' | 'depth' | 'ordinal';

export interface GlomeNode {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  m?: number;
  ordinal?: number;
  runLength?: number;
  mu?: number;
  evidenceRows?: number;
  kind?: 'primary' | 'constituent' | 'neighbor' | 'walk' | 'peer';
  color?: string;
  tier?: number;
  parentId?: string;
}

export interface CarrierLane {
  slot: bigint;
  bits: string;
  rawHex: string;
}

export const GLOME_SHELL = 0.85;
export const GLOME_CAMERA_START = 2.25;
export const TWO_POW_53_MINUS_1 = (1n << 53n) - 1n;
export const MANTISSA_MASK = (1n << 52n) - 1n;
export const TWO_PI = 6.2831853071795864769252867665590057683943387987502;
export const SUPER_FIB_PHI = 1.4142135623730951454746218587388284504413604736328125;
export const SUPER_FIB_PSI = 1.5337511687552042888118041448362171649932861328125;

const VISIBLE_CONTROL: Record<string, string> = {
  ' ': '␠', '\n': '↵', '\r': '␍', '\t': '⇥', '\u00a0': '⍽', '\u0000': '␀', '\u007f': '␡',
};
const HEX_ID = /^(?:\\x)?[0-9a-f]{32}$/i;

export function readableGlomeLabel(label: string | null | undefined, id?: string | null): string {
  const raw = label ?? '';
  const shortId = id && HEX_ID.test(id) ? `${id.replace(/^\\x/, '').slice(0, 6).toLowerCase()}…` : '';
  const unnamed = shortId ? `entity · ${shortId}` : 'unnamed';
  if (!raw) return unnamed;
  const trimmed = raw.trim();
  if (HEX_ID.test(trimmed)) return `entity · ${trimmed.replace(/^\\x/, '').slice(0, 6).toLowerCase()}…`;
  const cpMatch = /^u\+([0-9a-f]{4,6})$/i.exec(trimmed);
  if (cpMatch && cpMatch[1]) return `U+${cpMatch[1].toUpperCase()}`;
  const allBlank = trimmed === '';
  let out = '';
  for (const ch of raw) {
    const cp = ch.codePointAt(0) ?? 0;
    if ((ch === ' ' || ch === '\u00a0') && !allBlank) out += ch;
    else if (VISIBLE_CONTROL[ch]) out += VISIBLE_CONTROL[ch];
    else if (cp < 0x20) out += String.fromCodePoint(0x2400 + cp);
    else out += ch;
  }
  const kept = out.replace(/[□]/gu, '').trim();
  if (!kept) return unnamed;
  const chars = Array.from(kept);
  return chars.length > 42 ? `${chars.slice(0, 41).join('')}…` : kept;
}

export function unpackMantissaCoord(value: number, axis: 'x' | 'y' | 'z' | 'm'): number {
  if (!Number.isFinite(value)) return 0;
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value, false);
  const raw = view.getBigUint64(0, false);
  const exp = Number((raw >> 52n) & 0x7ffn);
  const frac = raw & MANTISSA_MASK;

  if (axis === 'm' && Number.isInteger(value) && value >= 1 && value < 2 ** 53) {
    const run30 = Number(BigInt(value) & ((1n << 30n) - 1n)) || 1;
    return (run30 / 1073741824) * 2 - 1;
  }
  if (exp === 0x3fd && axis !== 'm') {
    if (axis === 'x' || axis === 'y') {
      return (Number(frac & ((1n << 43n) - 1n)) / 8796093022208) * 2 - 1;
    }
    return (Number(frac & ((1n << 42n) - 1n)) / 4398046511104) * 2 - 1;
  }
  if (exp === 0x3ff) {
    const signBit = (raw >> 63n) & 1n;
    const slot53 = (signBit << 52n) | frac;
    if (axis === 'z') return (Number(slot53 & ((1n << 22n) - 1n)) / 4194304) * 2 - 1;
    return (Number(slot53) / 9007199254740992) * 2 - 1;
  }
  return Math.max(-1, Math.min(1, value));
}

export function unpackPathM(m: number): { run: number; said: number; outcome: number; position: number } {
  const bits = Number.isInteger(m) && m >= 1 && m < 2 ** 53 ? BigInt(m) : 1n;
  return {
    run: Number(bits & ((1n << 30n) - 1n)) || 1,
    said: Number((bits >> 30n) & 0x7n),
    outcome: Number((bits >> 33n) & 0x3n),
    position: Number((bits >> 35n) & ((1n << 18n) - 1n)),
  };
}

export function carrierLane(value: number): CarrierLane {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value, false);
  const raw = view.getBigUint64(0, false);
  const slot = (((raw >> 63n) & 1n) << 52n) | (raw & MANTISSA_MASK);
  return {
    slot,
    bits: slot.toString(2).padStart(53, '0'),
    rawHex: raw.toString(16).padStart(16, '0'),
  };
}

export function metadataLane(value: number): CarrierLane {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, value, false);
  const raw = view.getBigUint64(0, false);
  const slot = Number.isInteger(value) && value >= 1 ? BigInt(value) : 1n;
  return {
    slot,
    bits: slot.toString(2).padStart(53, '0'),
    rawHex: raw.toString(16).padStart(16, '0'),
  };
}

export function carrierCoordinate(value: number): number {
  return (Number(carrierLane(value).slot) / Number(TWO_POW_53_MINUS_1)) * 2 - 1;
}

export function packedDisplayPos(n: GlomeNode): [number, number, number] {
  return [
    unpackMantissaCoord(n.x, 'x') * GLOME_SHELL,
    unpackMantissaCoord(n.y, 'y') * GLOME_SHELL,
    unpackMantissaCoord(n.z, 'z') * GLOME_SHELL,
  ];
}

export function carrierDisplayPos(n: GlomeNode): [number, number, number] {
  return [
    Math.max(-1, Math.min(1, n.x)) * GLOME_SHELL,
    Math.max(-1, Math.min(1, n.y)) * GLOME_SHELL,
    Math.max(-1, Math.min(1, n.z)) * GLOME_SHELL,
  ];
}

export function placementBallPos(n: GlomeNode, xmAngle = 0, zmAngle = 0): [number, number, number] {
  const x = Number.isFinite(n.x) ? Math.max(-1, Math.min(1, n.x)) : 0;
  const y = Number.isFinite(n.y) ? Math.max(-1, Math.min(1, n.y)) : 0;
  const z = Number.isFinite(n.z) ? Math.max(-1, Math.min(1, n.z)) : 0;
  const m = n.m != null && Number.isFinite(n.m) ? Math.max(-1, Math.min(1, n.m)) : 0;

  const cx = Math.cos(xmAngle);
  const sx = Math.sin(xmAngle);
  const xmX = x * cx - m * sx;
  const xmM = x * sx + m * cx;

  const cz = Math.cos(zmAngle);
  const sz = Math.sin(zmAngle);
  const zmZ = z * cz - xmM * sz;
  const zmM = z * sz + xmM * cz;

  const norm4 = Math.hypot(xmX, y, zmZ, zmM);
  if (norm4 <= Number.EPSILON) return [0, 0, 0];

  const radius4 = Number.isFinite(n.radius) && n.radius >= 0 ? Math.min(1, n.radius) : Math.min(1, norm4);
  const scale = (GLOME_SHELL * radius4) / norm4;
  return [xmX * scale, y * scale, zmZ * scale];
}

export function projectGlomeNode(
  n: GlomeNode,
  mode: GlomeProjection,
  xmAngle: number,
  zmAngle: number,
): [number, number, number] {
  if (mode === 'packed') return packedDisplayPos(n);
  if (mode === 'carrier') return carrierDisplayPos(n);
  return placementBallPos(n, xmAngle, zmAngle);
}

export function proofNodeToGlomeNode(node: StorageProofNode, selected: boolean, parentId?: string): GlomeNode {
  return {
    id: node.id_hex,
    label: node.label || node.id_hex,
    x: node.x,
    y: node.y,
    z: node.z,
    m: node.m,
    radius: node.radius,
    ordinal: node.ordinal,
    kind: selected ? 'primary' : node.tier === 0 ? 'constituent' : 'walk',
    tier: node.tier,
    parentId,
  };
}

export function packedVertexToCarrierNode(row: StorageProofPackedVertex): GlomeNode {
  return {
    id: `${row.child_id_hex}-carrier-${row.vertex}`,
    label: row.child_label || row.child_id_hex,
    x: carrierCoordinate(row.x),
    y: carrierCoordinate(row.y),
    z: carrierCoordinate(row.z),
    m: (Number(metadataLane(row.m).slot) / Number(TWO_POW_53_MINUS_1)) * 2 - 1,
    radius: 1,
    ordinal: row.logical_ordinal,
    runLength: row.run_length,
    kind: 'constituent',
  };
}

export function realizedVertexToGlomeNode(row: StorageProofRealizedVertex, parentId?: string): GlomeNode {
  return {
    id: `${row.child_id_hex}-realized-${row.ordinal}`,
    label: row.child_label || row.child_id_hex,
    x: row.x,
    y: row.y,
    z: row.z,
    m: row.m,
    radius: row.radius,
    ordinal: row.ordinal,
    parentId,
    kind: 'constituent',
  };
}

export function radicalInverseBase2(value: number): number {
  let n = Math.max(0, Math.floor(value));
  let fraction = 0.5;
  let out = 0;
  while (n > 0) {
    if (n % 2 === 1) out += fraction;
    n = Math.floor(n / 2);
    fraction *= 0.5;
  }
  return out;
}

export function superFibonacciPoint(rank: number, n: number, openMapping: boolean): [number, number, number, number] {
  const s = rank + 0.5;
  const t = openMapping ? radicalInverseBase2(rank) : s / n;
  const r = Math.sqrt(t);
  const cap = Math.sqrt(1 - t);
  const alpha = s * (TWO_PI / SUPER_FIB_PHI);
  const beta = s * (TWO_PI / SUPER_FIB_PSI);
  return [r * Math.sin(alpha), r * Math.cos(alpha), cap * Math.sin(beta), cap * Math.cos(beta)];
}

export function buildDistributionNodes(occupied: number, atomWindow: number, openMapping: boolean): GlomeNode[] {
  const sampleCount = Math.min(1400, Math.max(1, occupied));
  const step = occupied / sampleCount;
  const nodes: GlomeNode[] = [];
  let prev = -1;
  for (let i = 0; i < sampleCount; i++) {
    const rank = Math.min(occupied - 1, Math.floor((i + 0.5) * step));
    if (rank === prev) continue;
    prev = rank;
    const [x, y, z, m] = superFibonacciPoint(rank, atomWindow, openMapping);
    nodes.push({
      id: `${openMapping ? 'open' : 'legacy'}-${rank}`,
      label: `DUCET #${rank.toLocaleString()}`,
      x,
      y,
      z,
      m,
      radius: 1,
      kind: 'constituent',
    });
  }
  return nodes;
}

export function parseCodepointQuery(raw: string): number | null {
  const text = raw.trim();
  if (!text && raw.length > 0) {
    const only = Array.from(raw);
    return only.length === 1 ? (only[0]?.codePointAt(0) ?? null) : null;
  }
  if (!text) return null;
  const hex = /^(?:u\+|0x|\\u\{?)([0-9a-f]{1,6})\}?$/i.exec(text);
  const dec = /^#(\d{1,7})$/.exec(text);
  const chars = Array.from(text);
  const cp = hex?.[1]
    ? parseInt(hex[1], 16)
    : dec?.[1]
      ? parseInt(dec[1], 10)
      : chars.length === 1
        ? (chars[0]?.codePointAt(0) ?? -1)
        : -1;
  return Number.isInteger(cp) && cp >= 0 && cp <= 0x10ffff ? cp : null;
}

export function formatCodepoint(cp: number): string {
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}
