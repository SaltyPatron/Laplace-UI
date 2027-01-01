import { writerRequest } from '@writer-host'
import { allBeats } from './production'
import type { Beat, Story } from './story'
export type Edition = { root: string; witness: string; lineage: string; trust: number }
export type GraphResult = {
  ids: string[]
  editions: Edition[]
  records: { claim: string; context: string; occurrences: number; score: number }[]
  verified: boolean
  warning?: string | null
}
export type LanguageNames = Record<string, string[]>
export function languageNames(s: Story) {
  return [
    ...new Set(
      [
        ...(s.languages ?? []).map((l) => l.name),
        ...s.cuts.flatMap((c) => [
          ...c.cast.flatMap((a) => a.languages),
          ...c.scenes.flatMap((scene) => allBeats(scene).map((b) => b.language)),
        ]),
      ].filter((l) => l.trim()),
    ),
  ]
}
export async function languagesFor(story: Story): Promise<LanguageNames> {
  const labels = languageNames(story)
  return labels.length ? writerRequest('/languages', { method: 'POST', body: JSON.stringify(labels) }) : {}
}

export type RowRef = {
  beat: Beat
  scene: string
  person: string
  index: number
  event: number
  words?: number
  pending?: string
  account?: number
  prior?: number
  persona?: number
  listeners: string[]
}
export type Conversation = { title: string; index: number; rows: RowRef[] }
export type Thread = {
  name: string
  index: number
  profile: number
  conversations: Conversation[]
  rows: RowRef[]
}

