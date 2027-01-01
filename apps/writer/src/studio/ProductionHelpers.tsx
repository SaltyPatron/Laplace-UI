import type { ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button, Input, Select, Switch, TextArea } from '@laplace/ui'
import type { Cut } from './story'
import { allBeats } from './production'

export type ProductionTab =
  | 'Takes'
  | 'Direction'
  | 'Changes'
  | 'Outline'
  | 'World'
  | 'Relationships'
  | 'Properties'
  | 'Audio'
  | 'Tracks'

export const PRODUCTION_TABS: readonly ProductionTab[] = [
  'Takes',
  'Direction',
  'Changes',
  'Outline',
  'World',
  'Relationships',
  'Properties',
  'Audio',
  'Tracks',
]

export type Option = { id: string; name: string }
export const options = (...names: string[]): Option[] => names.map((name) => ({ id: name, name }))
export const named = (x: { id: string; title: string }): Option => ({ id: x.id, name: x.title })

export const deltaKinds = options(
  'MovedTo',
  'LearnedFact',
  'ForgotFact',
  'AcquiredElement',
  'LostElement',
  'RelationshipChanged',
  'StatusChanged',
  'MotifPlanted',
  'MotifPaidOff',
  'KeyOrTempoChanged',
  'Custom',
)

export function linked(c: Cut, id: string) {
  const p = c.production
  return (
    c.scenes.some((sc) => {
      const s = sc.session
      return (
        s?.participants.some((x) => x.storyEntityId === id) ||
        s?.parentSessionId === id ||
        s?.causedBySessionId === id ||
        s?.settingEntityId === id ||
        s?.timelineSectionId === id ||
        s?.deltas.some(
          (x) => x.targetEntityId === id || x.subjectEntityId === id || x.sessionTurnId === id,
        ) ||
        s?.takes.some((t) => t.forkedAfterTurnId === id || t.parentTakeId === id) ||
        allBeats(sc).some((b) => b.actor === id || b.listeners?.includes(id) || b.speakerRef === id)
      )
    }) ||
    c.cast.some((a) => a.link?.parentEntityId === id) ||
    p?.entities.some((e) => e.parentEntityId === id) ||
    p?.relations.some((x) => x.fromEntityId === id || x.toEntityId === id) ||
    p?.sections.some((x) => x.parentSectionId === id) ||
    p?.properties.some((x) => x.ownerId === id) ||
    p?.audioCues.some((x) =>
      [x.linkedEntityId, x.parentAudioCueId, x.timelineSectionId, x.sceneSessionId].includes(id),
    )
  )
}

export type FieldFn = <T extends object>(
  obj: T,
  key: keyof T,
  title: string,
  mode?: 'text' | 'note' | 'flag' | 'number' | 'optional' | Option[],
  required?: boolean,
) => ReactNode

export function createField(commit: (group?: string) => void, prefix: string): FieldFn {
  return function field<T extends object>(
    obj: T,
    key: keyof T,
    title: string,
    mode: 'text' | 'note' | 'flag' | 'number' | 'optional' | Option[] = 'text',
    required = false,
  ) {
    const value = obj[key]
    const set = (v: unknown) => {
      Object.assign(obj, { [key]: v })
      commit(prefix + String(key))
    }
    const val = String(value ?? '')
    if (mode === 'flag') {
      return <Switch label={title} checked={!!value} onChange={(v) => set(v)} />
    }
    return (
      <label className="writerField">
        <span>{title}</span>
        {Array.isArray(mode) ? (
          <Select value={val} onChange={(e) => set(e.target.value || null)}>
            {!required && <option value="">None</option>}
            {val && !mode.some((x) => x.id === val) && <option value={val}>{val}</option>}
            {mode.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </Select>
        ) : mode === 'note' ? (
          <TextArea rows={3} value={val} onChange={(e) => set(e.target.value)} />
        ) : mode === 'text' ? (
          <Input value={val} onChange={(e) => set(e.target.value)} />
        ) : (
          <Input
            type="number"
            step="any"
            value={val}
            onChange={(e) =>
              set(e.target.value === '' && mode === 'optional' ? null : Number(e.target.value))
            }
          />
        )}
      </label>
    )
  }
}

export function ProductionCollection<T extends { id: string }>({
  c,
  items,
  label,
  query,
  selected,
  search,
  pick,
  create,
  describe,
  editor,
  commit,
  canAdd = true,
  show = () => true,
}: {
  c: Cut
  items: T[]
  label: string
  query: string
  selected: string
  search: (v: string) => void
  pick: (id: string) => void
  create: () => T
  describe: (x: T) => string
  editor: (x: T) => ReactNode
  commit: (group?: string) => void
  canAdd?: boolean
  show?: (x: T) => boolean
}) {
  const shown = items.filter((x) => show(x) && describe(x).toLowerCase().includes(query.toLowerCase()))
  const row = shown.find((x) => x.id === selected) ?? shown[0]
  return (
    <div className="grid2">
      <div className="writerCard">
        <div className="row">
          <Input
            className="grow"
            aria-label="Filter records"
            placeholder="Find in this list"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!canAdd}
            icon={<Plus size={14} />}
            onClick={() => {
              const item = create()
              items.push(item)
              pick(item.id)
              search('')
              commit()
            }}
          >
            Add {label}
          </Button>
        </div>
        {!canAdd && <p>Add a performer or world entry first.</p>}
        <div className="stack">
          {shown.map((x) => (
            <Button
              type="button"
              size="sm"
              variant={x === row ? 'primary' : 'secondary'}
              className="writerSceneBtn"
              key={x.id}
              aria-pressed={x === row}
              onClick={() => pick(x.id)}
            >
              {describe(x) || 'Untitled'}
            </Button>
          ))}
        </div>
      </div>
      {row ? (
        <div className="writerCard">
          {editor(row)}
          {linked(c, row.id) ? (
            <p>Remove links to this record before deleting it.</p>
          ) : (
            <div>
              <Button
                type="button"
                size="sm"
                variant="danger"
                onClick={() => {
                  if (confirm('Remove this ' + label + ' from the cut?')) {
                    items.splice(items.indexOf(row), 1)
                    pick('')
                    commit()
                  }
                }}
              >
                Remove {label}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="writerCard">
          <p>{query ? 'No matches.' : 'No records yet.'}</p>
        </div>
      )}
    </div>
  )
}
