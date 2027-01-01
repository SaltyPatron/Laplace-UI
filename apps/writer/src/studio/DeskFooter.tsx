import { type CSSProperties } from 'react'
import { ChevronDown, Pause, Play, SkipBack } from 'lucide-react'
import { Button } from '@laplace/ui'
import { clock, projection, type Cut, type Moment, type Scene } from './story'
import { Icon } from './tools'

export function DeskFooter({
  collapsed,
  toggleCollapsed,
  playing,
  setPlaying,
  rows,
  rowIndex,
  visible,
  stage,
  scene,
  moment,
  cut,
  mode,
  pov,
  jump,
}: {
  collapsed: boolean
  toggleCollapsed: () => void
  playing: boolean
  setPlaying: (v: boolean) => void
  rows: Moment[]
  rowIndex: number
  visible: Moment[]
  stage: Moment[]
  scene: Scene
  moment: Moment
  cut: Cut
  mode: 'Write' | 'Rehearse' | 'Read'
  pov: string
  jump: (m: Moment) => void
}) {
  return (
    <footer className="writerFooter">
      <div className="row between">
        <div className="row">
          <Icon
            title="Return to start"
            onClick={() => {
              setPlaying(false)
              if (visible[0]) jump(visible[0])
            }}
          >
            <SkipBack />
          </Icon>
          <Icon title={playing ? 'Pause timeline' : 'Play timeline'} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
          </Icon>
          <strong>{clock(rows.slice(0, rowIndex).reduce((t, x) => t + x.beat.seconds, 0))}</strong>
          <span>/ {clock(rows.reduce((t, x) => t + x.beat.seconds, 0))}</span>
          <small>Scene timeline</small>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={toggleCollapsed}>
          {collapsed ? 'Show tracks' : 'Hide tracks'}
          <ChevronDown size={14} />
        </Button>
      </div>
      {!collapsed && (
        <div className="writerTracks">
          {(['Action', 'Dialogue', 'Sound'] as const).map((k, i) => (
            <div className="writerTrackRow" key={k}>
              <small>{k}</small>
              <div className="writerTrackClips">
                {stage.map((x) => {
                  const activeClip =
                    i === 1
                      ? x.beat.kind === 'Dialogue'
                      : i === 2
                        ? x.beat.kind === 'Sound'
                        : !['Dialogue', 'Sound'].includes(x.beat.kind)
                  const accent =
                    i === 1
                      ? (cut.cast.find((a) => a.id === x.beat.actor)?.color ?? 'var(--lp-accent)')
                      : i === 0
                        ? 'var(--lp-modality-world)'
                        : 'var(--lp-modality-media)'
                  const clipLabel = mode === 'Write' ? x.publicName : projection(x, pov)?.name
                  const cls =
                    'writerTrackClip' +
                    (activeClip ? ' writerTrackClipActive' : '') +
                    (x === moment ? ' writerTrackClipAt' : '')
                  return (
                    <Button
                      key={x.beat.id}
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={k + ' track beat ' + (scene.beats.indexOf(x.beat) + 1)}
                      className={cls}
                      style={{ '--lp-beat-flex': x.beat.seconds, '--lp-clip-accent': accent } as CSSProperties}
                      onClick={() => jump(x)}
                    >
                      {activeClip ? (i === 1 ? clipLabel : i === 2 ? 'Audio' : x.beat.kind) : '·'}
                    </Button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </footer>
  )
}
