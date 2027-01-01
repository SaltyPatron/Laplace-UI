import { useState } from 'react'
import { Check, Download, Plus, Trash2, Upload } from 'lucide-react'
import { Button, FilePickerButton, Input, Select, TextArea } from '@laplace/ui'
import { StudioAccess, writerRequest } from '@writer-host'
import { strips } from './strips'
import { lifetime } from './lifetime'
import { caseFiles } from './caseFiles'
import { blank, formats, uid, type Story } from './story'
import { archive, borrowed, signal, air, encore } from './examples'
import { HandleLink, download, Icon } from './tools'
import { fromStudio } from './production'
import { editionGraph, exchange, languagesFor } from './edition'
import { validate } from './Library'

type Entry = { project: string; witness: string; root: string; title: string }

const EXAMPLES: Array<{ title: string; subtitle: string; create: () => Story }> = [
  { title: 'The Borrowed Name', subtitle: 'Campaign · a false identity', create: borrowed },
  { title: 'Last Transmission', subtitle: 'Screenplay · two languages', create: signal },
  { title: 'The Flood Register', subtitle: 'History · conflicting accounts', create: archive },
  { title: 'Nine Minutes Late', subtitle: 'Audio drama · a rumor on live radio', create: air },
  { title: 'After the Encore', subtitle: 'Music · a missing prop handoff', create: encore },
  { title: 'The Map Room', subtitle: 'Novel · ages 3, 8, 15 and 20', create: lifetime },
  { title: 'The Third Strip', subtitle: 'Novel · learning a code from experience', create: strips },
]

export function Library({
  books,
  open,
  remove,
}: {
  books: Story[]
  open: (s: Story) => void
  remove: (id: string) => void
}) {
  const [title, name] = useState('')
  const [format, pick] = useState<string>(formats[0])
  const [premise, write] = useState('')
  const [error, fail] = useState('')
  const [entries, list] = useState<Entry[]>()
  const [busy, wait] = useState('')

  async function load(entry?: Entry) {
    fail('')
    wait(entry ? 'Checking the recorded edition…' : 'Reading your witnesses…')
    try {
      if (!entry) {
        list(await writerRequest<Entry[]>('/library'))
        return
      }
      const story = validate(await writerRequest<Story>('/library/' + entry.project + '/' + entry.witness))
      story.id = entry.project
      const iso = await languagesFor(story)
      const matches = async (graph: ReturnType<typeof editionGraph>) => {
        const check = await exchange(graph, 'inspect')
        return (
          check.verified &&
          check.ids[graph.root] === entry.root &&
          check.editions.some((e) => e.witness === entry.witness && e.root === entry.root)
        )
      }
      const graph = editionGraph(story, iso)
      if (
        !(await matches(graph)) &&
        !(
          graph.cuts.some((c) => c.rows.some((r) => r.pending || r.beat.from)) &&
          (await matches(editionGraph(story, iso, true)))
        )
      )
        throw Error('The restored fields no longer reproduce this edition. Your drafts are unchanged.')
      if (books.some((b) => b.id === story.id)) story.id = uid()
      open(story)
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not read this edition.')
    } finally {
      wait('')
    }
  }

  async function handleFiles(files: FileList) {
    const file = files[0]
    if (!file) return
    fail('')
    try {
      if (file.size > 4000000) throw Error()
      const data = JSON.parse(await file.text())
      open(validate(data.schema === 'studio-project-v1' ? fromStudio(data) : data))
    } catch {
      fail('Choose a complete .story.json, .studio.json transfer, or .floor.json backup under 4 MB.')
    }
  }

  return (
    <div className="grid2">
      <section className="writerCard">
        <small>On this browser</small>
        {books.map((s, i) => (
          <div className="row" key={s.id}>
            <Button
              type="button"
              size="sm"
              variant={i === 0 ? 'primary' : 'secondary'}
              className="grow writerSceneBtn"
              onClick={() => open(s)}
            >
              {s.title} ({s.format} · {s.cuts.length} cut{s.cuts.length === 1 ? '' : 's'})
              {i === 0 && <Check size={13} />}
            </Button>
            <Icon
              title="Back up draft"
              onClick={() =>
                download(s.title + '.floor.json', JSON.stringify(s, null, 2), 'application/json')
              }
            >
              <Download />
            </Icon>
            <Icon
              disabled={!i}
              title="Remove draft"
              onClick={() => {
                if (confirm('Remove “' + s.title + '” from this browser?')) remove(s.id)
              }}
            >
              <Trash2 />
            </Icon>
          </div>
        ))}
        <div className="wrap">
          <FilePickerButton
            label="Import project JSON"
            icon={<Upload size={14} />}
            multiple={false}
            accept=".json"
            variant="secondary"
            onFiles={(files) => void handleFiles(files)}
          />
        </div>
        <p>Open a .floor.json backup, .studio.json transfer, or Under-Keel / Apollo .story.json flight log.</p>
        <div className="rule" />
        <small>Recorded in Laplace</small>
        <div className="wrap">
          <Button type="button" size="sm" variant="secondary" disabled={!!busy} onClick={() => void load()}>
            {entries ? 'Refresh editions' : 'Find my editions'}
          </Button>
        </div>
        {busy && <p role="status">{busy}</p>}
        {entries?.length === 0 && (
          <p>No recorded editions for this identity. Use Story timelines to record one.</p>
        )}
        {entries?.map((entry) => (
          <div key={entry.witness} className="writerSubCard">
            <div className="row between">
              <strong>{entry.title}</strong>
              <HandleLink id={entry.root} />
            </div>
            <div className="wrap">
              <Button type="button" size="sm" variant="secondary" disabled={!!busy} onClick={() => void load(entry)}>
                {books.some((b) => b.id === entry.project) ? 'Open separate copy' : 'Restore project'}
              </Button>
            </div>
          </div>
        ))}
        <StudioAccess books={books} open={open} fail={fail} />
        {error && (
          <p role="alert" className="warn">
            {error}
          </p>
        )}
      </section>
      <section className="writerCard">
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            open(blank(title.trim(), format, premise))
            name('')
            write('')
          }}
        >
          <small>New project</small>
          <label className="writerField">
            <span>Title</span>
            <Input
              required
              value={title}
              onChange={(e) => name(e.target.value)}
              placeholder="Untitled story"
            />
          </label>
          <label className="writerField">
            <span>Format</span>
            <Select value={format} onChange={(e) => pick(e.target.value)}>
              {formats.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </Select>
          </label>
          <label className="writerField">
            <span>Premise</span>
            <TextArea value={premise} onChange={(e) => write(e.target.value)} rows={2} />
          </label>
          <div>
            <Button type="submit" disabled={!title.trim()} variant="primary" icon={<Plus size={14} />}>
              Create project
            </Button>
          </div>
        </form>
        <div className="rule" />
        <small>Case files · Explore sources in Story timelines</small>
        {caseFiles.map(({ title: caseTitle, description, create }) => (
          <Button
            key={caseTitle}
            type="button"
            size="sm"
            variant="secondary"
            className="writerSceneBtn"
            onClick={() => open(create())}
          >
            {caseTitle} — {description}
          </Button>
        ))}
        <div className="rule" />
        <small>Start from an example</small>
        {EXAMPLES.map((ex) => (
          <Button
            key={ex.title}
            type="button"
            size="sm"
            variant="secondary"
            className="writerSceneBtn"
            onClick={() => open(ex.create())}
          >
            {ex.title} — {ex.subtitle}
          </Button>
        ))}
      </section>
    </div>
  )
}
