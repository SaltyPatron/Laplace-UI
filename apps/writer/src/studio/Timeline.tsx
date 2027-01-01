import { useEffect, useState } from 'react'
import { GitBranch } from 'lucide-react'
import { Badge, Button, Select } from '@laplace/ui'
import {
  editionGraph,
  exchange,
  languagesFor,
  type GraphResult,
  type EditionGraph,
  type RowRef,
} from './edition'
import type { Story } from './story'
import { HandleLink } from './tools'
import { Evidence } from './Evidence'
import { TimelineEditions, TimelineLanguages } from './TimelineEditions'

type Props = { story: Story; select: (beat: string) => void; change: (l: Story['languages']) => void }
type View = { graph: EditionGraph; result: GraphResult }

export function Timeline({ story, select, change }: Props) {
  const [data, set] = useState<View>()
  const [cutIndex, cut] = useState(Math.max(0, story.cuts.findIndex((c) => c.id === story.active)))
  const [thread, choose] = useState(-1)
  const [notice, tell] = useState('')
  const [busy, wait] = useState('')
  const [tab, show] = useState(
    story.cuts[Math.max(0, story.cuts.findIndex((c) => c.id === story.active))]?.facts.some((f) => f.citation)
      ? 'Sources'
      : 'Conversations',
  )

  useEffect(() => {
    let live = true
    set(undefined)
    tell('')
    languagesFor(story)
      .then((iso) => editionGraph(story, iso))
      .then(async (graph) => {
        const result = await exchange(graph, 'inspect')
        if (live) set({ result, graph })
      })
      .catch((e) => {
        if (live) tell(e.message)
      })
    return () => {
      live = false
    }
  }, [story])

  if (!data) return <p role="status">{notice || 'Resolving language names and composing all cuts…'}</p>

  const { graph, result } = data
  const { ids, editions, verified, records } = result
  const current = graph.cuts[cutIndex] ?? graph.cuts[0]
  const root = ids[graph.root]
  const receipt = editions.find((e) => e.root === root)
  const actor = current.threads[thread]

  const run = async (action: 'record' | 'forget', witness?: string) => {
    tell('')
    wait(
      action === 'record'
        ? 'Recording the edition and checking its paths…'
        : 'Retracting the selected witness…',
    )
    try {
      const next = await exchange(graph, action, root, witness)
      set({ graph, result: next })
      const status =
        action === 'forget'
          ? 'Witness removed. The draft is unchanged.'
          : next.verified
            ? 'Edition verified against Laplace.'
            : 'The witness exists but the stored paths or claims differ. Inspect before use.'
      tell(next.warning ? next.warning + ' Readback found the following. ' + status : status)
    } catch (e) {
      tell(String(e))
    } finally {
      wait('')
    }
  }

  const line = (r: RowRef) => {
    const entry = r.account === undefined ? undefined : records.find((x) => x.claim === ids[r.account!])
    return (
      <details className="writerSubCard" key={r.beat.id}>
        <summary>
          <strong>{r.person}</strong> · {r.beat.text || r.beat.kind}
        </summary>
        <p>
          {[r.beat.route, r.beat.language].filter(Boolean).join(' · ')}{' '}
          {r.pending ? '· Held for review · ' + r.pending : entry ? '· Attributed account verified' : ''}
        </p>
        <div className="wrap">
          <small>Occurrence</small>
          <HandleLink id={ids[r.index]} />
        </div>
        {r.words !== undefined && (
          <div className="wrap">
            <small>Words</small>
            <HandleLink id={ids[r.words]} />
          </div>
        )}
        {r.persona !== undefined && (
          <div className="wrap">
            <small>Persona</small>
            <HandleLink id={ids[r.persona]} />
          </div>
        )}
        {r.prior !== undefined && (
          <div className="wrap">
            <small>Cites earlier occurrence</small>
            <HandleLink id={ids[r.prior]} />
          </div>
        )}
        {entry && (
          <div className="wrap">
            <small>Record holding the account</small>
            <HandleLink id={entry.context} />
          </div>
        )}
        <p>
          Included in{' '}
          {current.threads
            .filter((t) => t.rows.includes(r))
            .map((t) => t.name)
            .join(', ') || 'director timeline only'}
        </p>
        {current.id === story.active && (
          <div>
            <Button type="button" size="sm" variant="ghost" onClick={() => select(r.beat.id)}>
              Go to beat
            </Button>
          </div>
        )}
      </details>
    )
  }

  return (
    <div className="stack">
      <div className="row between">
        <strong>{story.title}</strong>
        <Badge tone={verified ? 'confirmed' : receipt ? 'contested' : 'neutral'}>
          {verified ? 'Verified in Laplace' : receipt ? 'Readback incomplete' : 'Draft · composed'}
        </Badge>
      </div>
      <div className="wrap">
        {['Conversations', 'Scenes', 'Story time', 'Sources', 'Languages', 'Editions'].map((t) => (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={tab === t ? 'primary' : 'secondary'}
            aria-pressed={tab === t}
            onClick={() => show(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      {notice && <p role="status">{notice}</p>}
      {busy && <p role="status">{busy}</p>}
      {tab === 'Sources' && (
        <>
          <label className="writerField">
            <span>Cut</span>
            <Select
              value={cutIndex}
              onChange={(e) => {
                cut(+e.target.value)
                choose(-1)
              }}
            >
              {graph.cuts.map((c, i) => (
                <option key={c.id} value={i}>
                  {c.name}
                </option>
              ))}
            </Select>
          </label>
          <Evidence
            key={current.id}
            cut={current}
            graph={graph}
            result={result}
            select={current.id === story.active ? select : undefined}
          />
        </>
      )}
      {(tab === 'Conversations' || tab === 'Scenes' || tab === 'Story time') && (
        <>
          <div className="grid2">
            <label className="writerField">
              <span>Cut</span>
              <Select
                value={cutIndex}
                onChange={(e) => {
                  cut(+e.target.value)
                  choose(-1)
                }}
              >
                {graph.cuts.map((c, i) => (
                  <option key={c.id} value={i}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </label>
            <label className="writerField">
              <span>Trace participation</span>
              <Select value={thread} onChange={(e) => choose(+e.target.value)}>
                <option value={-1}>Entire cast</option>
                {current.threads.map((a, i) => (
                  <option key={i} value={i}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <div className="writerCard">
            <div className="wrap">
              <small>
                {actor
                  ? actor.name + ' · history'
                  : tab === 'Story time'
                    ? 'Chronological history'
                    : tab === 'Scenes'
                      ? 'Ordered scenes'
                      : 'All conversations'}
              </small>
              <HandleLink
                id={
                  ids[
                    actor?.index ??
                      (tab === 'Story time'
                        ? (current.storyOrder ?? current.timeline)
                        : tab === 'Scenes'
                          ? current.timeline
                          : current.dialogue)
                  ]
                }
              />
            </div>
            {actor && (
              <div className="wrap">
                <small>Performer and personas</small>
                <HandleLink id={ids[actor.profile]} />
              </div>
            )}
            <p>
              Director view. Participation follows the signals available to each character. A shared
              conversation can include words they did not understand. Start another conversation from
              Direction.
            </p>
          </div>
          {tab === 'Story time' && (
            <p>
              {current.storyOrder === undefined
                ? 'No story years set. Memory follows script order.'
                : 'Scenes follow story year. Undated scenes stay isolated. Numbers show script position.'}
            </p>
          )}
          {(tab === 'Story time'
            ? current.chronologicalScenes
            : tab === 'Scenes'
              ? current.scenes
              : (actor?.conversations ?? current.conversations)
          ).map((c, i) => {
            const visible = actor ? c.rows.filter((r) => actor.rows.includes(r)) : c.rows
            if (!visible.length) return null
            return (
              <section key={i} className="writerCard">
                <div className="row between">
                  <strong>
                    {tab === 'Story time'
                      ? (current.chronologicalScenes[i].year ?? 'Undated') +
                        ' · Scene ' +
                        current.chronologicalScenes[i].script
                      : i + 1}{' '}
                    · {c.title}
                  </strong>
                  <Badge tone="neutral">{visible.length} beats</Badge>
                </div>
                <HandleLink id={ids[c.index]} />
                {visible.map(line)}
              </section>
            )
          })}
          {tab === 'Conversations' && !(actor?.conversations ?? current.conversations).length && (
            <p>No dialogue in this selection.</p>
          )}
        </>
      )}
      {tab === 'Languages' && <TimelineLanguages story={story} graph={graph} change={change} />}
      {tab === 'Editions' && (
        <TimelineEditions
          story={story}
          graph={graph}
          result={result}
          root={root}
          busy={busy}
          select={select}
          run={run}
        />
      )}
      {tab !== 'Editions' && (
        <div>
          <Button type="button" variant="secondary" icon={<GitBranch size={14} />} onClick={() => show('Editions')}>
            View editions and witnesses
          </Button>
        </div>
      )}
    </div>
  )
}
