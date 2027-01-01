import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button, Input, Select, TextArea } from '@laplace/ui'
import {
  categories,
  sourceKinds,
  sourceUrl,
  type Citation,
  fact,
  label,
  type Cut,
  type Fact,
  type Moment,
} from './story'
import { People } from './tools'

export function World({
  cut,
  rows,
  commit,
  jump,
}: {
  cut: Cut
  rows: Moment[]
  commit: (facts: Fact[]) => void
  jump: (m: Moment) => void
}) {
  const [f, set] = useState(cut.facts[0] ?? fact())
  const cite = (citation: Citation) =>
    set(
      citation.kind === 'Question'
        ? { ...f, citation, truth: 'Open', known: [], answer: '' }
        : { ...f, citation },
    )
  const linked = rows.filter((x) => x.beat.fact === f.id || x.beat.requires === f.id)
  const roots = new Set(
    linked
      .filter((x) => x.beat.fact === f.id && x.beat.kind === 'Dialogue' && x.beat.mode !== 'Retells')
      .map((x) => x.beat.actor),
  )
  const [q, find] = useState('')

  return (
    <div className="grid2">
      <section className="stack">
        <Input placeholder="Search world book" value={q} onChange={(e) => find(e.target.value)} />
        <div>
          <Button type="button" size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => set(fact())}>
            New entry
          </Button>
        </div>
        {cut.facts
          .filter((x) => (label(x) + ' ' + x.category).toLocaleLowerCase().includes(q.toLocaleLowerCase()))
          .map((x) => (
            <Button
              type="button"
              size="sm"
              variant={x.id === f.id ? 'primary' : 'secondary'}
              className="writerSceneBtn"
              key={x.id}
              aria-pressed={x.id === f.id}
              onClick={() => set(x)}
            >
              {x.category} · {x.truth === 'Open' ? 'Unverified' : x.truth} — {label(x)}
            </Button>
          ))}
      </section>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          commit(
            cut.facts.some((x) => x.id === f.id)
              ? cut.facts.map((x) => (x.id === f.id ? f : x))
              : [...cut.facts, f],
          )
        }}
      >
        <div className="grid2">
          <label className="writerField">
            <span>Category</span>
            <Select value={f.category} onChange={(e) => set({ ...f, category: e.target.value })}>
              {categories.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </Select>
          </label>
          <label className="writerField">
            <span>World status</span>
            <Select
              disabled={f.citation?.kind === 'Question'}
              value={f.truth}
              onChange={(e) =>
                set({
                  ...f,
                  truth: e.target.value as Fact['truth'],
                  known: e.target.value === 'Open' ? [] : f.known,
                })
              }
            >
              <option value="Open">Unverified</option>
              <option value="True">Established</option>
              <option value="False">Refuted</option>
            </Select>
          </label>
        </div>
        {(['subject', 'predicate', 'target', 'source', 'question'] as const).map((k, i) => (
          <label className="writerField" key={k}>
            <span>{['Subject', 'Relation', 'Object', 'Source or citation', 'Interview question'][i]}</span>
            <Input
              required={i < 3}
              maxLength={512}
              value={f[k] ?? ''}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            />
          </label>
        ))}
        {f.citation ? (
          <section className="writerSubCard">
            <label className="writerField">
              <span>Evidence type</span>
              <Select
                value={f.citation.kind}
                onChange={(e) => cite({ ...f.citation!, kind: e.target.value as Citation['kind'] })}
              >
                {sourceKinds.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </Select>
            </label>
            {(['url', 'locator', 'excerpt'] as const).map((k, i) => (
              <label className="writerField" key={k}>
                <span>{['Source link (HTTPS)', 'Page, section or date', 'Exact excerpt'][i]}</span>
                <Input
                  type={k === 'url' ? 'url' : 'text'}
                  maxLength={2048}
                  value={f.citation![k]}
                  onChange={(e) => {
                    const val = e.target.value
                    if (k === 'url') {
                      e.target.setCustomValidity(
                        val && !sourceUrl(val) ? 'Use an HTTPS source without login details.' : '',
                      )
                    }
                    cite({ ...f.citation!, [k]: val })
                  }}
                />
              </label>
            ))}
            <div>
              <Button type="button" size="sm" variant="ghost" onClick={() => set({ ...f, citation: undefined })}>
                Remove citation details
              </Button>
            </div>
          </section>
        ) : (
          <div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => cite({ kind: 'Record', url: '', locator: '', excerpt: '' })}
            >
              Add citation details
            </Button>
          </div>
        )}
        {f.truth !== 'Open' && (
          <>
            <label className="writerField">
              <span>Background known from year</span>
              <Input
                type="number"
                step="1"
                placeholder="From the beginning"
                value={f.since ?? ''}
                onChange={(e) =>
                  set({ ...f, since: e.target.value === '' ? undefined : e.target.valueAsNumber })
                }
              />
            </label>
            <small>Who knows this background</small>
            <People people={cut.cast} selected={f.known} change={(known) => set({ ...f, known })} />
            {f.known.length === 1 && (
              <label className="writerField">
                <span>In-character answer</span>
                <TextArea
                  rows={2}
                  value={f.answer ?? ''}
                  onChange={(e) => set({ ...f, answer: e.target.value })}
                />
              </label>
            )}
          </>
        )}
        <div className="wrap">
          <Button type="submit" variant="primary">
            Save entry
          </Button>
          {linked.length === 0 && cut.facts.some((x) => x.id === f.id) && (
            <Button
              type="button"
              size="sm"
              variant="danger"
              onClick={() => commit(cut.facts.filter((x) => x.id !== f.id))}
            >
              Remove unused entry
            </Button>
          )}
        </div>
        {linked.length > 0 && (
          <div className="stack">
            <small>
              {roots.size} originating speakers · {linked.length} linked beats
            </small>
            {linked.map((x) => (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="writerSceneBtn"
                key={x.beat.id}
                onClick={() => jump(x)}
              >
                {x.scene.title} · {x.publicName} · {x.beat.mode} — {x.beat.text}
              </Button>
            ))}
          </div>
        )}
      </form>
    </div>
  )
}
