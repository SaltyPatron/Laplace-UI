import { Badge } from '@laplace/ui';

export interface EvalChartPly {
  ply: number;
  material: number;
  salience_bits: number;
  blunder?: boolean;
  sacrifice?: boolean;
}

export function ChessGameEvalChart({
  plies,
  activePly,
  onSelectPly,
}: {
  plies: EvalChartPly[];
  activePly: number;
  onSelectPly: (plyIdx: number) => void;
}) {
  if (plies.length < 2) return null;
  const w = 640;
  const h = 128;
  const padX = 12;
  const padY = 14;
  const maxMat = Math.max(4, ...plies.map((p) => Math.abs(p.material)));
  const maxSal = Math.max(1, ...plies.map((p) => p.salience_bits));
  const xAt = (i: number) => padX + (i / Math.max(1, plies.length - 1)) * (w - padX * 2);
  const yMat = (m: number) => h / 2 - (Math.max(-maxMat, Math.min(maxMat, m)) / maxMat) * (h / 2 - padY);
  const ySal = (s: number) => h - padY - (s / maxSal) * (h - padY * 2);

  const matPath = plies.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yMat(p.material).toFixed(1)}`).join(' ');
  const salPath = plies.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${ySal(p.salience_bits).toFixed(1)}`).join(' ');
  const activeX = xAt(Math.min(plies.length - 1, Math.max(0, activePly)));

  return (
    <div>
      <div>
        <Badge tone="accent">Material Balance Curve</Badge>{' '}
        <Badge tone="structural">GIN Salience (bits)</Badge>{' '}
        <Badge tone="refuted">Blunder Markers</Badge>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        role="img"
        aria-label="Material balance and salience curve across plies"
      >
        <line x1={padX} y1={h / 2} x2={w - padX} y2={h / 2} stroke="currentColor" strokeOpacity="0.2" strokeDasharray="3 3" />
        <path d={salPath} fill="none" stroke="var(--lp-status-structural)" strokeWidth="1.25" strokeOpacity="0.65" />
        <path d={matPath} fill="none" stroke="var(--lp-accent)" strokeWidth="2" />
        <line x1={activeX} y1={padY} x2={activeX} y2={h - padY} stroke="var(--lp-status-contested)" strokeWidth="1.5" />
        {plies.map((p, i) => {
          const cx = xAt(i);
          const cy = yMat(p.material);
          if (!p.blunder && !p.sacrifice && i !== activePly) return null;
          return (
            <circle
              key={p.ply}
              cx={cx}
              cy={cy}
              r={i === activePly ? 5 : 3.5}
              fill={p.blunder ? 'var(--lp-status-refuted)' : p.sacrifice ? 'var(--lp-status-confirmed)' : 'var(--lp-status-contested)'}
              onClick={() => onSelectPly(i)}
            />
          );
        })}
        {plies.map((p, i) => (
          <rect
            key={`hit-${p.ply}`}
            x={xAt(i) - (w - padX * 2) / (plies.length * 2)}
            y={0}
            width={(w - padX * 2) / plies.length}
            height={h}
            fill="transparent"
            onClick={() => onSelectPly(i)}
          />
        ))}
      </svg>
    </div>
  );
}
