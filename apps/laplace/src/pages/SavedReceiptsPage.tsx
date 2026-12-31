import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { readSavedReceipts, type SavedReceipts } from '@laplace/sdk';
import { BentoCell, BentoGrid, SheetCard, StateFrame } from '@laplace/ui';
import { ForwardPassProofCard } from './ForwardPassProofCard.js';

export function SavedReceiptsPage({ search }: { search: string }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<SavedReceipts>();
  const [error, setError] = useState<Error>();
  useEffect(() => {
    // The identity endpoints return private, no-store data. Keep it local to this view.
    const controller = new AbortController();
    setError(undefined);
    setResult(undefined);
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      void readSavedReceipts(new URLSearchParams(search), { signal: controller.signal }).then(
        (r) => { if (!controller.signal.aborted) setResult(r); },
        (e) => { if (!controller.signal.aborted) setError(e instanceof Error ? e : new Error(String(e))); },
      );
    });
    return () => controller.abort();
  }, [attempt, search]);

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard title="Saved conversation receipts" subtitle="These records come from witnessed turns. Opening one runs no new trace.">
          <Link to="/chat">Back to chat</Link>
          <StateFrame status={error ? 'error' : result ? 'ready' : 'loading'} error={error} onRetry={() => setAttempt(attempt + 1)}>
            {result && 'items' in result && (
              result.items.length === 0 ? <p>No saved receipts were returned for this session.</p> :
              <ol>{result.items.map((item) => (
                <li key={item.turnId}>
                  <Link to={'/explore/walk?' + new URLSearchParams({
                    session: result.session, turn_id: item.turnId, response_id: item.responseId,
                  })}>{new Date(item.recordedAt).toLocaleString()} · {item.turnId}</Link>
                </li>
              ))}</ol>
            )}
            {result && 'original' in result && (
              <>
                <Link to={'/explore/walk?' + new URLSearchParams({ session: result.session })}>Recent session receipts</Link>
                <pre>{result.original.response}</pre>
              </>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
      {result && 'original' in result && (
        <BentoCell span={12}><ForwardPassProofCard proof={result.original.proof} /></BentoCell>
      )}
    </BentoGrid>
  );
}
