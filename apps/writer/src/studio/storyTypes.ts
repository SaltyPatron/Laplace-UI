import type { Route, Stage } from './perspective'
import type { Reading, Signal } from './signals'
export const formats = [
  'Screenplay',
  'Novel',
  'Campaign',
  'History',
  'Investigation',
  'Audio drama',
  'Music',
  'Comedy',
] as const
export const kinds = [
  'Dialogue',
  'Action',
  'Sound',
  'Note',
  'Disguise',
  'Lyric',
  'Stage direction',
  'Thought',
  'Improv',
] as const
export const categories = [
  'Backstory',
  'Relationship',
  'Item',
  'Magic',
  'Rule',
  'Condition',
  'History',
  'Place',
  'Event',
  'Other',
] as const
export const colors = ['#e7b66a', '#81c8c2', '#ac9ada', '#e0988e', '#8caee4', '#a4c77c']
export type Actor = {
  born?: number
  stages?: Stage[]
  id: string
  name: string
  role: string
  languages: string[]
  link?: import('./production').PerformerLink
  bio: string
  voice: string
  color: string
}
export const sourceKinds = [
  'Record',
  'Observation',
  'Interpretation',
  'Question',
  'Published fiction',
  'Invented',
] as const
export type Citation = {
  kind: (typeof sourceKinds)[number]
  url: string
  locator: string
  excerpt: string
}
export function sourceUrl(url: string) {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password
  } catch {
    return false
  }
}
export type Fact = {
  since?: number
  citation?: Citation
  id: string
  category: string
  subject: string
  predicate: string
  target: string
  truth: 'Open' | 'True' | 'False'
  known: string[]
  source: string
  answer?: string
  question?: string
}
export type Match = {
  subject: string
  relation: string
  value: string
  claim: string
  via: string | null
  witnesses: number
  sources: string | null
}
export type Beat = {
  grammar?: import('./predications').Grammar
  signal?: Signal
  route?: Route
  id: string
  kind: (typeof kinds)[number]
  actor: string
  text: string
  language: string
  readings?: import('./Choices').Reading[]
  origin?: import('./production').Credit
  speakerRef?: string
  revised?: boolean
  newConversation?: boolean
  reviewLink?: boolean
  subtitle: string
  // null = everyone present. An empty list is private to the speaker.
  listeners: string[] | null
  fact: string
  mode: 'Says' | 'Denies' | 'Shows' | 'Retells'
  from: string
  requires: string
  cue: string
  inspiration?: Match
  seconds: number
  check?: {
    title: string
    die: number
    modifier: number
    difficulty: number
    when: string
    success: string
    failure: string
    person: string
  }
}
export type Scene = {
  year?: number
  session?: import('./production').Session
  id: string
  title: string
  slug: string
  cast: string[]
  beats: Beat[]
}
export type Cut = {
  production?: import('./production').Production
  id: string
  name: string
  scenes: Scene[]
  cast: Actor[]
  facts: Fact[]
}
export type Story = {
  id: string
  title: string
  format: string
  premise: string
  active: string
  languages?: { code: string; name: string }[]
  cuts: Cut[]
  version: 1
}
export const uid = () => crypto.randomUUID()
export const actor = (name: string, i: number): Actor => ({
  id: uid(),
  name,
  role: '',
  bio: '',
  voice: '',
  languages: ['Common'],
  color: colors[i % colors.length],
})
export const beat = (text = '', options: Partial<Beat> = {}): Beat => ({
  id: uid(),
  text,
  kind: 'Action',
  actor: '',
  language: '',
  listeners: null,
  subtitle: '',
  fact: '',
  mode: 'Shows',
  requires: '',
  from: '',
  cue: '',
  seconds: 4,
  ...options,
})
export const scene = (title: string, cast: string[]): Scene => ({
  id: uid(),
  title,
  slug: '',
  cast,
  beats: [beat()],
})
export const fact = (): Fact => ({
  id: uid(),
  category: 'Relationship',
  subject: '',
  predicate: '',
  target: '',
  known: [],
  truth: 'Open',
  source: '',
})
export const label = (f: Fact) => [f.subject, f.predicate, f.target].join(' ')
export const active = (s: Story) => s.cuts.find((c) => c.id === s.active)!
export const blank = (title: string, format: string, premise = ''): Story => {
  const cut: Cut = { id: uid(), name: 'First draft', scenes: [scene('Opening', [])], cast: [], facts: [] }
  return { id: uid(), title, format, premise, active: cut.id, cuts: [cut], version: 1 }
}
export const cloneCut = (c: Cut, name: string): Cut => ({ ...structuredClone(c), id: uid(), name })
export type Memory = {
  route?: Route
  fact: Fact
  source: string
  root: string
  mode: string
  via: string[]
  quote: string
  denied: boolean
}
export type View = {
  reading?: Reading
  reception?: string
  listener: string
  name: string
  perceived: boolean
  status: string
  route: Route
  understands: boolean
  text: string
}
export type Moment = {
  demonstration?: string
  order: number
  scope: string
  scene: Scene
  beat: Beat
  publicName: string
  views: Map<string, View>
  issues: string[]
  memory: Map<string, Memory[]>
  source?: Memory
  pending?: string
  linked?: Fact
}

