import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Button } from '@laplace/ui'
import { writerRequest } from '@writer-host'
import { historyAt } from './perspective'
import { GrammarSource } from './ClaimReview'
import { available } from './predications'
import { SignalProof } from './SignalPanel'
import { label, type Beat, type Cut, type Moment } from './story'
import { HandleLink } from './tools'
import { InspectorDirection } from './InspectorDirection'
import { InspectorResearch } from './InspectorResearch'

export type InspectorProps = {
  languages: string[]
  m: Moment
  cut: Cut
  all: Moment[]
  edit: (b: Partial<Beat>) => void
  insert: (b: Beat, fork?: string) => void
  findClaims: () => void
  world: () => void
  talk: (id: string) => void
}

export function Inspector(p: InspectorProps) {
  const [tab, set] = useState<'Direction' | 'Evidence' | 'Laplace'>('Direction')
  return (
    <div className="stack">
      <nav className="tabs">
        {(['Direction', 'Evidence', 'Laplace'] as const).map((t) => (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={tab === t ? 'primary' : 'ghost'}
            aria-pressed={tab === t}
            icon={t === 'Laplace' ? <Sparkles size={13} /> : undefined}
            onClick={() => set(t)}
          >
            {t}
          </Button>
        ))}
      </nav>
      <div className="insBody" key={p.m.beat.id + tab}>
        {tab === 'Direction' ? (
          <InspectorDirection {...p} />
        ) : tab === 'Evidence' ? (
          <InspectorEvidence {...p} />
        ) : (
          <InspectorResearch {...p} />
        )}
      </div>
    </div>
  )
}

type Proof = { subject: string; relation: string; target: string; claim: string; statement: string | null }

export function InspectorEvidence({ m, all, world, cut, findClaims }: InspectorProps) {
  const f = m.linked
  const b = m.beat
  const [proof, set] = useState<Proof>()
  const [error, fail] = useState('')
  const speaker = cut.cast.find((a) => a.id === b.actor)?.name ?? null
  const verb = b.mode

  useEffect(() => {
    if (!f) return
    const ac = new AbortController()
    set(undefined)
    fail('')
    writerRequest<Proof>('/proof', {
      method: 'POST',
      body: JSON.stringify({ subject: f.subject, predicate: f.predicate, target: f.target, speaker, verb }),
      signal: ac.signal,
    })
      .then(set)
      .catch((e) => {
        if (!ac.signal.aborted) fail(e.message)
      })
    return () => ac.abort()
  }, [f, speaker, verb])

  if (b.signal) return <SignalProof m={m} all={all} />
  const trail = historyAt(all, m).filter((x) => x.linked?.id === f?.id)

  return (
    <div className="stack">
      <small>Evidence trail</small>
      {b.grammar && <GrammarSource g={b.grammar} />}
      {available(b) && (
        <Button type="button" size="sm" variant="secondary" onClick={findClaims}>
          Analyze this beat
        </Button>
      )}
      {!f ? (
        <>
          <p>Link information under Direction to trace an account across this cut.</p>
          <Button type="button" size="sm" variant="secondary" onClick={world}>
            Open world book
          </Button>
        </>
      ) : (
        <>
          <div className="writerSubCard">
            <small>
              {f.category} ·{' '}
              {f.truth === 'Open' ? 'Unverified' : f.truth === 'True' ? 'Established' : 'Refuted'}
            </small>
            <h3>{label(f)}</h3>
            <p>{f.source}</p>
          </div>
          {trail.map((x) => (
            <div key={x.beat.id} className="writerSubCard">
              <small>{x.scene.title}</small>
              <strong>
                {x.publicName} · {x.beat.mode}
              </strong>
              <p>{x.beat.text}</p>
              {x.pending && <p className="warn">Held for review · {x.pending}</p>}
              {!x.pending && x.source && <p>Via {x.source.source} · same account</p>}
              <p className="yes">
                {x.pending ? 'Understood by ' : 'Received by '}
                {Array.from(x.views.values())
                  .filter((v) => v.understands)
                  .map((v) => v.listener)
                  .join(', ') || 'nobody'}
              </p>
            </div>
          ))}
          <div className="rule" />
          <small>Laplace · composed on request</small>
          {error ? (
            <p className="warn">{error}</p>
          ) : !proof ? (
            <p>Resolving handles…</p>
          ) : (
            <div className="stack">
              {Object.entries(proof)
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className="wrap">
                    <small>{k}</small>
                    <HandleLink id={v as string} />
                  </div>
                ))}
              <p>
                {speaker && speaker !== m.publicName ? speaker + ' appeared as ' + m.publicName + '. ' : ''}
                The statement wraps the performer, verb and claim. IDs establish content identity. Use Story
                timelines to record a contextual account.
              </p>
            </div>
          )}
        </>
      )}
      {b.inspiration && (
        <div className="writerSubCard">
          <small>Draft inspiration</small>
          <p>
            {b.inspiration.subject} · {b.inspiration.relation} · {b.inspiration.value}
          </p>
          <p>{b.inspiration.sources}</p>
          <HandleLink id={b.inspiration.claim} />
        </div>
      )}
    </div>
  )
}
