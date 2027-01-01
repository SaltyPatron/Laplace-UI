import { Button } from '@laplace/ui'
import { historyAt } from './perspective'
import { active, beat, cloneCut, type Actor, type Beat, type Cut, type Fact, type Moment, type Scene, type Story } from './story'
import { CastEditor, Cuts, SceneEditor } from './Editors'
import { Export } from './Report'
import { Check as Roll } from './Check'
import { linked } from './ProductionPanel'
import { Modal, Portrait } from './tools'

export type DeskModalKind = 'Project & cuts' | 'Performer' | 'Scene' | 'Export' | 'Record a check' | 'Add beat'

export function DeskModals({
  panel,
  close,
  story,
  cut,
  scene,
  moment,
  rows,
  room,
  beatIndex,
  editing,
  draftScene,
  publish,
  patch,
  selectBeat,
  insertBeat,
}: {
  panel?: DeskModalKind
  close: () => void
  story: Story
  cut: Cut
  scene: Scene
  moment: Moment
  rows: Moment[]
  room: Cut['cast']
  beatIndex: number
  editing?: Actor
  draftScene?: Scene
  publish: (next: Story, group?: string) => void
  patch: (changes: Partial<Cut>, group?: string, fork?: string) => void
  selectBeat: (id: string) => void
  insertBeat: (line: Beat, fork?: string, entry?: Fact) => void
}) {
  if (!panel) return null

  const unused =
    editing &&
    cut.cast.includes(editing) &&
    !linked(cut, editing.id) &&
    !rows.some((x) => x.beat.actor === editing.id || x.beat.listeners?.includes(editing.id)) &&
    !cut.facts.some((f) => f.known.includes(editing.id))

  return (
    <Modal title={panel} close={close} wide={panel === 'Export'}>
      {panel === 'Project & cuts' && (
        <Cuts
          story={story}
          save={(s, name) => {
            if (name) {
              const alt = cloneCut(active(s), name)
              s = { ...s, active: alt.id, cuts: [...s.cuts, alt] }
            }
            publish(s)
            close()
          }}
        />
      )}
      {panel === 'Performer' && editing && (
        <CastEditor
          cut={cut}
          languages={story.languages?.map((l) => l.name) ?? []}
          person={editing}
          save={(a) => {
            patch(
              cut.cast.includes(editing)
                ? { cast: cut.cast.map((x) => (x === editing ? a : x)) }
                : {
                    cast: [...cut.cast, a],
                    scenes: cut.scenes.map((x) => (x === scene ? { ...x, cast: [...x.cast, a.id] } : x)),
                  },
            )
            close()
          }}
          remove={
            unused
              ? () => {
                  patch({
                    cast: cut.cast.filter((x) => x !== editing),
                    scenes: cut.scenes.map((x) => ({
                      ...x,
                      cast: x.cast.filter((id) => id !== editing.id),
                    })),
                  })
                  close()
                }
              : undefined
          }
        />
      )}
      {panel === 'Scene' && draftScene && (
        <SceneEditor
          scene={draftScene}
          cut={cut}
          save={(s, i) => {
            const list = cut.scenes.filter((x) => x !== draftScene)
            list.splice(i, 0, s)
            patch({ scenes: list })
            selectBeat(s.beats[0].id)
            close()
          }}
          remove={
            cut.scenes.includes(draftScene) && cut.scenes.length > 1 && !linked(cut, draftScene.id)
              ? () => {
                  if (confirm('Remove scene from this cut?')) {
                    patch({ scenes: cut.scenes.filter((x) => x !== draftScene) })
                    close()
                  }
                }
              : undefined
          }
        />
      )}
      {panel === 'Export' && <Export story={story} m={moment} />}
      {panel === 'Record a check' && (
        <Roll
          room={room}
          publicName={(a) =>
            historyAt(rows, moment)
              .filter((x) => x.beat.actor === a.id)
              .at(-1)?.publicName ?? a.name
          }
          record={(line, f) => {
            insertBeat(line, '', f)
            close()
          }}
        />
      )}
      {panel === 'Add beat' && (
        <div className="stack">
          <p>Insert immediately after beat {beatIndex + 1}.</p>
          {room.map((a) => (
            <Button
              key={a.id}
              type="button"
              size="sm"
              variant="secondary"
              className="writerCastBtn"
              onClick={() => {
                insertBeat(
                  beat('', {
                    actor: a.id,
                    kind: 'Dialogue',
                    language: a.languages[0] ?? '',
                    mode: 'Says',
                  }),
                )
                close()
              }}
            >
              <Portrait a={a} />
              Dialogue · {a.name}
            </Button>
          ))}
          {(['Action', 'Sound', 'Note', 'Disguise'] as const).map((k) => (
            <Button
              key={k}
              type="button"
              size="sm"
              variant="secondary"
              className="writerSceneBtn"
              onClick={() => {
                insertBeat(
                  beat('', {
                    kind: k,
                    actor: k === 'Disguise' ? (room[0]?.id ?? '') : '',
                    listeners: k === 'Disguise' ? [] : null,
                  }),
                )
                close()
              }}
            >
              {k}
            </Button>
          ))}
        </div>
      )}
    </Modal>
  )
}
