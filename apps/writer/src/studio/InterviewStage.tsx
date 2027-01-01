import { useEffect, useState } from 'react'
import { historyAt } from './perspective'
import { label, type Cut, type Moment, type Memory } from './story'
import { Vista } from './Vista'

export type StageCard = { name: string; question: string; answer: string }
export type InterviewPrompt = { question: string; answer: string; source: string; topics: string[] }

export const stageChannel = (id: string) => new BroadcastChannel('floor-' + id)

export function Stage() {
  const [card, show] = useState<StageCard>()
  useEffect(() => {
    const c = stageChannel(location.hash.slice(1))
    c.onmessage = (e) => show(e.data)
    c.postMessage('ready')
    const tell = () => c.postMessage('closed')
    window.addEventListener('pagehide', tell)
    return () => {
      window.removeEventListener('pagehide', tell)
      c.close()
    }
  }, [])
  return (
    <div className="writerStagePanel">
      <div className="writerHero">
        <div className="writerHeroVista">
          <Vista />
        </div>
        <div className="writerHeroContent">
          <small>Interview Stage · {card ? 'On stage' : 'Stand by'}</small>
          <h1>{card ? card.name : 'Audience Stage Display'}</h1>
          <p>
            {card
              ? card.question
              : 'Open from the Interview panel to send selected character responses here.'}
          </p>
        </div>
      </div>
      {card && (
        <div className="writerSubCard">
          <blockquote>{card.answer}</blockquote>
        </div>
      )}
    </div>
  )
}

function reply(m: Memory, a: string) {
  if (m.mode === 'Knows' && m.fact.answer && m.fact.known.length === 1) return m.fact.answer
  if (m.mode === 'Knows')
    return (m.denied ? 'I know this is false — ' : 'I know this — ') + label(m.fact) + '.'
  if (m.mode === 'Shows') return 'I remember this. ' + m.quote
  if (m.source === a) return m.quote
  return m.route && m.route !== 'Speech'
    ? m.source + ' · ' + m.route + ' — ' + m.quote
    : m.source + ' said, “' + m.quote + '”'
}

export function buildInterviewPrompts(cut: Cut, m: Moment, all: Moment[], id: string): {
  history: Moment[]
  prompts: InterviewPrompt[]
} {
  const a = cut.cast.find((x) => x.id === id)
  const history = a ? historyAt(all, m) : all.slice(0, all.indexOf(m) + 1)
  const memories = m.memory.get(id) ?? []

  const prompts: InterviewPrompt[] = memories.map((x) => ({
    topics: [x.fact.subject, x.fact.target],
    question: x.fact.question || 'What do you remember about ' + x.fact.target + '?',
    answer: reply(x, a!.name),
    source:
      [x.source, x.route].filter(Boolean).join(' · ') +
      ' · ' +
      (x.denied ? 'Negative account' : x.mode) +
      ' · ' +
      label(x.fact),
  }))

  for (const x of history) {
    const view = x.views.get(id)
    if (
      (a && x.pending) ||
      (!x.beat.text && !x.beat.signal) ||
      x.beat.kind === 'Note' ||
      x.beat.kind === 'Thought' ||
      (a && !view?.perceived)
    )
      continue
    if (a && view?.reading) {
      const r = view.reading
      const sources = Array.from(new Set(r.parts.flat().map((p) => p.lesson))).map((lesson) => {
        const l = history.find((y) => y.beat.id === lesson)!
        return l.scene.title + ' · beat ' + (l.scene.beats.indexOf(l.beat) + 1)
      })
      prompts.push({
        question:
          'What did the signs mean in ' +
          x.scene.title +
          ', beat ' +
          (x.scene.beats.indexOf(x.beat) + 1) +
          '?',
        answer:
          r.meaning ??
          (r.state === 'Conflict'
            ? 'I have conflicting meanings for these signs.'
            : 'I can’t read the full message.'),
        topics: r.meaning ? r.parts.map((p) => p[0].term) : [],
        source: [x.beat.signal!.system, r.state, ...sources].join(' · '),
      })
      continue
    }
    const person = a ? view!.name : x.publicName
    const spoken = x.beat.kind === 'Dialogue' && (!x.beat.route || x.beat.route === 'Speech')
    const answer =
      a && !view!.understands
        ? view!.route === 'Speech'
          ? 'I heard ' + person + ' speaking, but I couldn’t understand the words.'
          : 'I noticed the message but could not understand it.'
        : spoken && x.beat.actor !== id
          ? person + ' said, “' + x.beat.text + '”'
          : x.beat.text
    prompts.push({
      topics: [...(x.beat.check ? [x.beat.check.title] : []), ...(spoken ? [person] : [])],
      question:
        'Remember ' +
        (spoken ? person + ' speaking' : 'what happened') +
        ' in scene ' +
        (cut.scenes.indexOf(x.scene) + 1) +
        ', beat ' +
        (x.scene.beats.indexOf(x.beat) + 1) +
        '?',
      answer,
      source:
        x.scene.title +
        ' · ' +
        (x.beat.route ?? x.beat.kind) +
        (x.beat.check ? ' · d20 ' + x.beat.check.die : ''),
    })
  }

  return { history, prompts }
}
