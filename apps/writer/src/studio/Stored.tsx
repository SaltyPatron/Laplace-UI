import { useState } from 'react'
import { Button, Input } from '@laplace/ui'
import { writerRequest } from '@writer-host'
import { download, HandleLink } from './tools'

type Exchange = {
  cut: string
  id: string
  lines: {
    id: string
    text: string
    speaker: string | null
    language: string | null
    account: string | null
    source: string | null
    context: string | null
  }[]
}

export function Stored({ project, witness }: { project: string; witness: string }) {
  const [lines, load] = useState<Exchange[]>()
  const [status, show] = useState('')
  const [filter, find] = useState('')
  async function read() {
    show('Reading from Laplace…')
    try {
      const result = await writerRequest<Exchange[]>('/conversations/' + project + '/' + witness)
      load(result)
      show(result.length ? '' : 'This edition contains no dialogue.')
    } catch (e) {
      show(String(e))
    }
  }
  return (
    <div className="stack">
      {lines?.length ? (
        <>
          <div className="row between">
            <strong>Recorded conversation history</strong>
            <div className="row">
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  download('Dialogue-' + witness + '.json', JSON.stringify(lines, null, 2), 'application/json')
                }
              >
                Download JSON
              </Button>
              <Button size="sm" variant="ghost" onClick={() => load(undefined)}>
                Hide history
              </Button>
            </div>
          </div>
          <label className="writerField">
            <span>Search recorded dialogue</span>
            <Input value={filter} onChange={(e) => find(e.target.value)} />
          </label>
          {lines.map((c, i) => {
            const rows = c.lines.filter((l) =>
              [l.speaker, l.text, l.language, l.id].some((v) =>
                v?.toLocaleLowerCase().includes(filter.toLocaleLowerCase()),
              ),
            )
            if (!rows.length) return null
            return (
              <div className="writerSubCard" key={i}>
                <div className="row between">
                  <small>{c.cut}</small>
                  <HandleLink id={c.id} />
                </div>
                {rows.map((l, j) => (
                  <details key={j} className="writerCard">
                    <summary>
                      <strong>{l.speaker ?? 'No speaker'}</strong> · {l.text}
                    </summary>
                    <div className="stack">
                      <p>
                        {l.language} {l.account}
                      </p>
                      <div className="row wrap">
                        <HandleLink id={l.id} />
                        {l.source && (
                          <>
                            <small>Cites</small>
                            <HandleLink id={l.source} />
                          </>
                        )}
                        {l.context && (
                          <>
                            <small>Attested in</small>
                            <HandleLink id={l.context} />
                          </>
                        )}
                      </div>
                    </div>
                  </details>
                ))}
              </div>
            )
          })}
        </>
      ) : (
        <Button variant="secondary" size="sm" onClick={read}>
          Read dialogue from Laplace
        </Button>
      )}
      {status && <p>{status}</p>}
    </div>
  )
}
