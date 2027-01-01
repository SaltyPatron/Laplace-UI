import { useState, type CSSProperties } from 'react'
import { ArrowDown, ArrowUp, Check, GitBranch, Trash2 } from 'lucide-react'
import { Button, Input, Select, TextArea } from '@laplace/ui'
import { LifeStages } from './LifeStages'
import { LanguageOptions } from './Choices'
import { colors, formats, type Actor, type Scene, type Story, type Cut } from './story'
import { Icon, People } from './tools'

export function CastEditor({
  cut,
  languages,
  person,
  save,
  remove,
}: {
  cut: Cut
  languages: string[]
  person: Actor
  save: (a: Actor) => void
  remove?: () => void
}) {
  const [a, set] = useState(person)
  const [addLanguage, enter] = useState('')
  const [language, type] = useState(a.languages.join(', '))
  const labels = Array.from(
    new Set(
      language
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  )
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        save({
          ...a,
          name: a.name.trim(),
          languages: labels,
          ...(a.stages
            ? {
                stages: a.stages.map((s) => ({
                  ...s,
                  languages: s.languages.filter((l) => labels.includes(l)),
                })),
              }
            : {}),
        })
      }}
    >
      <div className="grid2">
        <label className="writerField">
          <span>True name</span>
          <Input required value={a.name} onChange={(e) => set({ ...a, name: e.target.value })} />
        </label>
        <label className="writerField">
          <span>Role</span>
          <Input value={a.role} onChange={(e) => set({ ...a, role: e.target.value })} />
        </label>
      </div>
      <label className="writerField">
        <span>Languages understood · comma separated</span>
        <Input value={language} onChange={(e) => type(e.target.value)} />
      </label>
      <label className="writerField">
        <span>Find a language</span>
        <Input list="castLanguages" value={addLanguage} onChange={(e) => enter(e.target.value)} />
        <LanguageOptions id="castLanguages" query={addLanguage} extra={languages} />
      </label>
      <div>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={!addLanguage.trim()}
          onClick={() => {
            type([language, addLanguage.trim()].filter(Boolean).join(', '))
            enter('')
          }}
        >
          Add language to performer
        </Button>
      </div>
      <LifeStages person={a} save={set} languages={labels} />
      <div className="grid2">
        <label className="writerField">
          <span>Parent</span>
          <Select
            value={a.link?.parentEntityId ?? ''}
            onChange={(e) => set({ ...a, link: { ...a.link, parentEntityId: e.target.value || null } })}
          >
            <option value="">None</option>
            {[...cut.cast, ...(cut.production?.entities ?? [])]
              .filter((x) => x.id !== a.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Type</span>
          <Input
            value={a.link?.ontologicalType ?? ''}
            onChange={(e) => set({ ...a, link: { ...a.link, ontologicalType: e.target.value } })}
          />
        </label>
      </div>
      <label className="writerField">
        <span>Backstory · director only</span>
        <TextArea rows={4} value={a.bio} onChange={(e) => set({ ...a, bio: e.target.value })} />
      </label>
      <label className="writerField">
        <span>Performance notes</span>
        <Input value={a.voice} onChange={(e) => set({ ...a, voice: e.target.value })} />
      </label>
      <p>
        Use the world book to give this performer specific knowledge. Use a disguise beat to change their
        public name.
      </p>
      <div className="wrap">
        {colors.map((c) => (
          <Button
            type="button"
            size="sm"
            variant={a.color === c ? 'primary' : 'secondary'}
            aria-label={c}
            key={c}
            onClick={() => set({ ...a, color: c })}
          >
            <span className="writerColorDot" style={{ '--lp-actor-color': c } as CSSProperties} />
            {a.color === c && <Check size={12} />}
          </Button>
        ))}
      </div>
      <div className="wrap">
        <Button type="submit" variant="primary" disabled={!a.name.trim()}>
          Save performer
        </Button>
        {remove && (
          <Button type="button" variant="danger" size="sm" onClick={remove}>
            Remove unused performer
          </Button>
        )}
      </div>
    </form>
  )
}

