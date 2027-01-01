import { useEffect, useState } from 'react'
import { Mic, MonitorPlay, Send, Volume2, Square, Plus } from 'lucide-react'
import { Button, Input, Select } from '@laplace/ui'
import { writerRequest, stagePath } from '@writer-host'
import { ageAt, ability } from './perspective'
import { beat, type Cut, type Moment, type Beat } from './story'
import { HandleLink, say, Icon } from './tools'
import {
  Stage,
  buildInterviewPrompts,
  stageChannel,
  type InterviewPrompt,
  type StageCard,
} from './InterviewStage'

export { Stage }

type Turn = StageCard & { source: string; cues: { text: string; id: string }[] }

export function Interview({
  cut,
  m,
  all,
  initial,
  insert,
}: {
  cut: Cut
  m: Moment
  all: Moment[]
  initial: string
  insert: (b: Beat) => void
}) {
  const [id, choose] = useState(initial)
  const [q, ask] = useState('')
  const [turns, set] = useState<Turn[]>([])
  const [voice, pick] = useState('')
  const [rate, speed] = useState(1)
  const [notice, notify] = useState('')
  const [live, connect] = useState<BroadcastChannel>()
  const [ready, mark] = useState(false)
  const [screenClosed, closed] = useState(false)
  const [pending, busy] = useState(false)
  const [voices, load] = useState<SpeechSynthesisVoice[]>([])

  useEffect(() => {
    const s = window.speechSynthesis
    const refresh = () => load(s?.getVoices().filter((v) => v.localService) ?? [])
    refresh()
    s?.addEventListener('voiceschanged', refresh)
    return () => {
      s?.removeEventListener('voiceschanged', refresh)
      s?.cancel()
    }
  }, [])
  useEffect(
    () => () => {
      live?.postMessage(null)
      live?.close()
    },
    [live],
  )

  const a = cut.cast.find((x) => x.id === id)
  const { history, prompts } = buildInterviewPrompts(cut, m, all, id)
  const age = a ? ageAt(a, m.scene) : undefined
  const publicName = a
    ? (history.filter((x) => x.beat.actor === id).at(-1)?.publicName ?? a.name)
    : 'Narrator'

  const fallback = a ? 'I don’t have an account of that.' : 'That isn’t established in this cut.'

  async function answer(question: string, specific?: InterviewPrompt) {
    const query = question.trim()
    if (!query) return
    const exact = prompts.filter(
      (p) => p.question.localeCompare(query, undefined, { sensitivity: 'base' }) === 0,
    )
    let hits = specific
      ? [specific]
      : exact.length
        ? exact
        : prompts.filter((p) => p.answer.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    let cues: { text: string; id: string }[] = []
    if (!hits.length) {
      const topics = Array.from(new Set(prompts.flatMap((p) => p.topics)))
      if (topics.length) {
        busy(true)
        try {
          const related = await writerRequest<{ text: string; id: string }[]>('/recall', {
            method: 'POST',
            body: JSON.stringify({ question: query, topics }),
          })
          hits = prompts.filter((p) => p.topics.some((t) => related.some((r) => r.text === t)))
          cues = related
        } catch {
          notify('Laplace topic search unavailable. You can still choose a memory.')
        } finally {
          busy(false)
        }
      }
    }
    const unique = Array.from(new Set(hits.map((p) => p.answer)))
    set([
      {
        name: publicName,
        question: query,
        cues,
        answer: unique.join('\n') || fallback,
        source: hits.map((p) => p.source).join(' · ') || 'No matching recollection',
      },
      ...turns,
    ])
    ask('')
  }

  function openStage() {
    const key = crypto.randomUUID()
    const bus = stageChannel(key)
    bus.onmessage = (e) => {
      if (e.data === 'ready') mark(true)
      if (e.data === 'closed') {
        mark(false)
        closed(true)
      }
    }
    closed(false)
    mark(false)
    connect(bus)
    window.open(stagePath + '#' + key, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="grid2">
      <section className="writerCard">
        <label className="writerField">
          <span>Interview at this beat</span>
          <Select
            disabled={pending}
            value={id}
            onChange={(e) => {
              choose(e.target.value)
              set([])
              ask('')
              window.speechSynthesis?.cancel()
            }}
          >
            <option value="">Narrator / GM</option>
            {cut.cast.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        </label>
        <p>
          {a
            ? a.voice || 'Recall is limited to this character’s experiences.'
            : 'Narrator can recall every played event, including private checks. Review before sharing.'}
        </p>
        <label className="writerField">
          <span>Device voice</span>
          <Select value={voice} onChange={(e) => pick(e.target.value)}>
            <option value="">System default</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Speed · {rate}×</span>
          <Input
            type="range"
            value={rate}
            min=".65"
            max="1.5"
            step=".05"
            onChange={(e) => speed(+e.target.value)}
          />
        </label>
        <div className="wrap">
          <Button type="button" variant="secondary" icon={<MonitorPlay size={14} />} onClick={openStage}>
            Open audience window
          </Button>
          {live && (
            <Button type="button" size="sm" variant="ghost" onClick={() => live.postMessage(null)}>
              Clear audience window
            </Button>
          )}
        </div>
        <p>
          {screenClosed
            ? 'Audience window closed.'
            : live && !ready
              ? 'Waiting for audience window…'
              : 'Only lines you send appear on the audience screen.'}
        </p>
        {notice && <p role="alert">{notice}</p>}
      </section>
      <section className="writerCard">
        <small>
          {m.scene.title} · through beat {m.scene.beats.indexOf(m.beat) + 1}
        </small>
        <h2>
          {publicName}
          {age !== undefined && age >= 0 ? ' · age ' + age : ''}
        </h2>
        {a && !ability(a, m.scene) && <p className="warn">No life stage is available at this point.</p>}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            answer(q)
          }}
        >
          <Input
            className="grow"
            maxLength={512}
            disabled={pending}
            value={q}
            onChange={(e) => ask(e.target.value)}
            aria-label="Ask a question"
            placeholder="Ask a saved question or search a phrase"
          />
          <Button type="submit" variant="primary" disabled={pending} aria-label="Ask" icon={<Send size={14} />} />
        </form>
        <p>
          Ask a saved question, quote a line, or mention a topic such as Elvish. Topic search sends the
          question and available topic labels to Laplace.
        </p>
        {turns.map((t, i) => (
          <div className="writerSubCard" key={turns.length - i}>
            <small>{t.question}</small>
            {t.cues.length > 0 && (
              <div className="wrap">
                <small>Related memories</small>
                {t.cues.map((c) => (
                  <HandleLink key={c.id} id={c.id} label={c.text} />
                ))}
              </div>
            )}
            <h3>{t.answer}</h3>
            <p>{t.source}</p>
            <div className="wrap">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                icon={<Volume2 size={14} />}
                onClick={() =>
                  notify(say(t.answer, voice, rate) ? '' : 'No local speech voice available on this device.')
                }
              >
                Listen
              </Button>
              <Icon title="Stop voice" onClick={() => window.speechSynthesis?.cancel()}>
                <Square />
              </Icon>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                icon={<Mic size={14} />}
                disabled={!ready}
                onClick={() =>
                  live?.postMessage({
                    name: t.name,
                    question: t.cues.length ? 'From memory' : t.question,
                    answer: t.answer,
                  })
                }
              >
                Send to stage
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                icon={<Plus size={14} />}
                onClick={() =>
                  insert(
                    beat(t.answer, {
                      kind: a ? 'Dialogue' : 'Action',
                      actor: id,
                      mode: a ? 'Says' : 'Shows',
                      language: a?.languages[0] ?? '',
                      listeners: [],
                    }),
                  )
                }
              >
                Insert privately
              </Button>
            </div>
          </div>
        ))}
        <small>Available memories · {prompts.length}</small>
        <div className="stack">
          {prompts.map((p, i) => (
            <Button
              key={i}
              type="button"
              size="sm"
              variant="secondary"
              disabled={pending}
              onClick={() => answer(p.question, p)}
            >
              {p.question} ({p.source})
            </Button>
          ))}
        </div>
      </section>
    </div>
  )
}
