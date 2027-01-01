import { production, session } from './production'
import { active, actor, beat, blank, cloneCut, fact, scene, uid } from './story'
import type { Actor, Beat, Fact } from './story'
const entry = (subject: string, predicate: string, target: string, o: Partial<Fact> = {}): Fact => ({ ...fact(), subject, predicate, target, ...o })
const line = (a: Actor, text: string, o: Partial<Beat> = {}) => beat(text, { actor: a.id, kind: 'Dialogue', mode: 'Says', language: 'Common', ...o })
export function air() {
  const story = blank(
    'Nine Minutes Late',
    'Audio drama',
    'The station clock stops at nine. A producer has four minutes to decide whether two callers are confirming each other or repeating the same rumor.',
  )
  const c = active(story)
  c.name = 'The broadcast'
  const lucia = { ...actor('Lucia', 0), role: 'Conductor', languages: ['Italian'] }
  const tess = { ...actor('Tess', 1), role: 'Producer', languages: ['Italian', 'English'] }
  const ben = { ...actor('Ben', 2), role: 'Host', languages: ['English'] }
  const rue = { ...actor('Rue', 3), role: 'Caller', languages: ['English'] }
  c.cast = [lucia, tess, ben, rue]
  const claim = entry('The night train', 'left at', 'nine', {
    category: 'Event',
    source: 'Platform recording and live calls',
  })
  c.facts = [claim]
  const first = scene('Platform tape', [lucia.id, tess.id, ben.id])
  const original = line(lucia, 'Il treno è partito alle nove.', {
    language: 'Italian',
    subtitle: 'The train left at nine.',
    fact: claim.id,
  })
  first.beats = [
    beat('A whistle. A clock ticks once, then stops.', { kind: 'Sound' }),
    original,
    line(ben, 'What did she say?', { language: 'English' }),
  ]
  const studio = scene('Talkback', [tess.id, ben.id, rue.id])
  const relay = line(tess, 'She says it left at nine.', {
    language: 'English',
    mode: 'Retells',
    from: original.id,
    fact: claim.id,
    listeners: [ben.id],
  })
  studio.beats = [
    beat('Keep the witness address off the air. Room 306.', { kind: 'Note' }),
    relay,
    line(ben, 'Keep the caller on the line.', { language: 'English' }),
  ]
  const onAir = scene('On air', [ben.id, rue.id, tess.id])
  const headline = line(ben, 'The conductor puts departure at nine.', {
    language: 'English',
    fact: claim.id,
    mode: 'Retells',
    from: relay.id,
    requires: claim.id,
  })
  onAir.beats = [
    headline,
    line(rue, 'No. At nine I was still on the platform, looking through its windows.', {
      language: 'English',
      fact: claim.id,
      mode: 'Denies',
    }),
    line(ben, 'How can you be sure?', { language: 'English' }),
    line(rue, 'Because at nine past, my daughter waved goodbye.', { language: 'English' }),
  ]
  c.scenes = [first, studio, onAir]
  const muted = cloneCut(c, 'Talkback muted')
  muted.scenes[1].beats[1].listeners = []
  const correction = cloneCut(c, 'The correction')
  correction.scenes[2].beats.push(
    line(tess, 'Our caller disputes the departure time.', {
      language: 'English',
      newConversation: true,
      fact: claim.id,
      mode: 'Retells',
      from: onAir.beats[1].id,
    }),
  )
  story.cuts.push(muted, correction)
  return story
}

export function encore() {
  const story = blank(
    'After the Encore',
    'Music',
    'An absent soloist leaves a cue for her understudy. A prop must change hands before the reprise.',
  )
  const c = active(story)
  c.name = 'Opening night'
  const noa = { ...actor('Noa', 0), role: 'Soloist', languages: ['Spanish', 'English'] }
  const hazel = { ...actor('Hazel', 1), role: 'Understudy', languages: ['English'] }
  const kit = { ...actor('Kit', 2), role: 'Stage manager', languages: ['Spanish', 'English'] }
  c.cast = [noa, hazel, kit]
  const lyric = entry('The last verse', 'starts on', 'the third bell', {
    category: 'Rule',
    source: 'Conductor’s score',
  })
  c.facts = [lyric]
  const wings = scene(
    'In the wings',
    c.cast.map((a) => a.id),
  )
  const cue = line(noa, 'A la tercera campana.', {
    kind: 'Lyric',
    language: 'Spanish',
    subtitle: 'At the third bell.',
    fact: lyric.id,
  })
  wings.beats = [
    beat('Noa takes a brass key from the piano.'),
    cue,
    beat('I hope she remembers the ending.', { kind: 'Thought', actor: noa.id }),
    line(kit, 'Wait for the third bell.', {
      language: 'English',
      fact: lyric.id,
      mode: 'Retells',
      from: cue.id,
      listeners: [hazel.id],
    }),
  ]
  const reprise = scene('Reprise', [hazel.id, kit.id])
  reprise.beats = [
    beat('Three bells. The curtain lifts.', { kind: 'Sound' }),
    line(hazel, '[Am]Turn the key, [F]wake the city.', {
      kind: 'Lyric',
      language: 'English',
      requires: lyric.id,
    }),
    beat('Hazel leaves the brass key under the piano.'),
  ]
  c.scenes = [wings, reprise]
  const p = production()
  c.production = p
  const key = uid()
  p.entities.push({
    id: key,
    kind: 'Element',
    name: 'Brass key',
    roleLabel: 'Hero prop',
    summary: 'Opens the music box.',
    voiceProfile: '',
    colorHex: '#e7b66a',
  })
  p.audioCues.push({
    id: uid(),
    kind: 'Song',
    title: 'Wake the City',
    sceneSessionId: reprise.id,
    linkedEntityId: hazel.id,
    startTick: 2,
    endTick: 4,
    keySignature: 'A minor',
    timeSignature: '6/8',
    tempoBpm: 84,
    instrumentation: 'Piano and bells',
    mood: 'Hushed',
    chordProgression: 'Am F',
    lyricsOrCueNotes: 'Hold the final chord until blackout.',
    isDiegetic: true,
    colorHex: '#81c8c2',
  })
  wings.session = session(0)
  reprise.session = { ...session(1), startTick: 2, endTick: 4 }
  const take = wings.session.takes[0]
  take.name = 'The handoff'
  const change = {
    sceneSessionId: wings.id,
    sceneTakeId: take.id,
    deltaKind: 'AcquiredElement',
    targetEntityId: key,
    payload: 'Brass key',
  }
  const acquire = {
    ...change,
    id: uid(),
    sessionTurnId: wings.beats[0].id,
    subjectEntityId: noa.id,
    orderIndex: 1,
  }
  const handoff = beat('Noa presses the key into Hazel’s palm.')
  wings.beats.push(handoff)
  wings.session.deltas = [
    acquire,
    { ...change, id: uid(), sessionTurnId: handoff.id, subjectEntityId: hazel.id, orderIndex: 2 },
  ]
  reprise.session.deltas = [
    {
      ...change,
      id: uid(),
      subjectEntityId: hazel.id,
      deltaKind: 'LostElement',
      orderIndex: 1,
      sceneSessionId: reprise.id,
      sceneTakeId: reprise.session.activeTakeId!,
      sessionTurnId: reprise.beats[2].id,
    },
  ]
  const alternate = cloneCut(c, 'Missing handoff')
  alternate.scenes[0].beats.pop()
  alternate.scenes[0].session!.deltas.pop()
  story.cuts.push(alternate)
  return story
}