export function SceneEditor({
  scene,
  cut,
  save,
  remove,
}: {
  scene: Scene
  cut: Cut
  save: (s: Scene, i: number) => void
  remove?: () => void
}) {
  const [s, set] = useState(scene)
  const [index, move] = useState(
    cut.scenes.indexOf(scene) < 0 ? cut.scenes.length : cut.scenes.indexOf(scene),
  )
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        save(s, index)
      }}
    >
      <label className="writerField">
        <span>Title</span>
        <Input required value={s.title} onChange={(e) => set({ ...s, title: e.target.value })} />
      </label>
      <label className="writerField">
        <span>Heading or date</span>
        <Input
          value={s.slug}
          placeholder="INT. RECORDS HALL — NIGHT"
          onChange={(e) => set({ ...s, slug: e.target.value })}
        />
      </label>
      <label className="writerField">
        <span>Story year</span>
        <Input
          type="number"
          step={1}
          placeholder="Use script order"
          value={s.year ?? ''}
          onChange={(e) => set({ ...s, year: e.target.value === '' ? undefined : e.target.valueAsNumber })}
        />
      </label>
      <p>
        Characters remember events in story time. Scenes in the same year follow script order. In a dated cut,
        undated scenes keep their own memories.
      </p>
      <small>Present in this scene</small>
      <People people={cut.cast} selected={s.cast} change={(cast) => set({ ...s, cast })} />
      <div className="row">
        <span>Scene {index + 1}</span>
        <Icon title="Move earlier" disabled={!index} onClick={() => move(index - 1)}>
          <ArrowUp />
        </Icon>
        <Icon
          title="Move later"
          disabled={index >= (remove ? cut.scenes.length - 1 : cut.scenes.length)}
          onClick={() => move(index + 1)}
        >
          <ArrowDown />
        </Icon>
      </div>
      <div className="wrap">
        <Button type="submit" variant="primary" disabled={!s.title.trim()}>
          Save scene
        </Button>
        {remove && (
          <Button type="button" variant="danger" size="sm" icon={<Trash2 size={14} />} onClick={remove}>
            Remove scene
          </Button>
        )}
      </div>
    </form>
  )
}

export function Cuts({ story, save }: { story: Story; save: (s: Story, fork?: string) => void }) {
  const [s, set] = useState(story)
  const [name, type] = useState('')
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        save(s, name.trim())
      }}
    >
      <div className="grid2">
        <label className="writerField">
          <span>Title</span>
          <Input required value={s.title} onChange={(e) => set({ ...s, title: e.target.value })} />
        </label>
        <label className="writerField">
          <span>Format</span>
          <Select value={s.format} onChange={(e) => set({ ...s, format: e.target.value })}>
            {formats.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <label className="writerField">
        <span>Premise</span>
        <TextArea rows={2} value={s.premise} onChange={(e) => set({ ...s, premise: e.target.value })} />
      </label>
      <small>Choose a cut</small>
      {s.cuts.map((c) => (
        <div className="row" key={c.id}>
          <Button
            type="button"
            size="sm"
            variant={s.active === c.id ? 'primary' : 'secondary'}
            aria-label={'Select cut ' + c.name}
            aria-pressed={s.active === c.id}
            onClick={() => set({ ...s, active: c.id })}
            icon={s.active === c.id ? <Check size={13} /> : <GitBranch size={13} />}
          />
          <Input
            className="grow"
            aria-label="Cut name"
            required
            value={c.name}
            onChange={(e) =>
              set({ ...s, cuts: s.cuts.map((x) => (x === c ? { ...x, name: e.target.value } : x)) })
            }
          />
          <Icon
            title="Remove cut"
            disabled={c.id === s.active}
            onClick={() => set({ ...s, cuts: s.cuts.filter((x) => x !== c) })}
          >
            <Trash2 />
          </Icon>
        </div>
      ))}
      <label className="writerField">
        <span>Fork selected cut</span>
        <Input placeholder="Optional new cut name" value={name} onChange={(e) => type(e.target.value)} />
      </label>
      <p>Each cut keeps its own cast, scenes, knowledge and world book.</p>
      <div>
        <Button type="submit" variant="primary">
          {name.trim() ? 'Fork cut' : 'Open selected cut'}
        </Button>
      </div>
    </form>
  )
}
