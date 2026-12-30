import { useState } from 'react';
import { Download, ImageOff, Maximize2, Minimize2 } from 'lucide-react';
import type { MediaInfo } from '@laplace/sdk';
import { Badge, Button, NumericSlider } from '@laplace/ui';
import styles from './MediaViewport.module.css';

export interface MediaViewportProps {
  entityId: string;
  label: string;
  media: MediaInfo;
  /** Resolved URL from LaplaceClient.mediaUrl(entityId, { frame }). */
  resolveUrl: (frame?: number) => string;
}

/**
 * Realized substrate media viewer (#2106, #1134).
 * Renders PNG images (lp-image-v2 8x8/64x64 patch Merkle DAG & legacy lp-image-v1),
 * WAV/Opus audio, video + frame scrubber, and Merkle tier provenance without raw BLOB storage.
 */
export function MediaViewport({ entityId, label, media, resolveUrl }: MediaViewportProps) {
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  const [actualSize, setActualSize] = useState(false);
  const src = resolveUrl(media.mediaKind === 'video' ? frame : undefined);
  const metaEntries = Object.entries(media.metadata ?? {});
  const codec = media.metadata?.codec ?? '';

  return (
    <div className={styles.viewport}>
      <div className={styles.stage}>
        {failed ? (
          <div className={styles.fallback} role="status">
            <ImageOff size={28} aria-hidden="true" />
            <p>
              Media realization returned no playable stream for <code>{entityId.slice(0, 12)}…</code>.
              Verify that the host exposes <code>/v1/explore/entities/:id/media</code>.
            </p>
          </div>
        ) : media.mediaKind === 'image' ? (
          <img
            className={actualSize ? styles.imageActual : styles.image}
            src={src}
            alt={label}
            onError={() => setFailed(true)}
          />
        ) : media.mediaKind === 'audio' ? (
          <audio className={styles.mediaEl} controls src={src} onError={() => setFailed(true)} />
        ) : media.mediaKind === 'video' ? (
          <img
            className={actualSize ? styles.imageActual : styles.image}
            src={src}
            alt={`${label} frame ${frame}`}
            onError={() => setFailed(true)}
          />
        ) : (
          <div className={styles.fallback}>No inline decoder for {media.mimeType}. Download realized bytes below.</div>
        )}
      </div>

      {media.mediaKind === 'video' && media.frameCount && media.frameCount > 1 && (
        <NumericSlider
          label="Frame scrubber"
          min={0}
          max={media.frameCount - 1}
          step={1}
          value={frame}
          onChange={(v) => {
            setFailed(false);
            setFrame(v);
          }}
        />
      )}

      {codec === 'lp-image-v2' && (
        <div className={styles.metaTags} aria-label="Merkle image tier hierarchy">
          <Badge tone="structural">T0 digits</Badge>
          <Badge tone="structural">T1 u8 (0–255)</Badge>
          <Badge tone="structural">T2 RGBA pixel</Badge>
          <Badge tone="accent">T3 8×8 patch</Badge>
          <Badge tone="accent">T4 64×64 region</Badge>
          <Badge tone="confirmed">O(patch) thumbnails</Badge>
        </div>
      )}

      <div className={styles.metaBar}>
        <div className={styles.metaTags}>
          <Badge tone="accent">{media.mimeType}</Badge>
          {media.width && media.height && (
            <Badge>
              {media.width} × {media.height}
            </Badge>
          )}
          {media.channels && <Badge>{media.channels} ch</Badge>}
          {media.sampleRate && <Badge>{media.sampleRate.toLocaleString()} Hz</Badge>}
          {metaEntries.map(([k, v]) => (
            <Badge key={k}>
              {k}: {v}
            </Badge>
          ))}
        </div>
        <div className={styles.metaTags}>
          {(media.mediaKind === 'image' || media.mediaKind === 'video') && (
            <Button
              variant="ghost"
              size="sm"
              icon={actualSize ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              onClick={() => setActualSize((v) => !v)}
            >
              {actualSize ? 'Fit stage' : '1:1 Pixels'}
            </Button>
          )}
          <a href={src} download={`${label || entityId.slice(0, 8)}`}>
            <Button variant="secondary" size="sm" icon={<Download size={14} />}>
              Download realized
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}
