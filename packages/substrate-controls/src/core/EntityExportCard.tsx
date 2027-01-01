import { useState } from 'react';
import { Download } from 'lucide-react';
import { defaultClient, type GraphEdgeFamily, type RawEntityDetail } from '@laplace/sdk';
import { Badge, Button, Input, NumericSlider, Switch } from '@laplace/ui';

interface ExportEnvelope {
  export?: {
    witness_rows?: number;
    consensus_rows?: number;
    scan?: RawEntityDetail['scan'];
  };
  scan?: RawEntityDetail['scan'];
}

export function EntityExportCard({ entityId, label }: { entityId: string; label: string }) {
  const [full, setFull] = useState(true);
  const [hops, setHops] = useState(0);
  const [fanout, setFanout] = useState(24);
  const [maxNodes, setMaxNodes] = useState('256');
  const [families, setFamilies] = useState<GraphEdgeFamily[]>(['consensus', 'attestation', 'path']);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [receiptScan, setReceiptScan] = useState<{
    witnessRows?: number;
    consensusRows?: number;
    scan?: RawEntityDetail['scan'];
  } | null>(null);

  function toggleFamily(fam: GraphEdgeFamily) {
    setFamilies((prev) => {
      const has = prev.includes(fam);
      if (has && prev.length === 1) return prev;
      return has ? prev.filter((f) => f !== fam) : [...prev, fam];
    });
  }

  async function downloadBundle() {
    setBusy(true);
    setMsg(null);
    setReceiptScan(null);
    try {
      const body = {
        full,
        consensus_limit: full ? -1 : 120,
        evidence_limit: full ? -1 : 80,
        members_limit: full ? -1 : 100,
        peers_limit: full ? -1 : 48,
        include_members: true,
        include_peers: true,
        include_graph: hops > 0,
        hops,
        fanout,
        max_nodes: hops > 0 ? Number(maxNodes) || 256 : undefined,
        families: hops > 0 && families.length < 3 ? families : undefined,
      };
      const res = await defaultClient.postJson<ExportEnvelope & Record<string, unknown>>(
        `/v1/explore/entities/${entityId.toLowerCase()}/export`,
        body,
        { timeoutMs: 60_000 },
      );
      const payload = res.export;
      setReceiptScan({
        witnessRows: payload?.witness_rows,
        consensusRows: payload?.consensus_rows,
        scan: payload?.scan ?? res.scan,
      });
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `laplace-${(label || entityId).replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32)}-${entityId.slice(0, 8)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg('Export bundle downloaded.');
      setConfirmed(false);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const scan = receiptScan?.scan;
  const anyTruncated = Boolean(
    scan?.consensus_out_truncated ||
      scan?.consensus_in_truncated ||
      scan?.evidence_truncated ||
      scan?.members_truncated ||
      scan?.peers_truncated ||
      scan?.graph_truncated,
  );

  return (
    <div>
      <Switch checked={full} onChange={setFull} label="Full scan (all claims, testimony & members; peers ranked within server candidate budget)" />
      <NumericSlider label="Tree walk hops" min={0} max={4} step={1} value={hops} onChange={setHops} />
      {hops > 0 && (
        <div>
          <NumericSlider label="Fanout per node" min={4} max={64} step={4} value={fanout} onChange={setFanout} />
          <Input aria-label="Max tree nodes" value={maxNodes} onChange={(e) => setMaxNodes(e.target.value)} placeholder="Max tree nodes (256)" />
          <div>
            {(['consensus', 'attestation', 'path'] as const).map((fam) => (
              <Button key={fam} size="sm" variant={families.includes(fam) ? 'secondary' : 'ghost'} onClick={() => toggleFamily(fam)}>
                {fam}
              </Button>
            ))}
          </div>
        </div>
      )}
      {!confirmed ? (
        <Button size="sm" variant="secondary" icon={<Download size={13} />} onClick={() => setConfirmed(true)}>
          Review Export Scope
        </Button>
      ) : (
        <div>
          <Badge tone="accent">
            {full ? 'Full scan (server-bounded peer ranking)' : 'Bounded scan'} · {hops > 0 ? `${hops}-hop tree (fanout ${fanout})` : 'No tree walk'}
          </Badge>{' '}
          <Button size="sm" variant="primary" icon={<Download size={13} />} disabled={busy} onClick={() => void downloadBundle()}>
            {busy ? 'Exporting…' : 'Confirm JSON Download'}
          </Button>{' '}
          <Button size="sm" variant="ghost" onClick={() => setConfirmed(false)}>
            Cancel
          </Button>
        </div>
      )}
      {msg && <Badge tone={anyTruncated ? 'contested' : 'confirmed'}>{msg}</Badge>}
      {scan && (
        <div>
          <Badge tone={anyTruncated ? 'contested' : 'confirmed'}>
            {anyTruncated ? 'Partial export · see limits' : 'Complete within declared peer scope'}
          </Badge>{' '}
          {receiptScan?.consensusRows != null && <Badge>{receiptScan.consensusRows.toLocaleString()} consensus rows</Badge>}{' '}
          {scan.members_loaded != null && (
            <Badge tone={scan.members_truncated ? 'contested' : 'neutral'}>
              {scan.members_loaded.toLocaleString()}{scan.members_truncated ? '+' : ''} members
            </Badge>
          )}{' '}
          {scan.peers_loaded != null && (
            <Badge tone={scan.peers_truncated || scan.peer_scope ? 'contested' : 'neutral'}>
              {scan.peers_loaded.toLocaleString()}{scan.peers_truncated ? '+' : ''} peers{scan.peer_scope ? ` (${scan.peer_scope})` : ''}
            </Badge>
          )}
        </div>
      )}
    </div>
  );
}
