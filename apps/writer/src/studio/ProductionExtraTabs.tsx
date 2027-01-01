import type { ReactNode } from 'react'
import { Button, Select } from '@laplace/ui'
import { type Cut, type Scene, uid } from './story'
import type { Production as ProductionModel } from './production'
import type { PropertyOwnerKind } from './studioTransfer'
import {
  ProductionCollection,
  options,
  type FieldFn,
  type Option,
  type ProductionTab,
} from './ProductionHelpers'
import { HandleLink } from './tools'

export function ProductionExtraTabs({
  tab,
  c,
  p,
  sc,
  startTick,
  endTick,
  people,
  scenes,
  sections,
  cues,
  owners,
  who,
  query,
  selected,
  search,
  pick,
  field,
  time,
  commit,
  go,
  choose,
}: {
  tab: ProductionTab
  c: Cut
  p: ProductionModel
  sc: Scene
  startTick: number
  endTick: number
  people: Option[]
  scenes: Option[]
  sections: Option[]
  cues: Option[]
  owners: Record<PropertyOwnerKind, Option[]>
  who: (id?: string | null) => string
  query: string
  selected: string
  search: (v: string) => void
  pick: (id: string) => void
  field: FieldFn
  time: (x: { startTick: number; endTick: number }) => ReactNode
  commit: (group?: string) => void
  go: (id: string) => void
  choose: (t: ProductionTab) => void
}) {
  const shared = { c, query, selected, search, pick, commit }
  switch (tab) {
    case 'Outline':
      return (
        <ProductionCollection
          {...shared}
          items={p.sections}
          label="section"
          create={() => ({
            id: uid(),
            orderIndex: p.sections.length,
            sectionKind: 'Act',
            title: 'New section',
            notes: '',
          })}
          describe={(x) => x.orderIndex + ' · ' + x.title}
          editor={(x) => (
            <>
              {field(x, 'title', 'Section title')}
              {field(x, 'sectionKind', 'Section type')}
              {field(
                x,
                'parentSectionId',
                'Parent section',
                sections.filter((y) => y.id !== x.id),
              )}
              {field(x, 'orderIndex', 'Order', 'number')}
              {field(x, 'notes', 'Outline notes', 'note')}
              {c.scenes
                .filter((sceneItem) => sceneItem.session?.timelineSectionId === x.id)
                .map((sceneItem) => (
                  <Button
                    key={sceneItem.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="writerSceneBtn"
                    onClick={() => {
                      go(sceneItem.beats[0].id)
                      choose('Direction')
                    }}
                  >
                    {sceneItem.title}
                  </Button>
                ))}
            </>
          )}
        />
      )
    case 'World':
      return (
        <ProductionCollection
          {...shared}
          items={p.entities}
          label="entry"
          create={() => ({
            id: uid(),
            kind: 'Setting' as const,
            name: 'New entry',
            roleLabel: '',
            summary: '',
            voiceProfile: '',
            colorHex: '#81c8c2',
          })}
          describe={(x) => x.kind + ' · ' + x.name}
          editor={(x) => (
            <>
              {field(x, 'name', 'Name')}
              {field(x, 'kind', 'Kind', options('Setting', 'Element', 'Fact', 'Group', 'Thread'), true)}
              {field(
                x,
                'parentEntityId',
                'Parent',
                people.filter((y) => y.id !== x.id),
              )}
              {field(x, 'ontologicalType', 'Type')}
              {field(x, 'roleLabel', 'Role')}
              {field(x, 'summary', 'Summary', 'note')}
              {field(x, 'voiceProfile', 'Voice')}
              {field(x, 'colorHex', 'Color')}
            </>
          )}
        />
      )
    case 'Relationships':
      return (
        <ProductionCollection
          {...shared}
          items={p.relations}
          label="relationship"
          canAdd={!!people.length}
          create={() => ({
            id: uid(),
            fromEntityId: people[0].id,
            toEntityId: (people[1] ?? people[0]).id,
            relationType: 'Knows',
            description: '',
            strength: 1,
            isSecret: false,
            effectiveFromOrder: 0,
          })}
          describe={(x) => who(x.fromEntityId) + ' ' + x.relationType + ' ' + who(x.toEntityId)}
          editor={(x) => (
            <>
              {field(x, 'fromEntityId', 'From', people, true)}
              {field(x, 'relationType', 'Relationship')}
              {field(x, 'toEntityId', 'To', people, true)}
              {field(x, 'description', 'Description', 'note')}
              {field(x, 'isSecret', 'Secret', 'flag')}
              {field(x, 'strength', 'Strength', 'number')}
              <div className="grid2">
                {field(x, 'effectiveFromOrder', 'From order', 'number')}
                {field(x, 'effectiveUntilOrder', 'Until order', 'optional')}
              </div>
            </>
          )}
        />
      )
    case 'Properties':
      return (
        <ProductionCollection
          {...shared}
          items={p.properties}
          label="property"
          create={() => ({
            id: uid(),
            contentHash: '',
            ownerKind: 'Project' as const,
            ownerId: owners.Project[0].id,
            ownerName: 'This project',
            key: 'Attribute',
            value: '',
            valueType: 'Text',
            note: '',
            category: '',
            sharedCount: 1,
          })}
          describe={(x) => x.key + ' · ' + x.value}
          editor={(x) => (
            <>
              <label className="writerField">
                <span>Applies to</span>
                <Select
                  value={x.ownerKind}
                  onChange={(e) => {
                    x.ownerKind = e.target.value as PropertyOwnerKind
                    x.ownerId = owners[x.ownerKind][0].id
                    commit()
                  }}
                >
                  {(Object.keys(owners) as PropertyOwnerKind[]).map((k) => (
                    <option key={k} value={k} disabled={!owners[k].length}>
                      {k}
                    </option>
                  ))}
                </Select>
              </label>
              {x.ownerKind !== 'Project' && field(x, 'ownerId', 'Owner', owners[x.ownerKind], true)}
              {field(x, 'category', 'Category')}
              {field(x, 'key', 'Property name')}
              {field(x, 'value', 'Value')}
              {field(x, 'valueType', 'Value type')}
              {field(x, 'note', 'Note', 'note')}
              <div className="grid2">
                {field(x, 'effectiveFromTick', 'From tick', 'optional')}
                {field(x, 'effectiveUntilTick', 'Until tick', 'optional')}
              </div>
              {x.contentHash && (
                <div className="wrap">
                  <small>Studio source</small>
                  <HandleLink id={x.contentHash} />
                  <span>· {x.sharedCount} original uses</span>
                </div>
              )}
            </>
          )}
        />
      )
    case 'Audio':
      return (
        <ProductionCollection
          {...shared}
          items={p.audioCues}
          label="cue"
          create={() => ({
            id: uid(),
            kind: 'Score' as const,
            title: 'New cue',
            startTick,
            endTick,
            sceneSessionId: sc.id,
            keySignature: '',
            timeSignature: '',
            instrumentation: '',
            mood: '',
            chordProgression: '',
            lyricsOrCueNotes: '',
            isDiegetic: false,
            colorHex: '#81c8c2',
          })}
          describe={(x) => x.startTick + ' · ' + x.title}
          editor={(x) => (
            <>
              {field(x, 'title', 'Cue title')}
              {field(
                x,
                'kind',
                'Kind',
                options('Score', 'Song', 'Leitmotif', 'SoundEffect', 'Ambience', 'VocalTrack', 'Instrument'),
                true,
              )}
              {time(x)}
              {field(x, 'sceneSessionId', 'Scene', scenes)}
              {field(x, 'timelineSectionId', 'Section', sections)}
              {field(
                x,
                'parentAudioCueId',
                'Parent cue',
                cues.filter((y) => y.id !== x.id),
              )}
              {field(x, 'linkedEntityId', 'Linked to', people)}
              <div className="grid2">
                {field(x, 'tempoBpm', 'Tempo (BPM)', 'optional')}
                {field(x, 'timeSignature', 'Meter')}
              </div>
              {field(x, 'keySignature', 'Key')}
              {field(x, 'chordProgression', 'Chords')}
              {field(x, 'instrumentation', 'Instrumentation')}
              {field(x, 'mood', 'Mood')}
              {field(x, 'lyricsOrCueNotes', 'Lyrics or cue notes', 'note')}
              {field(x, 'isDiegetic', 'Heard in the scene', 'flag')}
              {field(x, 'colorHex', 'Color')}
            </>
          )}
        />
      )
    default:
      return null
  }
}
