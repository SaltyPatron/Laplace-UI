import { useState } from 'react'
import { GitBranch, Check } from 'lucide-react'
import { Button, Input } from '@laplace/ui'
import { type Cut, uid } from './story'
import { production, session, forkTake, switchTake, lines } from './production'
import type { PropertyOwnerKind } from './studioTransfer'
import { Tracks } from './Tracks'
import {
  PRODUCTION_TABS,
  ProductionCollection,
  createField,
  deltaKinds,
  linked,
  named,
  type Option,
  type ProductionTab,
} from './ProductionHelpers'
import { ProductionExtraTabs } from './ProductionExtraTabs'

export { linked }

export function Production({
  cut,
  sceneId,
  beatId,
  save,
  go,
}: {
  cut: Cut
  sceneId: string
  beatId: string
  save: (c: Cut, group?: string) => void
  go: (id: string) => void
}) {
  const [tab, choose] = useState<ProductionTab>('Takes')
  const [selected, pick] = useState('')
  const [query, search] = useState('')
  const [forkName, name] = useState('')

  const c = structuredClone(cut)
  const p = c.production ?? production()
  const sc = c.scenes.find((x) => x.id === sceneId) ?? c.scenes[0]
  const s = sc.session ?? session(c.scenes.indexOf(sc))
  const active = s.takes.find((t) => t.id === s.activeTakeId) ?? s.takes[0]
  const people = [...c.cast, ...p.entities].map((x) => ({ id: x.id, name: x.name }))
  const scenes = c.scenes.map(named)
  const sections = p.sections.map(named)
  const cues = p.audioCues.map(named)
  const owners: Record<PropertyOwnerKind, Option[]> = {
    Project: [{ id: p.source?.id ?? 'project', name: 'This project' }],
    Entity: people,
    Session: scenes,
    Section: sections,
    AudioCue: cues,
  }
  const who = (id?: string | null) => people.find((a) => a.id === id)?.name ?? 'Unknown'

  function commit(group = '') {
    if (tab === 'Takes' || tab === 'Direction' || tab === 'Changes') sc.session = s
    else c.production = p
    save(c, group)
  }

  const field = createField(commit, 'production-' + tab + selected)
  const time = (x: { startTick: number; endTick: number }) => (
    <>
      <div className="grid2">
        {field(x, 'startTick', 'Start tick', 'number')}
        {field(x, 'endTick', 'End tick', 'number')}
      </div>
      {x.endTick < x.startTick && (
        <p role="alert" className="warn">
          End precedes start.
        </p>
      )}
    </>
  )

  function body() {
    if (tab === 'Takes') {
      return (
        <div className="grid2">
          <div className="writerCard">
            <small>
              {sc.title} · {s.takes.length} takes
            </small>
            {s.takes.map((t) => (
              <Button
                key={t.id}
                type="button"
                size="sm"
                variant={t === active ? 'primary' : 'secondary'}
                className="writerSceneBtn"
                aria-pressed={t === active}
                onClick={() => {
                  if (t === active) return
                  sc.session = s
                  switchTake(sc, t.id)
                  commit()
                  go(sc.beats[0].id)
                }}
              >
                {t.name} ({lines(sc, t).length} beats
                {t.parentTakeId ? ' · from ' + s.takes.find((x) => x.id === t.parentTakeId)?.name : ''})
                {t === active && <Check size={13} />}
              </Button>
            ))}
            {field(active, 'name', 'Take name')}
            <label className="writerField">
              <span>Alternate take name</span>
              <Input value={forkName} onChange={(e) => name(e.target.value)} placeholder="Another ending" />
            </label>
            <div className="wrap">
              <Button
                type="button"
                variant="primary"
                disabled={!forkName.trim()}
                icon={<GitBranch size={14} />}
                onClick={() => {
                  sc.session = s
                  forkTake(
                    sc,
                    Math.max(0, sc.beats.findIndex((b) => b.id === beatId)),
                    forkName.trim(),
                  )
                  commit()
                  name('')
                  go(sc.beats.at(-1)!.id)
                }}
              >
                Fork through selected beat
              </Button>
              {s.takes.length > 1 && !s.takes.some((t) => t.parentTakeId === active.id) && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    if (!confirm('Remove this take and its changes? You can undo this from the desk.')) return
                    sc.session = s
                    switchTake(sc, s.takes.find((t) => t !== active)!.id)
                    s.takes = s.takes.filter((t) => t !== active)
                    s.deltas = s.deltas.filter((d) => d.sceneTakeId !== active.id)
                    commit()
                    go(sc.beats[0].id)
                  }}
                >
                  Remove current take
                </Button>
              )}
            </div>
            <p>
              Includes earlier beats and their linked changes. Unanchored changes stay on the original take.
            </p>
          </div>
          <div className="writerCard">
            <small>Playing · {active.name}</small>
            {sc.beats.map((b, i) => (
              <Button
                key={b.id}
                type="button"
                size="sm"
                variant={b.id === beatId ? 'primary' : 'secondary'}
                className="writerSceneBtn"
                aria-pressed={b.id === beatId}
                onClick={() => go(b.id)}
              >
                {i + 1} · {b.actor ? who(b.actor) : b.kind} · {b.text || 'Blank beat'}
              </Button>
            ))}
          </div>
        </div>
      )
    }

    if (tab === 'Direction') {
      return (
        <div className="grid2">
          <div className="writerCard">
            {field(s, 'directorPrompt', 'Private direction', 'note')}
            {field(s, 'outcome', 'Outcome', 'note')}
            {field(s, 'timelineSectionId', 'Section', sections)}
            {field(s, 'settingEntityId', 'Setting', people)}
            {field(
              s,
              'parentSessionId',
              'Parent scene',
              scenes.filter((x) => x.id !== sc.id),
            )}
            {field(
              s,
              'causedBySessionId',
              'Caused by',
              scenes.filter((x) => x.id !== sc.id),
            )}
            {field(s, 'orderIndex', 'Story order', 'number')}
            {time(s)}
            <div className="grid2">
              {field(s, 'startLabel', 'Start label')}
              {field(s, 'endLabel', 'End label')}
            </div>
          </div>
          <div className="writerCard">
            <small>Participant notes · director only</small>
            <p>
              Private instructions and mute flags stay with the scene. Use the scene editor to change who is
              present.
            </p>
            <div className="wrap">
              {people
                .filter((a) => !s.participants.some((x) => x.storyEntityId === a.id))
                .map((a) => (
                  <Button
                    key={a.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      s.participants.push({
                        id: uid(),
                        storyEntityId: a.id,
                        roleInSession: '',
                        privateWhisper: '',
                        isMuted: false,
                        semanticRole: 'Agent',
                      })
                      commit()
                    }}
                  >
                    Add direction for {a.name}
                  </Button>
                ))}
            </div>
            {s.participants.map((x) => (
              <section key={x.id} className="writerSubCard">
                <strong>{who(x.storyEntityId)}</strong>
                {field(x, 'roleInSession', 'Role')}
                {field(x, 'semanticRole', 'Semantic role')}
                {field(x, 'privateWhisper', 'Private whisper', 'note')}
                {field(x, 'isMuted', 'Muted', 'flag')}
                <div>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      if (confirm('Remove these instructions?')) {
                        s.participants = s.participants.filter((y) => x !== y)
                        commit()
                      }
                    }}
                  >
                    Remove instructions
                  </Button>
                </div>
              </section>
            ))}
          </div>
        </div>
      )
    }

    if (tab === 'Changes') {
      return (
        <ProductionCollection
          c={c}
          items={s.deltas}
          label="change"
          query={query}
          selected={selected}
          search={search}
          pick={pick}
          commit={commit}
          canAdd={!!people.length}
          show={(x) => x.sceneTakeId === active.id}
          create={() => ({
            id: uid(),
            sceneSessionId: sc.id,
            sceneTakeId: active.id,
            sessionTurnId: beatId,
            subjectEntityId: people[0].id,
            deltaKind: 'StatusChanged',
            payload: '',
            orderIndex: s.deltas.length,
          })}
          describe={(x) => who(x.subjectEntityId) + ' · ' + x.deltaKind + ' ' + x.payload}
          editor={(x) => (
            <>
              <small>
                {sc.title} · {active.name}
              </small>
              {field(
                x,
                'sessionTurnId',
                'Beat',
                sc.beats.map((b, i) => ({ id: b.id, name: i + 1 + ' · ' + b.text })),
              )}
              {field(x, 'subjectEntityId', 'Subject', people, true)}
              {field(x, 'deltaKind', 'Change', deltaKinds, true)}
              {field(x, 'targetEntityId', 'Target', people)}
              {field(x, 'payload', 'Details', 'note')}
              {field(x, 'orderIndex', 'Order', 'number')}
            </>
          )}
        />
      )
    }

    if (tab === 'Tracks') {
      return (
        <Tracks
          cut={c}
          go={(id, t) => {
            if (t === 'Audio') pick(id)
            else go(id)
            choose(t)
          }}
        />
      )
    }

    return (
      <ProductionExtraTabs
        tab={tab}
        c={c}
        p={p}
        sc={sc}
        startTick={s.startTick}
        endTick={s.endTick}
        people={people}
        scenes={scenes}
        sections={sections}
        cues={cues}
        owners={owners}
        who={who}
        query={query}
        selected={selected}
        search={search}
        pick={pick}
        field={field}
        time={time}
        commit={commit}
        go={go}
        choose={choose}
      />
    )
  }

  return (
    <div className="stack">
      <div className="wrap">
        {PRODUCTION_TABS.map((t) => (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={tab === t ? 'primary' : 'secondary'}
            aria-pressed={tab === t}
            onClick={() => {
              pick('')
              search('')
              choose(t)
            }}
          >
            {t}
          </Button>
        ))}
      </div>
      <small>
        {sc.title} · {active.name} · {c.name}
      </small>
      {body()}
    </div>
  )
}
