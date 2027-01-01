import { useState } from 'react'
import { Badge, Button, Select } from '@laplace/ui'
import { label, type Cut, type Moment } from './story'

export function AccountTrail({ cut, rows, jump }: { cut: Cut; rows: Moment[]; jump: (m: Moment) => void }) {
  const [focus, set] = useState('')
  const [person, follow] = useState('')
  const used = new Set(rows.map((m) => m.beat.fact))
  const facts = cut.facts.filter((f) => used.has(f.id))
  const f = facts.find((x) => x.id === focus) ?? facts[0]
  if (!f) return null
  const occurrences = rows.filter((m) => m.beat.fact === f.id).sort((a, b) => a.order - b.order)
  const sources = occurrences.filter((m) => !m.pending && m.beat.mode !== 'Retells')
  const relays = occurrences.filter((m) => !m.pending && m.beat.mode === 'Retells')
  const held = occurrences.filter((m) => m.pending)
  const conflict =
    sources.some((m) => m.beat.mode === 'Denies') && sources.some((m) => m.beat.mode !== 'Denies')
  const position = (m: Moment) => m.scene.title + ' · Beat ' + (m.scene.beats.indexOf(m.beat) + 1)
  const who = cut.cast.find((x) => x.id === person)
  const learned = who
    ? occurrences.find((m) =>
        m.memory.get(who.id)?.some((x) => x.fact.id === f.id && x.via.at(-1) === m.beat.id),
      )
    : undefined
  return (
    <section className="writerCard">
      <h3>Who knew when?</h3>
      <div className="grid2">
        <label className="writerField">
          <span>Trace a fact</span>
          <Select value={f.id} onChange={(e) => set(e.target.value)}>
            {facts.map((x) => (
              <option key={x.id} value={x.id}>
                {label(x)}
              </option>
            ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Follow a performer</span>
          <Select value={person} onChange={(e) => follow(e.target.value)}>
            <option value="">Whole cast</option>
            {cut.cast.map((x) => (
              <option value={x.id} key={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <div className="wrap">
        <Badge tone="accent">
          {sources.length} original {sources.length === 1 ? 'account' : 'accounts'}
        </Badge>
        <Badge>
          {relays.length} {relays.length === 1 ? 'retelling' : 'retellings'}
        </Badge>
        {held.length > 0 && <Badge tone="contested">{held.length} held for review</Badge>}
      </div>
      {conflict && (
        <p className="warn">
          Conflicting accounts ·{' '}
          {f.truth === 'Open' ? 'Left open by author.' : 'Author ruling · ' + f.truth}
        </p>
      )}
      {who && (
        <p>
          {f.known.includes(who.id) && f.truth !== 'Open'
            ? who.name +
              (f.since === undefined
                ? ' starts with this information in their backstory.'
                : ' has this background from year ' + f.since + '.')
            : learned
              ? who.name + ' first receives an account at ' + position(learned) + '.'
              : who.name + ' has no supported account in this cut.'}
        </p>
      )}
      <div className="stack">
        {occurrences.map((m) => {
          const view = who && m.views.get(who.id)
          const via = m.source && rows.find((x) => x.beat.id === m.source!.root)
          const state = !view
            ? ''
            : !view.perceived || !view.understands
              ? view.status
              : m.pending
                ? 'Understands the line'
                : m.beat.mode === 'Denies' || m.source?.denied
                  ? 'Receives a denial'
                  : 'Receives the account'
          return (
            <div key={m.beat.id} className="writerSubCard">
              <div className="row between">
                <strong>
                  {position(m)} · {m.publicName} · {m.beat.mode}
                </strong>
                <Button size="sm" variant="ghost" onClick={() => jump(m)}>
                  Open beat
                </Button>
              </div>
              <p>{m.beat.text}</p>
              {state && <small>{state}</small>}
              {m.pending ? (
                <p className="warn">{m.pending}</p>
              ) : (
                via && (
                  <small>
                    Original account · {via.publicName} · {position(via)}
                  </small>
                )
              )}
            </div>
          )
        })}
      </div>
      <p>Director view. Counts follow cited lines in this cut; repeating a claim does not corroborate it.</p>
    </section>
  )
}
