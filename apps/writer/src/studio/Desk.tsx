import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Check,
  ChevronDown,
  Dices,
  Download,
  GitBranch,
  Headphones,
  Pencil,
  Plus,
  Redo2,
  Undo2,
} from 'lucide-react'
import { Badge, Button } from '@laplace/ui'
import { actor, beat, pad, projection, scene as newScene, type Actor, type Scene } from './story'
import { Inspector } from './Inspector'
import { Icon, Portrait, say } from './tools'
import { DeskBeats } from './DeskBeats'
import { DeskFooter } from './DeskFooter'
import { DeskModals, type DeskModalKind } from './DeskModals'
import { useWriter } from '../WriterContext'

export default function Desk() {
  const navigate = useNavigate()
  const {
    books,
    story,
    cut,
    rows,
    moment,
    scene,
    beat: currentBeat,
    beatIndex,
    rowIndex,
    sceneIndex,
    issues,
    room,
    mode,
    setMode,
    pov,
    setPov,
    playing,
    setPlaying,
    saved,
    conflict,
    canUndo,
    canRedo,
    setGuest,
    selectBeat,
    jump,
    persist,
    publish,
    undo,
    patch,
    editBeat,
    insertBeat,
    moveBeat,
    removeBeat,
  } = useWriter()

  const [panel, setPanel] = useState<DeskModalKind>()
  const [editing, setEditing] = useState<Actor>()
  const [draftScene, setDraftScene] = useState<Scene>()
  const [narrate, setNarrate] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const [collapsed, setCollapsed] = useState(false)

  const visible = mode === 'Write' ? rows : rows.filter((x) => projection(x, pov))
  const stage = visible.filter((x) => x.scene === scene)
  const variant = (story.format === 'Screenplay' ? 1 : story.format === 'History' ? 2 : sceneIndex) % 3
  const prior = visible.filter((x) => rows.indexOf(x) < rowIndex).at(-1)
  const next = visible.find((x) => rows.indexOf(x) > rowIndex)

  const openModal = (p: DeskModalKind) => {
    setPlaying(false)
    setPanel(p)
  }

  function addPerson(a?: Actor) {
    setEditing(a ?? actor('', cut.cast.length))
    openModal('Performer')
  }

  function addScene(s?: Scene) {
    setDraftScene(s ?? newScene('', cut.cast.map((x) => x.id)))
    openModal('Scene')
  }

  function openTalk(actorId: string) {
    setGuest(actorId)
    navigate('/writer/stage')
  }

  function handleDeleteBeat() {
    if (currentBeat.check && !confirm('Remove this recorded check from the cut?')) return
    const reason = removeBeat()
    if (reason) alert(reason)
  }

  useEffect(() => {
    if (mode !== 'Rehearse' || !narrate || !playing) return
    const text = projection(moment, pov)?.text
    if (text && !say(text, '', 1)) setVoiceError('No device voice available.')
    return () => window.speechSynthesis?.cancel()
  }, [currentBeat, mode, pov, narrate, playing])

  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => {
      const following = visible.find((x) => rows.indexOf(x) > rowIndex)
      if (following) selectBeat(following.beat.id)
      else setPlaying(false)
    }, currentBeat.seconds * 1000)
    return () => clearTimeout(timer)
  }, [playing, currentBeat, mode, pov])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel) return
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'Enter' && mode === 'Write') {
          e.preventDefault()
          insertBeat(beat())
        }
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault()
          undo(e.shiftKey)
        }
        if (e.key.toLowerCase() === 's') {
          e.preventDefault()
          persist(books)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="writerDesk">
      <header className="writerRibbon">
        <div className="wrap">
          <Button type="button" size="sm" variant="secondary" onClick={() => navigate('/writer/studios')}>
            <strong>{story.title}</strong>
            <Badge tone="neutral">{story.format}</Badge>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            icon={<GitBranch size={14} />}
            onClick={() => openModal('Project & cuts')}
          >
            {cut.name}
            <ChevronDown size={13} />
          </Button>
          {issues.length > 0 && (
            <Button type="button" size="sm" variant="ghost" onClick={() => navigate('/writer/world')}>
              <Badge tone="contested">{issues.length} continuity flags</Badge>
            </Button>
          )}
        </div>

        <nav className="writerModeSwitch" aria-label="Desk mode">
          {(['Write', 'Rehearse', 'Read'] as const).map((x, i) => (
            <Button
              key={x}
              type="button"
              size="sm"
              variant={mode === x ? 'primary' : 'ghost'}
              aria-pressed={mode === x}
              icon={[<Pencil size={13} />, <Headphones size={13} />, <BookOpen size={13} />][i]}
              onClick={() => {
                setMode(x)
                setPlaying(false)
              }}
            >
              {x}
            </Button>
          ))}
        </nav>

        <div className="wrap">
          <span className={conflict || saved.includes('full') ? 'writerSaved warn' : 'writerSaved'}>
            <Check size={13} />
            {saved}
          </span>
          <Icon title="Undo" disabled={!canUndo} onClick={() => undo()}>
            <Undo2 />
          </Icon>
          <Icon title="Redo" disabled={!canRedo} onClick={() => undo(true)}>
            <Redo2 />
          </Icon>
          <Button type="button" size="sm" variant="secondary" icon={<Dices size={14} />} onClick={() => openModal('Record a check')}>
            Check
          </Button>
          <Button type="button" size="sm" variant="primary" icon={<Download size={14} />} onClick={() => openModal('Export')}>
            Export
          </Button>
        </div>
      </header>

      <div className={mode === 'Write' ? 'writerBody' : 'writerBody writerBodyPreview'}>
        <aside className="writerOutline" aria-label="Scenes and cast">
          <div className="row between">
            <small>Scenes · {pad(cut.scenes.length)}</small>
            <Icon title="Add scene" onClick={() => addScene()}>
              <Plus />
            </Icon>
          </div>
          <div className="writerOutlineList">
            {cut.scenes.map((s, i) => (
              <Button
                key={s.id}
                type="button"
                size="sm"
                variant="ghost"
                className={s === scene ? 'writerSceneBtn writerSceneBtnActive' : 'writerSceneBtn'}
                aria-pressed={s === scene}
                onClick={() => {
                  selectBeat(s.beats[0].id)
                  setPlaying(false)
                }}
                onDoubleClick={() => addScene(s)}
              >
                <span>{pad(i + 1)}</span>
                <strong className="grow">{s.title}</strong>
              </Button>
            ))}
          </div>

          <div className="rule" />

          <div className="row between">
            <small>Cast · {pad(cut.cast.length)}</small>
            <Icon title="Add performer" onClick={() => addPerson()}>
              <Plus />
            </Icon>
          </div>
          <div className="writerOutlineList">
            {cut.cast.map((a) => (
              <Button
                key={a.id}
                type="button"
                size="sm"
                variant="ghost"
                className="writerCastBtn"
                onClick={() => addPerson(a)}
              >
                <Portrait a={a} />
                <div className="writerCastMeta">
                  <strong>{a.name}</strong>
                  <span>{a.role || a.languages.join(' · ')}</span>
                </div>
              </Button>
            ))}
          </div>
        </aside>

        <DeskBeats
          mode={mode}
          pov={pov}
          setPov={setPov}
          playing={playing}
          setPlaying={setPlaying}
          narrate={narrate}
          setNarrate={setNarrate}
          voiceError={voiceError}
          clearVoiceError={() => setVoiceError('')}
          cut={cut}
          scene={scene}
          sceneIndex={sceneIndex}
          moment={moment}
          beatIndex={beatIndex}
          stage={stage}
          room={room}
          variant={variant}
          prior={prior}
          next={next}
          selectBeat={selectBeat}
          jump={jump}
          editBeat={editBeat}
          insertBeat={insertBeat}
          moveBeat={moveBeat}
          onDeleteBeat={handleDeleteBeat}
          onEditScene={() => addScene(scene)}
          onRollCheck={() => openModal('Record a check')}
          onAddBeat={() => openModal('Add beat')}
          onTalk={openTalk}
        />

        {mode === 'Write' && (
          <aside className="writerInspector" aria-label="Beat inspector">
            <Inspector
              languages={story.languages?.map((l) => l.name) ?? []}
              m={moment}
              cut={cut}
              all={rows}
              edit={editBeat}
              insert={insertBeat}
              findClaims={() => navigate('/writer/world?tab=claims')}
              world={() => navigate('/writer/world')}
              talk={openTalk}
            />
          </aside>
        )}
      </div>

      <DeskFooter
        collapsed={collapsed}
        toggleCollapsed={() => setCollapsed((v) => !v)}
        playing={playing}
        setPlaying={setPlaying}
        rows={rows}
        rowIndex={rowIndex}
        visible={visible}
        stage={stage}
        scene={scene}
        moment={moment}
        cut={cut}
        mode={mode}
        pov={pov}
        jump={jump}
      />

      <DeskModals
        panel={panel}
        close={() => setPanel(undefined)}
        story={story}
        cut={cut}
        scene={scene}
        moment={moment}
        rows={rows}
        room={room}
        beatIndex={beatIndex}
        editing={editing}
        draftScene={draftScene}
        publish={publish}
        patch={patch}
        selectBeat={selectBeat}
        insertBeat={insertBeat}
      />
    </div>
  )
}
