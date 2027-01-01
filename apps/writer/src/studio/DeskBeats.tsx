import { type CSSProperties } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Dices,
  Fingerprint,
  GitBranch,
  Lock,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Plus,
  ScanEye,
  Settings2,
  Trash2,
  Volume2,
} from 'lucide-react'
import { Badge, Button, Select, Switch, TextArea } from '@laplace/ui'
import { beat, clock, pad, projection, type Beat, type Cut, type Moment, type Scene } from './story'
import { Icon } from './tools'
import { Vista } from './Vista'

export function DeskBeats({
  mode,
  pov,
  setPov,
  playing,
  setPlaying,
  narrate,
  setNarrate,
  voiceError,
  clearVoiceError,
  cut,
  scene,
  sceneIndex,
  moment,
  beatIndex,
  stage,
  room,
  variant,
  prior,
  next,
  selectBeat,
  jump,
  editBeat,
  insertBeat,
  moveBeat,
  onDeleteBeat,
  onEditScene,
  onRollCheck,
  onAddBeat,
  onTalk,
}: {
  mode: 'Write' | 'Rehearse' | 'Read'
  pov: string
  setPov: (pov: string) => void
  playing: boolean
  setPlaying: (v: boolean) => void
  narrate: boolean
  setNarrate: (v: boolean) => void
  voiceError: string
  clearVoiceError: () => void
  cut: Cut
  scene: Scene
  sceneIndex: number
  moment: Moment
  beatIndex: number
  stage: Moment[]
  room: Cut['cast']
  variant: number
  prior?: Moment
  next?: Moment
  selectBeat: (id: string) => void
  jump: (m: Moment) => void
  editBeat: (delta: Partial<Beat>, line?: Beat) => void
  insertBeat: (b: Beat) => void
  moveBeat: (delta: number) => void
  onDeleteBeat: () => void
  onEditScene: () => void
  onRollCheck: () => void
  onAddBeat: () => void
  onTalk: (actorId: string) => void
}) {
  const v = projection(moment, pov)

  return (
    <section className="writerStage">
      <div className="writerScroll">
        <div className="writerHero">
          <div className="writerHeroVista">
            <Vista variant={variant} />
          </div>
          <div className="writerHeroContent">
            <small>
              Scene {pad(sceneIndex + 1)} · {clock(scene.beats.reduce((t, x) => t + x.seconds, 0))}
            </small>
            <h1>{scene.title}</h1>
            <p>{scene.slug}</p>
          </div>
          <div className="writerHeroActions">
            <Icon title="Edit scene" onClick={onEditScene}>
              <Settings2 />
            </Icon>
          </div>
        </div>

        {mode === 'Write' ? (
          <div className="writerScript">
            <div className="row between">
              <div className="row">
                <Clapperboard size={15} />
                <small>{scene.beats.length} beats</small>
              </div>
              <div className="wrap">
                <Button type="button" size="sm" variant="ghost" icon={<Dices size={14} />} onClick={onRollCheck}>
                  Roll check
                </Button>
                <Button type="button" size="sm" variant="ghost" icon={<Mic size={14} />} onClick={() => onTalk('')}>
                  Narrator
                </Button>
              </div>
            </div>

            {stage.map((x) => {
              const line = x.beat
              const who = cut.cast.find((a) => a.id === line.actor)
              const chosen = x === moment
              const dialogue = line.kind === 'Dialogue' || line.kind === 'Lyric'
              const check = line.check
              return (
                <article
                  key={line.id}
                  className={chosen ? 'writerBeat writerBeatChosen' : 'writerBeat'}
                  onClick={() => selectBeat(line.id)}
                >
                  <span className="writerBeatNum">{pad(scene.beats.indexOf(line) + 1)}</span>
                  <div className="writerBeatBody">
                    <div className="beatTop">
                      <span
                        className="writerBeatActor"
                        style={{ '--lp-actor-color': who?.color ?? 'var(--lp-accent)' } as CSSProperties}
                      >
                        {dialogue
                          ? x.publicName
                          : check
                            ? check.title
                            : line.kind === 'Disguise'
                              ? (who?.name ?? '') + ' · Disguise'
                              : line.kind}
                      </span>
                      {dialogue && line.language && <Badge tone="neutral">{line.language}</Badge>}
                      {line.listeners !== null && <Lock size={13} />}
                      {x.linked && (
                        <span title={x.linked.category}>
                          <GitBranch size={13} />
                        </span>
                      )}
                      {line.inspiration && <Fingerprint size={13} />}
                      {x.issues.length > 0 && (
                        <Badge tone="contested" title={x.issues.join(' ')}>
                          Review
                        </Badge>
                      )}
                    </div>
                    {check ? (
                      <>
                        <p>{line.text}</p>
                        <small>
                          d20 · {check.die} + {check.modifier} vs {check.difficulty} ·{' '}
                          {check.die + check.modifier >= check.difficulty ? 'Success' : 'Failure'}
                        </small>
                      </>
                    ) : (
                      <TextArea
                        rows={Math.max(1, Math.min(6, Math.ceil((line.text.length || 1) / 72)))}
                        dir="auto"
                        aria-label={'Beat ' + (scene.beats.indexOf(line) + 1)}
                        value={line.text}
                        placeholder={line.kind === 'Disguise' ? 'Public name' : 'Start writing…'}
                        onFocus={() => selectBeat(line.id)}
                        onChange={(e) => editBeat({ text: e.target.value }, line)}
                      />
                    )}
                    {line.subtitle && <div className="writerBeatSubtitle">{line.subtitle}</div>}
                    {chosen &&
                      x.issues.map((issue) => (
                        <p className="warn" key={issue}>
                          {issue}
                        </p>
                      ))}
                  </div>
                  {chosen && (
                    <div className="writerBeatActions" onClick={(e) => e.stopPropagation()}>
                      <Icon title="Move up" disabled={beatIndex === 0} onClick={() => moveBeat(-1)}>
                        <ArrowUp />
                      </Icon>
                      <Icon
                        title="Move down"
                        disabled={beatIndex === scene.beats.length - 1}
                        onClick={() => moveBeat(1)}
                      >
                        <ArrowDown />
                      </Icon>
                      <Icon title="Delete beat" onClick={onDeleteBeat}>
                        <Trash2 />
                      </Icon>
                    </div>
                  )}
                </article>
              )
            })}

            <div>
              <Button type="button" size="sm" variant="secondary" icon={<Plus size={14} />} onClick={onAddBeat}>
                Insert after beat {beatIndex + 1}
              </Button>
            </div>
          </div>
        ) : (
          <div className="writerScript">
            <div className="row">
              <ScanEye size={16} />
              <Select
                aria-label="Perspective"
                value={pov}
                onChange={(e) => {
                  setPov(e.target.value)
                  setPlaying(false)
                }}
              >
                <option value="audience">Audience</option>
                <option value="director">Director</option>
                {cut.cast.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<MessageCircle size={14} />}
                onClick={() => onTalk(cut.cast.some((a) => a.id === pov) ? pov : '')}
              >
                Interview
              </Button>
            </div>
            {mode === 'Read' ? (
              <div className="stack">
                {stage.map((x) => {
                  const item = projection(x, pov)!
                  return (
                    <article
                      key={x.beat.id}
                      onClick={() => selectBeat(x.beat.id)}
                      className={x === moment ? 'writerBeat writerBeatChosen' : 'writerBeat'}
                    >
                      <span className="writerBeatNum">{pad(scene.beats.indexOf(x.beat) + 1)}</span>
                      <div className="writerBeatBody">
                        <small>{item.name}</small>
                        <p>{item.text}</p>
                      </div>
                    </article>
                  )
                })}
                {!stage.length && <p>No visible lines in this scene.</p>}
              </div>
            ) : (
              <div className="writerRehearse">
                <Switch
                  label="Read aloud on device"
                  checked={narrate}
                  onChange={(checked) => {
                    setNarrate(checked)
                    clearVoiceError()
                  }}
                />
                {voiceError && <p className="warn">{voiceError}</p>}
                <small>{v?.name ?? 'Outside this perspective'}</small>
                <h2>{v?.text || '…'}</h2>
                <div className="row">
                  <Icon title="Previous beat" disabled={!prior} onClick={() => prior && jump(prior)}>
                    <ChevronLeft />
                  </Icon>
                  <Button
                    type="button"
                    variant="primary"
                    icon={playing ? <Pause size={14} /> : <Play size={14} />}
                    onClick={() => setPlaying(!playing)}
                  >
                    {playing ? 'Pause' : 'Play'}
                  </Button>
                  <Icon title="Next beat" disabled={!next} onClick={() => next && jump(next)}>
                    <ChevronRight />
                  </Icon>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {mode === 'Write' && (
        <div className="writerToolbar">
          <Button type="button" size="sm" variant="primary" icon={<Plus size={14} />} onClick={onAddBeat}>
            Add beat
          </Button>
          <Button type="button" size="sm" variant="secondary" icon={<Clapperboard size={14} />} onClick={() => insertBeat(beat())}>
            Action
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={<MessageCircle size={14} />}
            onClick={() =>
              insertBeat(
                beat('', {
                  actor: room[0]?.id ?? '',
                  kind: 'Dialogue',
                  mode: 'Says',
                  language: room[0]?.languages[0] ?? '',
                }),
              )
            }
          >
            Dialogue
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            icon={<Volume2 size={14} />}
            onClick={() => insertBeat(beat('', { kind: 'Sound' }))}
          >
            Sound
          </Button>
        </div>
      )}
    </section>
  )
}
