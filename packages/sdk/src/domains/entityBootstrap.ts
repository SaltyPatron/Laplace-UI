import type { LaplaceClient, RequestOptions } from '../client.js';
import type { EntityId, EntitySheetBootstrap } from '../types.js';
import type { RawEntityDetail, RawEntityRecord, RawMediaMeta } from './entityTypes.js';

export interface FastBootstrapPayload {
  id_hex: string;
  label: string;
  tier?: number | null;
  type?: string | null;
  category?: string | null;
  exists: boolean;
  hilbert?: string | null;
  banks?: Record<string, string> | null;
  highways?: string[];
  media?: RawMediaMeta | null;
  standing?: RawEntityRecord | null;
  evidence_count?: number;
  statement?: RawEntityDetail['statement'];
  detected_modalities?: string[];
  elapsed_ms?: number;
}

export async function readFastBootstrap(
  client: LaplaceClient,
  idHex: EntityId,
  opts?: RequestOptions,
): Promise<EntitySheetBootstrap | null> {
  try {
    const b = await client.getJson<FastBootstrapPayload>(`/v1/entities/${idHex.toLowerCase()}`, opts);
    return {
      ref: { id: b.id_hex.toLowerCase(), label: b.label, tier: b.tier ?? 0, kind: b.category ?? b.type ?? undefined },
      exists: b.exists,
      coord: null,
      hilbert: b.hilbert ?? null,
      size: 0,
      banks: b.banks ?? {},
      highways: b.highways ?? [],
      media: b.media
        ? {
            mediaKind: b.media.media_kind,
            mimeType: b.media.mime_type,
            width: b.media.width || undefined,
            height: b.media.height || undefined,
            channels: b.media.channels || undefined,
            sampleRate: b.media.sample_rate || undefined,
            frameCount: b.media.frame_count || undefined,
            metadata: b.media.codec ? { codec: b.media.codec } : undefined,
          }
        : null,
      standing: b.standing
        ? {
            evidenceCount: b.evidence_count ?? b.standing.confirmed + b.standing.contested + b.standing.refuted + b.standing.thin,
            confirmed: b.standing.confirmed ?? 0,
            contested: b.standing.contested ?? 0,
            refuted: b.standing.refuted ?? 0,
            thin: b.standing.thin ?? 0,
            witnessCount: b.standing.witness_count ?? 0,
            rating: b.standing.rating ?? null,
            deviation: b.standing.deviation ?? null,
          }
        : null,
      statement: b.statement ?? null,
    };
  } catch {
    return null;
  }
}
