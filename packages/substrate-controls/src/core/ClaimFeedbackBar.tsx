import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { searchApi } from '@laplace/sdk';
import { Badge, Button } from '@laplace/ui';

export interface ClaimFeedbackBarProps {
  claimId: string;
  parts: { id: string; label: string; role?: string; run?: number }[];
}

export function ClaimFeedbackBar({ claimId, parts }: ClaimFeedbackBarProps) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    object: string;
    verdict: 'confirm' | 'refute';
    claim_id: string;
    witness_id?: string;
    standing_before?: { rating: number; deviation: number; matches: number; confidence: number } | null;
    standing_after?: { rating: number; deviation: number; matches: number; confidence: number } | null;
  } | null>(null);

  if (parts.length !== 3) return null;
  const [subj, rel, obj] = parts;
  if (!subj?.label || !rel?.label || !obj?.label) return null;

  async function run(verdict: 'confirm' | 'refute', isPreview: boolean) {
    setBusy(true);
    setErr(null);
    try {
      const res = await searchApi.submitFeedback({
        subject: subj!.label,
        relation: rel!.label,
        object: obj!.label,
        verdict,
        preview: isPreview,
        expected_claim_id: claimId,
      });
      setPreview({
        object: res.object,
        verdict,
        claim_id: res.claim_id,
        witness_id: res.witness_id,
        standing_before: res.standing_before,
        standing_after: res.standing_after,
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {!preview && (
        <div>
          <Button size="sm" variant="secondary" icon={<CheckCircle2 size={13} />} disabled={busy} onClick={() => void run('confirm', true)}>
            Review Confirmation
          </Button>{' '}
          <Button size="sm" variant="ghost" icon={<XCircle size={13} />} disabled={busy} onClick={() => void run('refute', true)}>
            Review Dispute
          </Button>
        </div>
      )}
      {err && <Badge tone="refuted">{err}</Badge>}
      {preview && (
        <div>
          <Badge tone={preview.verdict === 'confirm' ? 'confirmed' : 'refuted'}>
            {preview.object === 'laplace.feedback.preview' ? `Preview ${preview.verdict}` : `Recorded ${preview.verdict}`}
          </Badge>{' '}
          {preview.standing_before && (
            <Badge>
              Before: {preview.standing_before.rating} ± {preview.standing_before.deviation} ({preview.standing_before.matches}g)
            </Badge>
          )}{' '}
          {preview.standing_after && (
            <Badge tone="accent">
              After: {preview.standing_after.rating} ± {preview.standing_after.deviation} ({preview.standing_after.matches}g)
            </Badge>
          )}{' '}
          {preview.object === 'laplace.feedback.preview' ? (
            <>
              <Button size="sm" variant="primary" disabled={busy} onClick={() => void run(preview.verdict, false)}>
                Submit {preview.verdict === 'confirm' ? 'Confirmation' : 'Dispute'}
              </Button>{' '}
              <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>
                Cancel
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setPreview(null)}>
              Done
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
