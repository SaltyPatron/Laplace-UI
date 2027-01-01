import { useState } from 'react'
import { Dices } from 'lucide-react'
import { Button, Input, Select } from '@laplace/ui'
import { beat, fact, type Actor, type Beat, type Fact } from './story'
import { People } from './tools'

export function Check({
  room,
  publicName,
  record,
}: {
  room: Actor[]
  publicName: (a: Actor) => string
  record: (b: Beat, f: Fact) => void
}) {
  const [id, set] = useState(room[0]?.id ?? '')
  const [title, name] = useState('Perception')
  const [modifier, mod] = useState(0)
  const [difficulty, dc] = useState(12)
  const [success, pass] = useState('')
  const [failure, fail] = useState('')
  const [people, select] = useState(room.map((a) => a.id))
  if (!room.length) return <p>Add at least one performer to the scene first.</p>
  function roll() {
    const a = room.find((x) => x.id === id)!
    const buf = new Uint8Array(1)
    do {
      crypto.getRandomValues(buf)
    } while (buf[0] >= 240)
    const die = (buf[0] % 20) + 1
    const when = new Date().toISOString()
    const won = die + modifier >= difficulty
    const outcome = won ? success : failure
    const f: Fact = {
      ...fact(),
      category: 'Event',
      truth: 'True',
      subject: publicName(a),
      predicate: won ? 'passed' : 'failed',
      target: title,
      source: 'd20 · ' + when,
      question: 'Remember when ' + outcome + '?',
    }
    record(
      beat(outcome, {
        actor: id,
        listeners: people,
        fact: f.id,
        check: { title, modifier, difficulty, success, failure, die, when, person: a.name },
      }),
      f,
    )
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        roll()
      }}
    >
      <p>
        Set both outcomes before rolling. The result becomes an event in this cut. Only selected witnesses and
        the performer remember it.
      </p>
      <label className="writerField">
        <span>Performer</span>
        <Select value={id} onChange={(e) => set(e.target.value)}>
          {room.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="writerField">
        <span>Check</span>
        <Input required value={title} onChange={(e) => name(e.target.value)} />
      </label>
      <div className="grid2">
        <label className="writerField">
          <span>Modifier</span>
          <Input
            type="number"
            required
            min="-100"
            max="100"
            value={modifier}
            onChange={(e) => mod(+e.target.value)}
          />
        </label>
        <label className="writerField">
          <span>Difficulty</span>
          <Input
            type="number"
            required
            min="1"
            max="100"
            value={difficulty}
            onChange={(e) => dc(+e.target.value)}
          />
        </label>
      </div>
      <label className="writerField">
        <span>On success</span>
        <Input
          required
          placeholder="Marcos spots the loose stone."
          value={success}
          onChange={(e) => pass(e.target.value)}
        />
      </label>
      <label className="writerField">
        <span>On failure</span>
        <Input
          required
          placeholder="Marcos falls off the wall."
          value={failure}
          onChange={(e) => fail(e.target.value)}
        />
      </label>
      <small>Other witnesses</small>
      <People people={room.filter((a) => a.id !== id)} selected={people} change={select} />
      <Button
        type="submit"
        variant="primary"
        icon={<Dices size={15} />}
        disabled={!title.trim() || !success.trim() || !failure.trim()}
      >
        Roll d20 &amp; record
      </Button>
    </form>
  )
}
