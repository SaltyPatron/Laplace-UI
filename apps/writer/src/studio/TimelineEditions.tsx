import { useState } from 'react'
import { LibraryBig, ScrollText } from 'lucide-react'
import { Button, Input } from '@laplace/ui'
import { languageNames, type EditionGraph, type GraphResult } from './edition'
import type { Story } from './story'
import { HandleLink, download } from './tools'
import { Stored } from './Stored'
import { RecordedAccess } from './RecordedAccess'
import { RecordedReadings } from './RecordedReadings'
import { LanguageOptions } from './Choices'

export function TimelineLanguages({
  story,
  graph,
  change,
}: {
  story: Story
  graph: EditionGraph
  change: (l: Story['languages']) => void
}) {
  const [code, identify] = useState('')
  const [name, setName] = useState('')
  const registered = story.languages ?? []
  return (
    <div className="stack">
      <p>
        Each identifier names a language. New mappings are attributed to this edition when recorded. You
        can use the names in cast profiles and dialogue.
      </p>
      {languageNames(story).map((n) => {
        const l = registered.find((x) => x.name === n)
        const codes = graph.iso[n] ?? []
        return (
          <div className="row between writerSubCard" key={n}>
            <strong>{n}</strong>
            <span>
              {l
                ? l.code + ' · Author'
                : codes.length
                  ? codes.join(', ') + ' · ISO 639'
                  : 'No exact ISO name'}
            </span>
            {l ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => change(registered.filter((x) => x !== l))}
              >
                Remove mapping
              </Button>
            ) : (
              <Button type="button" size="sm" variant="ghost" onClick={() => setName(n)}>
                Set identifier
              </Button>
            )}
          </div>
        )
      })}
      <form
        className="writerCard"
        onSubmit={(e) => {
          e.preventDefault()
          if (!code.trim() || !name.trim()) return
          change([
            ...registered.filter((l) => l.name !== name.trim()),
            { code: code.trim(), name: name.trim() },
          ])
          setName('')
          identify('')
        }}
      >
        <div className="grid2">
          <label className="writerField">
            <span>Language name</span>
            <Input
              required
              list="storyLanguages"
              maxLength={512}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <LanguageOptions query={name} id="storyLanguages" extra={languageNames(story)} />
          </label>
          <label className="writerField">
            <span>Identifier</span>
            <Input required maxLength={128} value={code} onChange={(e) => identify(e.target.value)} />
          </label>
        </div>
        <div>
          <Button type="submit" variant="secondary" disabled={!name.trim() || !code.trim()}>
            Save language
          </Button>
        </div>
      </form>
    </div>
  )
}

export function TimelineEditions({
  story,
  graph,
  result,
  root,
  busy,
  select,
  run,
}: {
  story: Story
  graph: EditionGraph
  result: GraphResult
  root: string
  busy: string
  select: (beat: string) => void
  run: (action: 'record' | 'forget', witness?: string) => Promise<void>
}) {
  const [confirmWitness, approve] = useState('')
  const { ids, editions, records } = result
  const receipt = editions.find((e) => e.root === root)

  return (
    <div className="stack">
      <div className="writerCard">
        <div className="wrap">
          <small>Whole project · {graph.cuts.length} cuts</small>
          <HandleLink id={root} />
        </div>
        {graph.cuts.map((c) => (
          <div key={c.id} className="wrap">
            <span>{c.name}</span>
            <HandleLink id={ids[c.index]} />
          </div>
        ))}
      </div>
      <p>
        Recording sends all cuts, private notes, lore and identities to the configured Laplace substrate. The
        edition asserts membership, {graph.request.accounts.length} attributed accounts and{' '}
        {graph.request.languages.length} author language mappings. Earlier editions persist until you forget
        them.
      </p>
      {graph.cuts.some((c) => c.rows.some((r) => r.pending)) && (
        <div className="writerSubCard">
          <small>Held for review</small>
          <p>
            These lines remain in the manuscript. Their linked accounts will not be attested in this edition.
          </p>
          {graph.cuts.map((c) =>
            c.rows
              .filter((r) => r.pending)
              .map((r) => (
                <Button
                  key={c.id + r.beat.id}
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={c.id !== story.active}
                  onClick={() => select(r.beat.id)}
                >
                  {c.name} · {r.scene} · {r.person} — {r.pending} {r.beat.text}
                </Button>
              )),
          )}
        </div>
      )}
      <div className="wrap">
        {!receipt && (
          <Button
            type="button"
            variant="primary"
            disabled={!!busy}
            icon={<LibraryBig size={14} />}
            onClick={() => void run('record')}
          >
            Record edition in Laplace
          </Button>
        )}
        <Button
          type="button"
          variant="secondary"
          icon={<ScrollText size={14} />}
          onClick={() =>
            download(
              story.title + '.provenance.json',
              JSON.stringify({ graph: graph.request, ...result }, null, 2),
              'application/json',
            )
          }
        >
          Export private graph and evidence
        </Button>
      </div>
      {editions.map((e) => (
        <div key={e.witness} className="writerCard">
          <div className="wrap">
            <small>{e === receipt ? 'Current edition' : 'Other edition'}</small>
            <HandleLink id={e.root} />
          </div>
          <div className="wrap">
            <small>Witness · trust {e.trust}</small>
            <HandleLink id={e.witness} />
          </div>
          <div className="wrap">
            <small>Lineage</small>
            <HandleLink id={e.lineage} />
          </div>
          {e === receipt && <p>{records.length} testimony records returned</p>}
          <Stored project={story.id} witness={e.witness} />
          <RecordedAccess key={'access' + e.witness} project={story.id} witness={e.witness} />
          <RecordedReadings key={e.witness} project={story.id} witness={e.witness} />
          {confirmWitness === e.witness ? (
            <div className="wrap">
              <Button
                type="button"
                size="sm"
                variant="danger"
                disabled={!!busy}
                onClick={() => {
                  approve('')
                  void run('forget', e.witness)
                }}
              >
                Confirm forget
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => approve('')}>
                Cancel
              </Button>
            </div>
          ) : (
            <div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={!!busy}
                onClick={() => approve(e.witness)}
              >
                Forget this witness
              </Button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
