import { useState } from 'react'
import { Download, Printer, Copy, Network, AlertTriangle } from 'lucide-react'
import { Button, Select, Switch } from '@laplace/ui'
import { writerRequest } from '@writer-host'
import { active, label, manuscript, type Story, type Cut, type Moment } from './story'
import { AccountTrail } from './AccountTrail'
import { fileTypes, productionExport } from './exports'
import { HandleLink, download } from './tools'

export function Export({ story, m }: { story: Story; m: Moment }) {
  const c = active(story)
  const [pov, see] = useState('audience')
  const [through, until] = useState(false)
  const [format, pick] = useState(
    story.format === 'Screenplay' ? 'Fountain' : story.format === 'Novel' ? 'Prose' : 'Markdown',
  )
  const [copy, copied] = useState('Copy')
  const stop = through ? m.beat.id : undefined
  const text = ['Final Draft', 'ChordPro', 'Cue sheet', 'Spotting sheet'].includes(format)
    ? productionExport(story, pov, format, stop)
    : manuscript(c, pov, format, stop)
  const ext = fileTypes[format]
  return (
    <div className="stack">
      <div className="grid2">
        <label className="writerField">
          <span>Perspective</span>
          <Select
            value={pov}
            onChange={(e) => {
              see(e.target.value)
              if (format === 'Spotting sheet') pick('Cue sheet')
              until(e.target.value !== 'director' && e.target.value !== 'audience')
            }}
          >
            <option value="audience">Audience · subtitled</option>
            <option value="director">Director · all notes</option>
            {c.cast.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · handout
              </option>
            ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Output</span>
          <Select
            value={format}
            onChange={(e) => {
              pick(e.target.value)
              if (e.target.value === 'Spotting sheet') until(false)
            }}
          >
            {Object.keys(fileTypes)
              .filter((x) => x !== 'Spotting sheet' || pov === 'director')
              .map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
          </Select>
        </label>
      </div>
      <Switch
        label="Stop at the selected beat"
        disabled={format === 'Spotting sheet'}
        checked={through}
        onChange={until}
      />
      <p>
        {pov === 'director'
          ? 'Includes private lines, disguises and notes.'
          : pov === 'audience'
            ? 'Public beats only. Subtitles replace the original lines.'
            : 'Only accessible events. Unfamiliar messages are masked. A cutoff follows the character’s story time.'}
      </p>
      <pre className="writerPre">
        {text ||
          (format === 'Spotting sheet'
            ? 'Add cues under Production → Audio.'
            : 'No visible lines at this point.')}
      </pre>
      <div className="wrap">
        <Button
          type="button"
          variant="primary"
          disabled={!text}
          icon={<Download size={14} />}
          onClick={() => download((pov === 'director' ? story.title : 'Reading') + '.' + ext, text)}
        >
          Download {ext}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={!text}
          icon={<Copy size={14} />}
          onClick={() =>
            navigator.clipboard
              .writeText(text)
              .then(() => copied('Copied'))
              .catch(() => copied('Clipboard unavailable'))
          }
        >
          {copy}
        </Button>
        <Button type="button" variant="secondary" disabled={!text} icon={<Printer size={14} />} onClick={() => window.print()}>
          Print / PDF
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            download(story.title + '.floor.json', JSON.stringify(story, null, 2), 'application/json')
          }
        >
          Back up project · all cuts and secrets
        </Button>
      </div>
    </div>
  )
}

export function report(rows: Moment[]) {
  return rows
    .map((m, i) => {
      const b = m.beat
      const roll = b.check
      return [
        i + 1 + '. ' + m.scene.title + ' / ' + m.publicName + ' · ' + b.kind,
        b.text,
        roll
          ? roll.title +
            ' · d20 ' +
            roll.die +
            ' + ' +
            roll.modifier +
            ' vs ' +
            roll.difficulty +
            ' · ' +
            roll.when
          : '',
        m.linked ? b.mode + ' · ' + label(m.linked) + ' · ' + m.linked.truth + ' · ' + m.linked.source : '',
        m.pending ? 'Held for review · ' + m.pending : '',
        m.source && !m.pending
          ? 'Retold from ' +
            m.source.source +
            ' · ' +
            m.source.quote +
            ' · original beat ' +
            (rows.findIndex((x) => x.beat.id === m.source?.root) + 1)
          : '',
        b.check ? 'Success · ' + b.check.success + ' / Failure · ' + b.check.failure : '',
        Array.from(m.views.values())
          .filter((v) => v.perceived)
          .map((v) => v.listener + ' (' + v.route + ' · ' + v.status + ')')
          .join(', '),
        b.inspiration ? 'Research · ' + b.inspiration.claim + ' · ' + b.inspiration.sources : '',
        ...m.issues.map((x) => '! ' + x),
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n\n')
}

type Tree = string | Tree[]
export function manuscriptTree(c: Cut, rows: Moment[]): Tree[] {
  return c.scenes.map((s) =>
    rows
      .filter((m) => m.scene === s)
      .map((m) => {
        const b = m.beat
        const parts: Tree[] = [b.kind]
        if (s.year !== undefined) parts.push(['story year', String(s.year)])
        if (b.route) parts.push(['delivery', b.route])
        if (b.actor) parts.push([c.cast.find((a) => a.id === b.actor)!.name, m.publicName])
        if (b.language) parts.push(['language', b.language])
        if (b.text) parts.push(['text', b.text])
        if (b.subtitle) parts.push(['subtitle', b.subtitle])
        if (m.linked && !m.pending)
          parts.push([b.mode, [m.linked.subject, m.linked.predicate, m.linked.target]])
        if (b.check)
          parts.push([
            'check',
            b.check.title,
            b.check.person,
            b.check.when,
            String(b.check.die),
            String(b.check.modifier),
            String(b.check.difficulty),
            b.check.success,
            b.check.failure,
          ])
        return parts
      }),
  )
}

type TreeId = { id: string; children: TreeId[] }
export function Report({ rows, cut, jump }: { rows: Moment[]; cut: Cut; jump: (m: Moment) => void }) {
  const issues = rows.filter((x) => x.issues.length)
  const [tree, set] = useState<TreeId>()
  const [status, show] = useState('')
  async function compute() {
    show('Composing…')
    try {
      set(
        await writerRequest<TreeId>('/tree', {
          method: 'POST',
          body: JSON.stringify(manuscriptTree(cut, rows)),
        }),
      )
      show('')
    } catch (e) {
      show(String(e))
    }
  }
  return (
    <div className="stack">
      <h3>
        {issues.length
          ? issues.length + (issues.length === 1 ? ' beat' : ' beats') + ' to review'
          : 'No continuity flags'}
      </h3>
      <p>
        Checks declared languages, scene attendance, sources of retellings and linked prerequisites. Dialogue
        can still contain a deliberate lie.
      </p>
      {issues.map((m) => (
        <Button
          key={m.beat.id}
          type="button"
          size="sm"
          variant="secondary"
          icon={<AlertTriangle size={14} />}
          onClick={() => jump(m)}
        >
          {m.scene.title} · {m.publicName} — {m.issues.join(' ')}
        </Button>
      ))}
      <AccountTrail cut={cut} rows={rows} jump={jump} />
      {!!cut.production?.reviews?.length && (
        <details className="writerSubCard">
          <summary>Studio review history · {cut.production.reviews.length}</summary>
          <p>These findings describe the imported draft. Recheck them after editing or switching takes.</p>
          {cut.production.reviews.map((r) => {
            const row = rows.find((x) =>
              r.sessionTurnId ? x.beat.id === r.sessionTurnId : x.scene.id === r.sceneSessionId,
            )
            return (
              <section key={r.id} className="writerSubCard">
                <small>
                  {r.ruleKey} · {r.severity} · {r.isDismissed ? 'Dismissed in Studio' : 'Open in Studio'}
                </small>
                <strong>{r.title}</strong>
                <p>{r.explanation}</p>
                {r.suggestedFix && <p>{r.suggestedFix}</p>}
                {row && (
                  <Button type="button" size="sm" variant="ghost" onClick={() => jump(row)}>
                    Go to {row.scene.title}
                  </Button>
                )}
              </section>
            )
          })}
        </details>
      )}
      <div className="wrap">
        <Button
          type="button"
          variant="secondary"
          icon={<Download size={14} />}
          onClick={() => download('Director continuity.txt', report(rows))}
        >
          Continuity report · private
        </Button>
      </div>
      <div className="rule" />
      <h3>Manuscript identity</h3>
      <p>
        Laplace composes the ordered beats into scenes, then the cut. Includes speech, speaker, alias,
        subtitle, linked claims and rolls. Excludes scene titles, permissions, timing and off-page lore.
      </p>
      <div className="wrap">
        <Button type="button" variant="primary" icon={<Network size={14} />} onClick={compute}>
          Compute with Laplace
        </Button>
      </div>
      {status && <p role="status">{status}</p>}
      {tree && (
        <div className="writerSubCard">
          <div className="wrap">
            <small>{cut.name}</small>
            <HandleLink id={tree.id} />
          </div>
          {tree.children.map((s, i) => (
            <details key={i} className="writerSubCard">
              <summary>{cut.scenes[i].title}</summary>
              <HandleLink id={s.id} />
              {s.children.map((b, j) => (
                <div key={j} className="wrap">
                  <p>
                    {j + 1}. {cut.scenes[i].beats[j].text.slice(0, 60)}
                  </p>
                  <HandleLink id={b.id} />
                </div>
              ))}
            </details>
          ))}
        </div>
      )}
    </div>
  )
}
