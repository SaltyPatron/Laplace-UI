import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge, Button } from '@laplace/ui'
import { active, cloneCut } from './studio/story'
import { Production } from './studio/ProductionPanel'
import { World, Cuts } from './studio/Editors'
import { ClaimReview } from './studio/ClaimReview'
import { Export, Report } from './studio/Report'
import { Timeline } from './studio/Timeline'
import { Interview, Stage } from './studio/Interview'
import { Library } from './studio/LibraryPanel'
import { Showcase } from './studio/LibraryShowcase'
import { useWriter } from './WriterContext'

export function ProductionPage() {
  const navigate = useNavigate()
  const { story, cut, scene, beat, patch, selectBeat } = useWriter()
  return (
    <div className="writerWorkspace">
      <div className="writerPage">
        <header className="row between">
          <div>
            <small>{story.title} · Production Board</small>
            <h1>Takes, Direction, Changes, Audio & Ledger</h1>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => navigate('/writer')}>
            Back to Desk
          </Button>
        </header>
        <Production
          cut={cut}
          sceneId={scene.id}
          beatId={beat.id}
          save={patch}
          go={(id) => {
            selectBeat(id)
            navigate('/writer')
          }}
        />
      </div>
    </div>
  )
}

export function WorldPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const initialTab = new URLSearchParams(location.search).get('tab')
  const [tab, setTab] = useState<'world' | 'claims' | 'continuity'>(
    initialTab === 'claims' ? 'claims' : initialTab === 'continuity' ? 'continuity' : 'world',
  )
  const { story, cut, rows, moment, issues, patch, commitWorldFacts, jump } = useWriter()

  return (
    <div className="writerWorkspace">
      <div className="writerPage">
        <header className="row between">
          <div>
            <small>{story.title} · {cut.name}</small>
            <h1>World Book, Claim Analysis & Continuity</h1>
          </div>
          <div className="wrap">
            <Button
              type="button"
              size="sm"
              variant={tab === 'world' ? 'primary' : 'secondary'}
              onClick={() => setTab('world')}
            >
              World book ({cut.facts.length})
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'claims' ? 'primary' : 'secondary'}
              onClick={() => setTab('claims')}
            >
              Find claims
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tab === 'continuity' ? 'primary' : 'secondary'}
              onClick={() => setTab('continuity')}
            >
              Continuity{' '}
              <Badge tone={issues.length ? 'contested' : 'confirmed'}>{issues.length}</Badge>
            </Button>
          </div>
        </header>

        {tab === 'world' && (
          <World
            cut={cut}
            rows={rows}
            commit={commitWorldFacts}
            jump={(m) => {
              jump(m)
              navigate('/writer')
            }}
          />
        )}
        {tab === 'claims' && (
          <div className="writerCard">
            <ClaimReview
              languages={story.languages?.map((l) => l.name) ?? []}
              cut={cut}
              current={moment}
              commit={(data) => {
                patch(data)
                setTab('world')
              }}
            />
          </div>
        )}
        {tab === 'continuity' && (
          <div className="writerCard">
            <Report
              rows={rows}
              cut={cut}
              jump={(m) => {
                jump(m)
                navigate('/writer')
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

export function TimelinesPage() {
  const navigate = useNavigate()
  const { story, rows, publish, jump } = useWriter()
  return (
    <div className="writerWorkspace">
      <div className="writerPage">
        <header className="row between">
          <div>
            <small>{story.title} · Witnessed Provenance</small>
            <h1>Story Timelines, Sources & Laplace Editions</h1>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => navigate('/writer')}>
            Back to Desk
          </Button>
        </header>
        <Timeline
          story={story}
          select={(id) => {
            const row = rows.find((x) => x.beat.id === id)
            if (row) {
              jump(row)
              navigate('/writer')
            }
          }}
          change={(languages) => publish({ ...story, languages })}
        />
      </div>
    </div>
  )
}

export function StagePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { story, cut, moment, rows, guest, insertBeat } = useWriter()
  if (location.hash.length > 1) {
    return (
      <div className="writerWorkspace">
        <div className="writerPage">
          <Stage />
        </div>
      </div>
    )
  }
  return (
    <div className="writerWorkspace">
      <div className="writerPage">
        <header className="row between">
          <div>
            <small>{story.title} · {cut.name}</small>
            <h1>Cast Interview & Audience Stage</h1>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => navigate('/writer')}>
            Back to Desk
          </Button>
        </header>
        <Interview
          cut={cut}
          m={moment}
          all={rows}
          initial={guest || cut.cast[0]?.id || ''}
          insert={(b) => {
            insertBeat(b)
            navigate('/writer')
          }}
        />
      </div>
    </div>
  )
}

export function StudiosPage() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<'library' | 'cuts' | 'export' | 'overview'>('library')
  const { books, story, moment, openBook, removeBook, publish } = useWriter()
  return (
    <div className="writerWorkspace">
      <div className="writerPage">
        <header className="row between">
          <div>
            <small>Laplace Scriptwriter · Library & Transfers</small>
            <h1>Projects, Cuts, Backups & Export</h1>
          </div>
          <div className="wrap">
            {([
              ['library', 'Projects & Import'],
              ['cuts', 'Cuts & Fork'],
              ['export', 'Export & Backup'],
              ['overview', 'Overview'],
            ] as const).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={tab === key ? 'primary' : 'secondary'}
                onClick={() => setTab(key)}
              >
                {label}
              </Button>
            ))}
          </div>
        </header>
        {tab === 'library' && (
          <Library
            books={books}
            open={(s) => {
              openBook(s)
              navigate('/writer')
            }}
            remove={removeBook}
          />
        )}
        {tab === 'cuts' && (
          <div className="writerCard">
            <Cuts
              story={story}
              save={(s, name) => {
                if (name) {
                  const alt = cloneCut(active(s), name)
                  s = { ...s, active: alt.id, cuts: [...s.cuts, alt] }
                }
                publish(s)
                navigate('/writer')
              }}
            />
          </div>
        )}
        {tab === 'export' && (
          <div className="writerCard">
            <Export story={story} m={moment} />
          </div>
        )}
        {tab === 'overview' && <Showcase onOpenDesk={() => navigate('/writer')} />}
      </div>
    </div>
  )
}
