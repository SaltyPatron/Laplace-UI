import { checkLife, routes, methods } from './perspective'
import { validGrammar } from './predications'
import { validSignal } from './signals'
import { active, kinds, sourceKinds, sourceUrl, uid, type Story } from './story'
import { borrowed } from './examples'
import { allBeats, checkProduction } from './production'

// Keep readLibrary and validate free of UI/CSS imports so external tools and
// Space-Mechanic writer-readback tests can bundle validation directly.
export const readLibrary = (bookKey: string): Story[] => {
  const saved = localStorage.getItem(bookKey)
  if (!saved) return [borrowed()]
  const books: Story[] = JSON.parse(saved)
  if (!Array.isArray(books) || !books.length) throw Error('Local project index cannot be read.')
  for (const item of books) validate(item)
  return books
}

export function validate(s: Story): Story {
  const str = (x: unknown) => typeof x === 'string'
  const ids = (xs: { id: string }[]) =>
    xs.every((x) => str(x.id) && x.id) && new Set(xs.map((x) => x.id)).size === xs.length
  if (!s || s.version !== 1 || !active(s) || !ids(s.cuts) || ![s.title, s.format, s.premise].every(str))
    throw Error()
  if (
    s.languages &&
    (!Array.isArray(s.languages) ||
      s.languages.some((l) => !str(l.code) || !str(l.name) || !l.code.trim() || !l.name.trim()) ||
      new Set(s.languages.map((l) => l.name)).size !== s.languages.length)
  )
    throw Error()
  for (const c of s.cuts) {
    checkProduction(c)
    const cast = new Set(c.cast.map((a) => a.id))
    const people = (a: string[]) => Array.isArray(a) && a.every((x) => cast.has(x))
    if (
      !str(c.name) ||
      !c.scenes.length ||
      !ids(c.scenes) ||
      !ids(c.cast) ||
      !ids(c.facts) ||
      !ids(c.scenes.flatMap(allBeats))
    )
      throw Error()
    for (const a of c.cast)
      if (
        ![a.name, a.bio, a.role, a.voice, a.color].every(str) ||
        !/^#[a-f0-9]{6}$/i.test(a.color) ||
        !Array.isArray(a.languages) ||
        !a.languages.every(str)
      )
        throw Error()
    for (const a of c.cast) checkLife(a)
    for (const f of c.facts)
      if (
        (f.since !== undefined && !Number.isSafeInteger(f.since)) ||
        ![
          f.subject,
          f.predicate,
          f.target,
          f.source,
          f.category,
          f.truth,
          f.answer ?? '',
          f.question ?? '',
        ].every(str) ||
        !people(f.known) ||
        !['Open', 'True', 'False'].includes(f.truth) ||
        (f.citation !== undefined &&
          (!f.citation ||
            !sourceKinds.includes(f.citation.kind) ||
            ![f.citation.url, f.citation.excerpt, f.citation.locator].every(str) ||
            (f.citation.url !== '' && !sourceUrl(f.citation.url)) ||
            (f.citation.kind === 'Question' && (f.truth !== 'Open' || f.known.length > 0))))
      )
        throw Error()
    for (const sc of c.scenes) {
      if (
        (sc.year !== undefined && !Number.isSafeInteger(sc.year)) ||
        !sc.beats.length ||
        !people(sc.cast) ||
        ![sc.title, sc.slug].every(str)
      )
        throw Error()
      for (const b of allBeats(sc)) {
        if (
          !validSignal(b) ||
          !validGrammar(b.grammar) ||
          (b.grammar !== undefined && (!b.fact || !b.text.includes(b.grammar.passage))) ||
          (b.route !== undefined &&
            (!routes.includes(b.route) ||
              ((b.kind === 'Dialogue' || b.kind === 'Lyric') && !methods.some((x) => x === b.route)))) ||
          ![b.text, b.kind, b.fact, b.mode, b.actor, b.language, b.subtitle, b.requires, b.from, b.cue].every(
            str,
          ) ||
          (b.readings !== undefined &&
            (!Array.isArray(b.readings) ||
              b.readings.some(
                (x) =>
                  ![x.kind, x.id, x.term, x.label, x.detail].every(str) ||
                  !Array.isArray(x.parts) ||
                  !x.parts.length ||
                  !x.parts.every((p) => str(p) && p.length > 0),
              ))) ||
          (b.newConversation !== undefined && typeof b.newConversation !== 'boolean') ||
          (b.reviewLink !== undefined && typeof b.reviewLink !== 'boolean') ||
          !kinds.includes(b.kind) ||
          !['Says', 'Denies', 'Shows', 'Retells'].includes(b.mode) ||
          (b.actor && !cast.has(b.actor)) ||
          (b.listeners !== null && !people(b.listeners)) ||
          !Number.isInteger(b.seconds) ||
          b.seconds < 1 ||
          b.seconds > 600
        )
          throw Error()
        if (
          b.check &&
          (![b.check.title, b.check.person, b.check.when, b.check.success, b.check.failure].every(str) ||
            ![b.check.die, b.check.difficulty, b.check.modifier].every(Number.isInteger) ||
            b.check.die < 1 ||
            b.check.die > 20 ||
            b.text !==
              (b.check.die + b.check.modifier >= b.check.difficulty ? b.check.success : b.check.failure))
        )
          throw Error()
        if (
          b.inspiration &&
          ![
            b.inspiration.subject,
            b.inspiration.value,
            b.inspiration.claim,
            b.inspiration.relation,
            b.inspiration.sources ?? '',
          ].every(str)
        )
          throw Error()
      }
    }
  }
  return { ...s, id: uid() }
}
