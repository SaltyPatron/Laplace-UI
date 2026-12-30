import { useState } from 'react';
import { Download, ImageOff } from 'lucide-react';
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
 * Renders PNG images (e.g., Laplace's ingested logos via lp_image_realize_png_reader),
 * WAV/Opus audio, video + frame scrubber, and metadata claims without raw BLOB storage.
 */
export function MediaViewport({ entityId, label, media, resolveUrl }: MediaViewportProps) {
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  const src = resolveUrl(media.mediaKind === 'video' ? frame : undefined);
  const metaEntries = Object.entries(media.metadata ?? {});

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
          <img className={styles.image} src={src} alt={label} onError={() => setFailed(true)} />
        ) : media.mediaKind === 'audio' ? (
          <audio className={styles.mediaEl} controls src={src} onError={() => setFailed(true)} />
        ) : media.mediaKind === 'video' ? (
          <img className={styles.image} src={src} alt={`${label} frame ${frame}`} onError={() => setFailed(true)} />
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
        <a href={src} download={`${label || entityId.slice(0, 8)}`}>
          <Button variant="secondary" size="sm" icon={<Download size={14} />}>
            Download realized
          </Button>
        </a>
      </div>
    </div>
  );
}
