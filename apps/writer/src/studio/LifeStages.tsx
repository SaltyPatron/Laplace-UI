import { Button, Input } from '@laplace/ui'
import { defaultStage, senses, methods, type Stage } from './perspective'
import type { Actor } from './story'

function Choices<T extends string>({
  title,
  options,
  selected,
  change,
}: {
  title: string
  options: readonly T[]
  selected: T[]
  change: (xs: T[]) => void
}) {
  return (
    <div className="stack" role="group" aria-label={title}>
      <small>{title}</small>
      <div className="wrap">
        {options.map((x) => {
          const on = selected.includes(x)
          return (
            <Button
              type="button"
              size="sm"
              variant={on ? 'primary' : 'secondary'}
              key={x}
              aria-pressed={on}
              onClick={() => change(on ? selected.filter((v) => v !== x) : [...selected, x])}
            >
              {x}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

export function LifeStages({
  person,
  save,
  languages,
}: {
  person: Actor
  save: (a: Actor) => void
  languages: string[]
}) {
  const stages = person.stages ?? []
  const update = (next: Stage[]) => save({ ...person, stages: next.length ? next : undefined })
  return (
    <details className="writerSubCard" open={!!person.stages}>
      <summary>Age, senses and communication</summary>
      <div className="stack">
        <p>
          Set a birth year and a story year on each scene. You can use 0 as the birth year and enter ages on
          the scenes. Each stage replaces the previous abilities from that age onward.
        </p>
        <label className="writerField">
          <span>Birth year</span>
          <Input
            type="number"
            step="1"
            required={!!stages.length}
            value={person.born ?? ''}
            onChange={(e) =>
              save({ ...person, born: e.target.value === '' ? undefined : e.target.valueAsNumber })
            }
          />
        </label>
        {stages.map((stage, i) => {
          const patch = (change: Partial<Stage>) =>
            update(stages.map((s, j) => (i === j ? { ...stage, ...change } : s)))
          return (
            <section key={i} className="writerCard">
              <label className="writerField">
                <span>{i ? 'From age' : 'At birth'}</span>
                <Input
                  type="number"
                  required
                  disabled={!i}
                  min={i ? stages[i - 1].age + 1 : 0}
                  max={i + 1 < stages.length ? stages[i + 1].age - 1 : undefined}
                  step={1}
                  value={Number.isNaN(stage.age) ? '' : stage.age}
                  onChange={(e) => patch({ age: e.target.valueAsNumber })}
                />
              </label>
              <Choices
                title="Senses available"
                options={senses}
                selected={stage.senses}
                change={(s) => patch({ senses: s })}
              />
              <Choices
                title="Languages at this age"
                options={languages}
                selected={stage.languages}
                change={(l) => patch({ languages: l })}
              />
              <Choices
                title="Can understand"
                options={methods}
                selected={stage.read}
                change={(r) => patch({ read: r })}
              />
              <Choices
                title="Can produce"
                options={methods}
                selected={stage.express}
                change={(ex) => patch({ express: ex })}
              />
              {(i > 0 || stages.length === 1) && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => update(stages.filter((_, j) => i !== j))}
                >
                  Remove stage
                </Button>
              )}
            </section>
          )
        })}
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            const last = stages.at(-1)
            update([...stages, last ? { ...last, age: last.age + 1 } : defaultStage(languages)])
          }}
        >
          {stages.length ? 'Add later stage' : 'Set abilities at birth'}
        </Button>
      </div>
    </details>
  )
}
