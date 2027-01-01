import { ability, access, chronology, delivery, throughBeat } from './perspective'
import { SignalHistory, canPair, complete, display } from './signals'
export * from './storyTypes'
import type { Beat, Cut, Fact, Memory, Moment, Scene, Story, View } from './storyTypes'
// Fold the chosen cut only. Every moment keeps its own immutable view of the past.
export function replay(cut: Cut) {
  const names = new Map(cut.cast.map((c) => [c.id, c.name]))
  const memory = new Map<string, Memory[]>()
  const result = new Map<string, Moment>()
  let signals = new SignalHistory()
  let lastScope = ''
  for (const { scene, scope } of chronology(cut)) {
    if (lastScope !== scope) {
      signals = new SignalHistory()
      names.clear()
      memory.clear()
      lastScope = scope
    }
    for (const a of cut.cast) {
      const seen = [...(memory.get(a.id) ?? [])]
      if (!ability(a, scene)) {
        memory.set(a.id, [])
        continue
      }
      for (const f of cut.facts) {
        if (
          !f.known.includes(a.id) ||
          f.truth === 'Open' ||
          (f.since !== undefined && (scene.year === undefined || scene.year < f.since)) ||
          seen.some((x) => x.root === f.id)
        )
          continue
        seen.push({
          fact: f,
          source: 'Background',
          mode: 'Knows',
          root: f.id,
          via: [],
          quote: '',
          denied: f.truth === 'False',
        })
      }
      memory.set(a.id, seen)
    }
    for (const b of scene.beats) {
      const speaker = cut.cast.find((c) => c.id === b.actor)
      const linked = b.reviewLink ? undefined : cut.facts.find((f) => f.id === b.fact)
      const prior = memory.get(b.actor) ?? []
      const issues: string[] = []
      if (scope && scene.beats[0] === b)
        issues.push('Set a story year to connect this scene to the character timeline.')
      if (scene.beats[0] === b)
        for (const a of cut.cast)
          if (scene.cast.includes(a.id) && !ability(a, scene))
            issues.push(a.name + ' has no life stage at this time. Check the scene year and birth year.')
      if (b.check && b.check.person !== speaker?.name)
        issues.push('The recorded roll belongs to ' + b.check.person + '.')
      if ((b.kind === 'Dialogue' || b.kind === 'Lyric' || b.kind === 'Disguise') && !speaker)
        issues.push('Choose a performer.')
      if (speaker && !scene.cast.includes(speaker.id)) issues.push(speaker.name + ' is offstage.')
      const canAct = !speaker || access(speaker, scene, b).produce
      if (speaker && !canAct)
        issues.push(
          speaker.name +
            ' cannot use ' +
            delivery(b) +
            (b.language ? ' in ' + b.language : '') +
            ' at this time.',
        )
      const unmet = b.requires && !prior.some((x) => x.fact.id === b.requires && !x.denied)
      if (unmet) issues.push((speaker?.name || 'Speaker') + ' has no supporting account for this line yet.')
      const source =
        b.mode === 'Retells' && b.from
          ? prior.find((x) => x.via.at(-1) === b.from && x.fact.id === b.fact)
          : undefined
      const broken = b.mode === 'Retells' && !source
      if (broken) issues.push('The speaker has no matching source to retell here.')
      if (b.reviewLink) issues.push('Review the linked account after this edit.')
      else if (b.fact && !linked) issues.push('This line needs a world entry.')
      // Preserve written lines when a rewrite breaks the transmission.
      // Use the same rule for memory, evidence and new edition assertions.
      const pending = !b.fact
        ? undefined
        : b.reviewLink
          ? 'Edited account awaits review.'
          : !linked
            ? 'World entry missing.'
            : linked.citation?.kind === 'Question'
              ? 'Research question only.'
              : !b.text.trim()
                ? 'No statement yet.'
                : b.kind === 'Note' || b.kind === 'Thought'
                  ? 'Private direction.'
                  : broken
                    ? 'No matching source available to the speaker.'
                    : unmet
                      ? 'Required knowledge is unavailable at this time.'
                      : !canAct ||
                          (speaker && !scene.cast.includes(speaker.id)) ||
                          (!speaker && (b.kind === 'Dialogue' || b.kind === 'Lyric' || b.kind === 'Disguise'))
                        ? 'Speaker or language needs review.'
                        : undefined
      if (b.kind === 'Disguise' && speaker && canAct && scene.cast.includes(speaker.id))
        names.set(speaker.id, b.text.trim() || speaker.name)
      const paired = b.signal?.example ? result.get(b.signal.example) : undefined
      const demonstration = paired && paired.scope === scope && canPair(paired) ? paired : undefined
      if (b.signal && !complete(b.signal)) issues.push('Give the system a name and fill in all three signs.')
      if (b.signal?.example && !demonstration)
        issues.push('This demonstration needs an earlier supported account in the same timeline.')
      const publicName = names.get(b.actor) ?? b.kind
      const views = new Map<string, View>()
      for (const a of cut.cast) {
        const self = a.id === b.actor
        const { route, perceived, understands, status } = access(a, scene, b)
        const name = self ? a.name : publicName
        if (b.signal && perceived) {
          const reading = signals.observe(a.id, b, demonstration)
          const text = [b.text, display(b.signal), reading.meaning].filter(Boolean).join('\n')
          views.set(a.id, {
            listener: a.name,
            name,
            route,
            perceived,
            status: reading.state,
            reception: status,
            understands: !!reading.meaning,
            text,
            reading,
          })
          continue
        }
        const text = !perceived
          ? ''
          : !understands
            ? route === 'Speech' && b.language
              ? '[Speaks in ' + b.language + ']'
              : '[' + route + ' · message not understood]'
            : b.kind === 'Disguise'
              ? 'Now appears as ' + publicName + '.'
              : b.text
        views.set(a.id, { listener: a.name, name, perceived, understands, status, route, text })
        if (!understands || !linked || pending) continue
        const denied = source?.denied ?? b.mode === 'Denies'
        const origin = source?.root ?? b.id
        const mode = (b.kind === 'Dialogue' || b.kind === 'Lyric') && b.mode === 'Shows' ? 'Says' : b.mode
        const entry: Memory = {
          fact: linked,
          mode,
          root: origin,
          source: name,
          route,
          via: [...(source?.via ?? []), b.id],
          quote: b.text,
          denied,
        }
        memory.set(a.id, [...memory.get(a.id)!, entry])
      }
      if (
        b.signal?.example &&
        demonstration &&
        ![...views.values()].some((v) => v.reading?.parts.some((p) => p.some((link) => link.lesson === b.id)))
      )
        issues.push('Nobody could access both the example and this pattern.')
      result.set(b.id, {
        demonstration: demonstration?.beat.id,
        order: result.size,
        scope,
        scene,
        beat: b,
        publicName,
        views,
        issues,
        memory: new Map(memory),
        source,
        linked,
        pending,
      })
    }
  }
  return cut.scenes.flatMap((s) => s.beats.map((b) => result.get(b.id)!))
}
export const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (seconds: number) => pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60)
export function projection(m: Moment, pov: string) {
  const b = m.beat
  const raw = b.signal ? [b.text, display(b.signal)].filter(Boolean).join('\n') : b.text
  if (pov === 'director') return { name: m.publicName, text: raw }
  if (pov === 'audience') {
    if (b.kind === 'Note' || b.kind === 'Thought' || b.listeners !== null) return null
    return {
      name: m.publicName,
      text: b.kind === 'Disguise' ? 'Now appears as ' + m.publicName + '.' : b.subtitle || raw,
    }
  }
  const v = m.views.get(pov)
  if (m.pending && (b.mode === 'Retells' || b.requires || m.pending === 'Speaker or language needs review.'))
    return null
  return v?.perceived ? v : null
}
export function manuscript(c: Cut, pov: string, format: string, through?: string) {
  const rows = replay(c)
  const sections: string[] = []
  let last = ''
  for (const m of throughBeat(rows, pov, through)) {
    const v = projection(m, pov)
    if (!v?.text.trim()) continue
    if (m.scene.id !== last) {
      last = m.scene.id
      // Scene headings are author metadata. Even scene titles can spoil a secret.
      const title =
        pov === 'director' || pov === 'audience'
          ? m.scene.slug || m.scene.title
          : 'Scene ' + (c.scenes.indexOf(m.scene) + 1)
      sections.push(
        format === 'Fountain' ? '.' + title.toUpperCase() : format === 'Markdown' ? '## ' + title : title,
      )
    }
    const b = m.beat
    const detail = [b.route, b.language].filter(Boolean).join(' · ')
    const lang = detail ? ' (' + detail + ')' : ''
    const subtitle = b.subtitle && pov === 'director' ? '\n[Subtitle] ' + b.subtitle : ''
    if (b.kind === 'Dialogue' || b.kind === 'Lyric') {
      sections.push(
        format === 'Fountain'
          ? '@' + v.name.toUpperCase() + '\n' + (lang ? lang.trim() + '\n' : '') + v.text + subtitle
          : format === 'Prose'
            ? b.route && b.route !== 'Speech'
              ? v.name + lang + ' — ' + v.text
              : '“' + v.text + '” ' + v.name + ' said.'
            : v.name + lang + ' — ' + v.text + subtitle,
      )
    } else
      sections.push(
        b.kind === 'Note'
          ? '[[ ' + v.text + ' ]]'
          : b.kind === 'Sound'
            ? 'SOUND — ' + v.text
            : b.route
              ? '[' + b.route + '] ' + v.text
              : v.text,
      )
  }
  return sections.join('\n\n')
}
