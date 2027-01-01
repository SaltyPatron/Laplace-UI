import { useState, type CSSProperties } from 'react'
import { Button, Input, Select } from '@laplace/ui'
import type { Cut } from './story'
import { ledger } from './ledger'
import { production } from './production'

export function Tracks({
  cut,
  go,
}: {
  cut: Cut
  go: (id: string, t: 'Audio' | 'Direction' | 'Changes') => void
}) {
  const p = cut.production ?? production()
  const entities = [...cut.cast, ...p.entities]
  const [filter, pick] = useState('')
  const [tick, set] = useState(0)
  const name = (id?: string | null) => entities.find((e) => e.id === id)?.name ?? ''
  const tracks = [
    ...cut.scenes.map((sc, i) => ({
      start: sc.session?.startTick ?? i,
      end: sc.session?.endTick ?? i + 1,
      title: sc.title,
      id: sc.id,
      active:
        !filter ||
        sc.cast.includes(filter) ||
        sc.session?.participants.some((x) => x.storyEntityId === filter),
      open: () => go(sc.beats[0].id, 'Direction'),
      kind: 'Scene',
    })),
    ...p.audioCues.map((x) => ({
      start: x.startTick,
      end: x.endTick,
      title: x.title,
      id: x.id,
      active: !filter || x.linkedEntityId === filter,
      open: () => go(x.id, 'Audio'),
      kind: x.kind,
    })),
  ].sort((a, b) => a.start - b.start)
  const min = Math.min(0, ...tracks.map((t) => t.start))
  const max = Math.max(1, ...tracks.map((t) => t.end))
  const range = (from?: number | null, to?: number | null) =>
    (from == null || from <= tick) && (to == null || tick <= to)
  const state = ledger(cut, tick)
  const current = entities
    .filter((x) => !filter || x.id === filter)
    .flatMap((x) => {
      const items = Array.from(state.owner)
        .filter(([, owner]) => owner === x.id)
        .map(([id]) => name(id))
      const facts = Array.from(state.facts.get(x.id) ?? []).map(name)
      const pieces = [
        name(state.location.get(x.id)),
        state.status.get(x.id),
        items.length ? 'Holds ' + items.join(', ') : '',
        facts.length ? 'Knows ' + facts.join(', ') : '',
        state.planted.has(x.id) ? (state.paid.has(x.id) ? 'Resolved' : 'Planted') : '',
      ].filter(Boolean)
      return pieces.length
        ? [
            <p key={x.id}>
              <strong>{x.name}</strong> · {pieces.join(' · ')}
            </p>,
          ]
        : []
    })
  return (
    <div className="grid2">
      <div className="stack">
        <label className="writerField">
          <span>Follow</span>
          <Select value={filter} onChange={(e) => pick(e.target.value)}>
            <option value="">All tracks</option>
            {entities.map((e) => (
              <option value={e.id} key={e.id}>
                {e.name}
              </option>
            ))}
          </Select>
        </label>
        {tracks
          .filter((t) => t.active)
          .map((t) => {
            const leftPct = ((100 * (t.start - min)) / (max - min)).toFixed(2) + '%'
            const widthPct = Math.max(2, (100 * Math.max(0, t.end - t.start)) / (max - min)).toFixed(2) + '%'
            return (
              <div key={t.id} className="writerSubCard">
                <div className="row between">
                  <Button
                    type="button"
                    size="sm"
                    variant={range(t.start, t.end) ? 'primary' : 'secondary'}
                    aria-pressed={range(t.start, t.end)}
                    onClick={t.open}
                  >
                    {t.title}
                  </Button>
                  <small>
                    {t.kind} · {t.start} – {t.end}
                  </small>
                </div>
                <div className="writerBarTrack">
                  <div
                    className="writerBarFill"
                    style={{ '--lp-bar-left': leftPct, '--lp-bar-width': widthPct } as CSSProperties}
                  />
                </div>
              </div>
            )
          })}
      </div>
      <div className="stack">
        <label className="writerField">
          <span>Timeline tick</span>
          <Input type="number" step="any" value={tick} onChange={(e) => set(Number(e.target.value))} />
        </label>
        {current.length > 0 && (
          <div className="writerSubCard">
            <small>State at this tick</small>
            {current}
          </div>
        )}
        {state.issues.map((msg, i) => (
          <p key={i} className="warn">
            {msg}
          </p>
        ))}
        <div className="writerSubCard">
          <small>Properties in effect</small>
          {p.properties
            .filter(
              (x) => (!filter || x.ownerId === filter) && range(x.effectiveFromTick, x.effectiveUntilTick),
            )
            .map((x) => (
              <p key={x.id}>
                {name(x.ownerId) ||
                  cut.scenes.find((y) => y.id === x.ownerId)?.title ||
                  p.sections.find((y) => y.id === x.ownerId)?.title ||
                  p.audioCues.find((y) => y.id === x.ownerId)?.title ||
                  x.ownerName}{' '}
                · {x.key} — {x.value}
              </p>
            ))}
        </div>
        <div className="writerSubCard">
          <small>Relationships in the current scenes</small>
          {p.relations
            .filter(
              (x) =>
                (!filter || x.fromEntityId === filter || x.toEntityId === filter) &&
                state.order != null &&
                x.effectiveFromOrder <= state.order &&
                (x.effectiveUntilOrder == null || state.order <= x.effectiveUntilOrder),
            )
            .map((x) => (
              <p key={x.id}>
                {name(x.fromEntityId)} {x.relationType} {name(x.toEntityId)} {x.isSecret ? '· Secret' : ''}
              </p>
            ))}
        </div>
        <div className="writerSubCard">
          <small>Changes through this tick · active takes</small>
          {state.events
            .filter(({ d }) => !filter || d.subjectEntityId === filter || d.targetEntityId === filter)
            .map(({ d, sc }) => (
              <Button
                key={d.id}
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => go(d.sessionTurnId || sc.beats[0].id, 'Changes')}
              >
                {name(d.subjectEntityId)} · {d.deltaKind} {name(d.targetEntityId)} ({sc.title})
              </Button>
            ))}
        </div>
      </div>
    </div>
  )
}
