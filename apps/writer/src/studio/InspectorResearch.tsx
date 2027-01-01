import { useEffect, useState } from 'react'
import { GitBranch, Globe2, ScanLine, Undo2 } from 'lucide-react'
import { Button, Input, Select } from '@laplace/ui'
import { writerRequest } from '@writer-host'
import { beat, type Match } from './story'
import { HandleLink } from './tools'
import type { InspectorProps } from './Inspector'

const relations: Record<string, string> = {
  xIntent: 'Motive',
  xReact: 'Reaction',
  oReact: 'Other reaction',
  xEffect: 'Consequence',
  oEffect: 'Effect on others',
  xNeed: 'Prerequisite',
  xWant: 'Next desire',
  oWant: 'Other desire',
  HinderedBy: 'Obstacle',
  isBefore: 'Follows',
  isAfter: 'Precedes',
  xAttr: 'Trait',
  Causes: 'Consequence',
}

type Result = {
  matches: Match[]
  translations: { text: string; language: string; witnesses: number }[]
  suggestions: string[]
}

export function InspectorResearch({ m, edit, insert, cut }: InspectorProps) {
  const [mode, choose] = useState<'event' | 'word'>('event')
  const [term, type] = useState(m.beat.cue)
  const [sent, send] = useState(m.beat.cue)
  const [result, set] = useState<Result>()
  const [error, fail] = useState('')
  const [filter, filterBy] = useState('')
  const [other, bind] = useState(
    cut.cast.find((a) => a.id !== m.beat.actor && m.scene.cast.includes(a.id))?.id ?? '',
  )
  const [retry, reload] = useState(0)

  useEffect(() => {
    set(undefined)
    fail('')
    filterBy('')
    if (!sent) return
    const ac = new AbortController()
    writerRequest<Result>('/research', {
      method: 'POST',
      body: JSON.stringify({ term: sent, mode }),
      signal: ac.signal,
    })
      .then(set)
      .catch((e) => {
        if (!ac.signal.aborted) fail(e.message)
      })
    return () => ac.abort()
  }, [sent, mode, retry])

  const search = (v: string) => {
    type(v)
    send(v.trim())
    reload((x) => x + 1)
  }

  const actor = cut.cast.find((a) => a.id === m.beat.actor)
  const y = cut.cast.find((a) => a.id === other)
  const available = Array.from(new Set(result?.matches.map((v) => v.relation)))

  return (
    <div className="stack">
      <div className="wrap">
        {(['event', 'word'] as const).map((k) => (
          <Button
            key={k}
            type="button"
            size="sm"
            variant={mode === k ? 'primary' : 'secondary'}
            aria-pressed={mode === k}
            icon={k === 'event' ? <GitBranch size={13} /> : <Globe2 size={13} />}
            onClick={() => {
              choose(k)
              search(k === 'event' ? m.beat.cue : '')
            }}
          >
            {k === 'event' ? 'Consequences' : 'Words'}
          </Button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          search(term)
        }}
        className="stack"
      >
        <label className="writerField">
          <span>{mode === 'event' ? 'Event to explore' : 'Word or phrase'}</span>
          <Input
            required
            maxLength={512}
            value={term}
            onChange={(e) => type(e.target.value)}
            placeholder={mode === 'event' ? 'PersonX tells a lie' : 'dog'}
          />
        </label>
        <Button type="submit" variant="primary" size="sm" icon={<ScanLine size={14} />}>
          Query Laplace
        </Button>
      </form>
      {mode === 'event' && (
        <>
          <div className="wrap">
            {['PersonX tells a lie', 'PersonX asks a question', 'PersonX makes an excuse'].map((v) => (
              <Button key={v} type="button" size="sm" variant="ghost" onClick={() => search(v)}>
                {v}
              </Button>
            ))}
          </div>
          <p>Choose what the action means. Explore possible motives and outcomes from the indexed sources.</p>
          {result && result.matches.length > 0 && (
            <>
              <label className="writerField">
                <span>PersonX · {actor?.name ?? 'No performer'}</span>
                <Select value={other} onChange={(e) => bind(e.target.value)}>
                  <option value="">PersonY · Unbound</option>
                  {cut.cast.map((a) => (
                    <option key={a.id} value={a.id}>
                      PersonY · {a.name}
                    </option>
                  ))}
                </Select>
              </label>
              {sent !== m.beat.cue && (
                <Button type="button" size="sm" variant="secondary" onClick={() => edit({ cue: sent })}>
                  Link event to this beat
                </Button>
              )}
            </>
          )}
        </>
      )}
      {error ? (
        <p role="alert" className="warn">
          {error}
        </p>
      ) : sent && !result ? (
        <p>Following claims…</p>
      ) : (
        result && (
          <div className="stack">
            {available.length > 0 && (
              <label className="writerField">
                <span>{result.matches.length} linked claims</span>
                <Select value={filter} onChange={(e) => filterBy(e.target.value)}>
                  <option value="">All relations</option>
                  {available.map((k) => (
                    <option value={k} key={k}>
                      {relations[k] ?? k}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            {!!result.translations.length && (
              <details className="writerSubCard">
                <summary>Translations · {result.translations.length}</summary>
                <p>Across senses, grouped by language code.</p>
                {result.translations.map((t, i) => (
                  <p key={i}>
                    {t.language} · {t.text} · {t.witnesses} source{t.witnesses === 1 ? '' : 's'}
                  </p>
                ))}
              </details>
            )}
            {!result.matches.length && !result.translations.length && (
              <p>
                No supported result for “{sent}”. {result.suggestions.length ? 'Try an indexed event.' : ''}
              </p>
            )}
            <div className="wrap">
              {result.suggestions.map((v) => (
                <Button key={v} type="button" size="sm" variant="ghost" onClick={() => search(v)}>
                  {v}
                </Button>
              ))}
            </div>
            {result.matches
              .filter((r) => !filter || r.relation === filter)
              .map((r) => {
                const text = r.value
                  .replaceAll('PersonX', () => (m.beat.actor ? m.publicName : 'PersonX'))
                  .replaceAll('PersonY', () => y?.name ?? 'PersonY')
                const title = relations[r.relation] ?? r.relation
                const draft = beat(title + ' · ' + text, { kind: 'Note', inspiration: r })
                return (
                  <div key={r.claim} className="writerSubCard">
                    <small>
                      {title} · {r.subject}
                    </small>
                    <h3>{text}</h3>
                    <details>
                      <summary>
                        {r.witnesses} source{r.witnesses === 1 ? '' : 's'} · {r.relation}
                      </summary>
                      <p>{r.sources}</p>
                      <div className="wrap">
                        {r.via && <HandleLink id={r.via} />}
                        <HandleLink id={r.claim} />
                      </div>
                    </details>
                    <div className="wrap">
                      <Button type="button" size="sm" variant="ghost" icon={<Undo2 size={13} />} onClick={() => insert(draft)}>
                        Add note
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        icon={<GitBranch size={13} />}
                        onClick={() => insert(draft, title + ' · ' + text.slice(0, 28))}
                      >
                        Fork cut
                      </Button>
                    </div>
                  </div>
                )
              })}
          </div>
        )
      )}
    </div>
  )
}
