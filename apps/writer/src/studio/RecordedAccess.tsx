import { useState } from 'react'
import { Button, Select } from '@laplace/ui'
import { writerRequest } from '@writer-host'
import { HandleLink } from './tools'

type Entry = {
  cut: string
  scene: string
  beat: number
  occurrence: string
  person: string
  reader: string
  age: number | null
  medium: string | null
  reception: string
  words: string | null
  mode: string | null
  relation: string | null
  lifeStage: string | null
}

export function RecordedAccess({ project, witness }: { project: string; witness: string }) {
  const [rows, load] = useState<Entry[]>()
  const [who, select] = useState('')
  const [cut, choose] = useState('')
  const [busy, mark] = useState(false)
  const [error, fail] = useState('')
  async function read() {
    mark(true)
    fail('')
    try {
      const result = await writerRequest<Entry[]>('/perceptions/' + project + '/' + witness)
      load(result)
      choose(result[0]?.cut ?? '')
      select(result[0]?.person ?? '')
    } catch (e) {
      fail(String(e))
    } finally {
      mark(false)
    }
  }
  const scenes = rows?.filter((x) => x.cut === cut) ?? []
  const people = new Map(scenes.map((r) => [r.person, r.reader]))
  return (
    <div className="stack">
      {rows ? (
        <>
          <div className="row between">
            <strong>Experience in story time</strong>
            <Button size="sm" variant="ghost" onClick={() => load(undefined)}>
              Hide experience
            </Button>
          </div>
          {!rows.length ? (
            <p>No participants in this edition.</p>
          ) : (
            <>
              <p>
                Choose a performer to trace which lines reached them and what they could understand at the
                time. Open an event to inspect its recorded substrate evidence.
              </p>
              <div className="grid2">
                <label className="writerField">
                  <span>Recorded cut</span>
                  <Select
                    value={cut}
                    onChange={(e) => {
                      const next = e.target.value
                      const cast = rows.filter((x) => x.cut === next)
                      choose(next)
                      select(cast.find((x) => x.person === who)?.person ?? cast[0].person)
                    }}
                  >
                    {Array.from(new Set(rows.map((r) => r.cut))).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </label>
                <label className="writerField">
                  <span>Recorded performer</span>
                  <Select value={who} onChange={(e) => select(e.target.value)}>
                    {Array.from(people, ([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
              {scenes
                .filter((r) => r.person === who)
                .map((r, i) => (
                  <details className="writerSubCard" key={r.occurrence + who + i}>
                    <summary>
                      <small>
                        {r.scene} · beat {r.beat}
                        {r.age !== null ? ' · age ' + r.age : ''}
                      </small>{' '}
                      <strong>
                        {r.medium ?? 'Unknown medium'} · {r.reception}
                      </strong>
                    </summary>
                    <div className="stack">
                      {r.words && <p>{r.words}</p>}
                      {r.relation && (
                        <div className="row wrap">
                          <small>{r.mode} · linked statement</small>
                          <HandleLink id={r.relation} />
                        </div>
                      )}
                      <div className="row wrap">
                        <small>Occurrence</small>
                        <HandleLink id={r.occurrence} />
                        <small>Performer</small>
                        <HandleLink id={r.person} />
                        {r.lifeStage && (
                          <>
                            <small>Life stage</small>
                            <HandleLink id={r.lifeStage} />
                          </>
                        )}
                      </div>
                    </div>
                  </details>
                ))}
            </>
          )}
        </>
      ) : (
        <Button variant="secondary" size="sm" disabled={busy} onClick={read}>
          {busy ? 'Tracing access…' : 'Trace experience in Laplace'}
        </Button>
      )}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
    </div>
  )
}
