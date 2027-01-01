import { useState } from 'react'
import { Badge, Button, Input, Select } from '@laplace/ui'
import { label, sourceUrl } from './story'
import type { EditionGraph, GraphResult } from './edition'
import { HandleLink, download } from './tools'

type CutGraph = EditionGraph['cuts'][number]
type Props = { cut: CutGraph; graph: EditionGraph; result: GraphResult; select?: (id: string) => void }

export function Evidence({ cut, graph, result, select }: Props) {
  const [query, search] = useState('')
  const [focus, follow] = useState('')
  const [kind, filter] = useState('')
  const [doc, choose] = useState('')
  const { ids } = result
  const documents = new Map<string, string>()
  const endpoints = new Map<string, string>()
  const occurrences = new Map<string, CutGraph['rows']>()
  for (const row of cut.rows) {
    if (!row.beat.fact) continue
    const rows = occurrences.get(row.beat.fact)
    if (rows) rows.push(row)
    else occurrences.set(row.beat.fact, [row])
  }
  const recorded = new Set(result.records.map((r) => r.claim))
  const entries = cut.evidence.map(({ f, document, reference, relation }) => {
    const source = document === undefined ? '' : ids[document]
    if (source && (f.source || f.citation?.url)) documents.set(source, f.source || f.citation!.url)
    const components = graph.request.nodes[relation]
    const pair =
      Array.isArray(components) && components.length === 3 ? [ids[components[0]], ids[components[2]]] : []
    if (pair.length) {
      endpoints.set(pair[0], f.subject)
      endpoints.set(pair[1], f.target)
    }
    const rows = occurrences.get(f.id) ?? []
    return {
      f,
      source,
      pair,
      rows,
      claim: ids[relation],
      location: reference === undefined ? '' : ids[reference],
      type: f.citation?.kind ?? 'World book',
    }
  })
  const visible = entries.filter(
    ({ f, pair, source, type, rows }) =>
      (!focus || pair.includes(focus)) &&
      (!kind || kind === type) &&
      (!doc || doc === source) &&
      [
        label(f),
        f.source,
        f.question,
        f.citation?.locator,
        f.citation?.excerpt,
        ...rows.map((r) => r.beat.text),
      ].some((t) => t?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),
  )
  const clear = () => {
    search('')
    filter('')
    choose('')
    follow('')
  }
  const details = () =>
    download(
      'source-notes.txt',
      [
        cut.name,
        'Editorial references · ' +
          (result.verified ? 'Edition paths verified' : 'Draft') +
          ' · ' +
          ids[graph.root],
        ...visible.map(({ f, type, rows, claim, location }) =>
          [
            type + ' · ' + f.truth + ' · ' + label(f),
            f.source,
            f.citation?.locator,
            f.citation?.url,
            f.citation?.excerpt && '“' + f.citation.excerpt + '”',
            ...rows.map((r) => r.scene + ' · ' + (r.pending || r.beat.mode) + ' · ' + r.beat.text),
            'Relation ' + claim,
            location && 'Citation ' + location,
          ]
            .filter(Boolean)
            .join('\n'),
        ),
      ].join('\n\n'),
    )
  return (
    <section className="stack">
      <h3>Source notes</h3>
      <p>
        Select a name or object to see entries with the same Laplace handle. The writer supplies the links.
        Verification checks the stored edition. Sources still need independent review.
      </p>
      <Input
        aria-label="Search source notes"
        placeholder="Search names, passages and notes"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="grid2">
        <label className="writerField">
          <span>Document</span>
          <Select value={doc} onChange={(e) => choose(e.target.value)}>
            <option value="">All documents</option>
            {[...documents].map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Show entries</span>
          <Select value={kind} onChange={(e) => filter(e.target.value)}>
            <option value="">All types</option>
            {[...new Set(entries.map((x) => x.type))].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <div className="wrap">
        <Badge tone="neutral">
          {visible.length} of {entries.length} entries
        </Badge>
        {focus && (
          <span className="row">
            <span>Following {endpoints.get(focus)}</span>
            <HandleLink id={focus} />
          </span>
        )}
        <Button type="button" size="sm" variant="ghost" onClick={clear}>
          Clear filters
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={!visible.length} onClick={details}>
          Download notes
        </Button>
      </div>
      {!visible.length && (
        <p>{entries.length ? 'No matching entries.' : 'Add an entry and citation in the world book.'}</p>
      )}
      {visible.map(({ f, type, pair, rows, claim, location }) => (
        <article key={f.id} className="writerSubCard">
          <div className="row between">
            <strong>{type}</strong>
            <Badge tone={f.truth === 'Open' ? 'contested' : f.truth === 'False' ? 'refuted' : 'confirmed'}>
              {f.truth === 'Open'
                ? 'Open'
                : f.truth === 'False'
                  ? 'Author · Refuted'
                  : 'Author · Established'}
            </Badge>
          </div>
          <div className="wrap">
            {f.truth === 'False' && <strong className="warn">Refuted claim</strong>}
            {pair.length ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant={focus === pair[0] ? 'primary' : 'secondary'}
                  aria-pressed={focus === pair[0]}
                  onClick={() => {
                    clear()
                    follow(pair[0])
                  }}
                >
                  {f.subject}
                </Button>
                <span>{f.predicate}</span>
                <Button
                  type="button"
                  size="sm"
                  variant={focus === pair[1] ? 'primary' : 'secondary'}
                  aria-pressed={focus === pair[1]}
                  onClick={() => {
                    clear()
                    follow(pair[1])
                  }}
                >
                  {f.target}
                </Button>
              </>
            ) : (
              label(f)
            )}
          </div>
          {f.citation?.excerpt && <blockquote>{f.citation.excerpt}</blockquote>}
          <div>
            {f.citation?.url && sourceUrl(f.citation.url) ? (
              <a className="writerLink" href={f.citation.url} target="_blank" rel="noreferrer">
                {f.source || 'Open document'} ↗
              </a>
            ) : (
              f.source
            )}
            {f.citation?.locator && <small> · {f.citation.locator}</small>}
          </div>
          {rows.map((r) => (
            <div key={r.index} className="stack">
              <p>{r.beat.text}</p>
              <div className="row between">
                <small>
                  {r.scene} · {r.pending ? 'Held for review · ' + r.pending : r.beat.mode}
                </small>
                {select && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => select(r.beat.id)}>
                    Go to beat
                  </Button>
                )}
              </div>
            </div>
          ))}
          {!rows.length && <small>No linked beat in this cut</small>}
          <details>
            <summary>Laplace handles</summary>
            <div className="stack">
              <div className="wrap">
                <small>Relation</small>
                <HandleLink id={claim} />
              </div>
              {location && (
                <div className="wrap">
                  <small>Citation</small>
                  <HandleLink id={location} />
                </div>
              )}
              {rows.map((r) => (
                <div key={r.index} className="wrap">
                  <small>
                    {r.account === undefined
                      ? 'Occurrence'
                      : recorded.has(ids[r.account])
                        ? 'Recorded account'
                        : 'Draft account'}
                  </small>
                  <HandleLink id={ids[r.index]} />
                </div>
              ))}
            </div>
          </details>
        </article>
      ))}
    </section>
  )
}
