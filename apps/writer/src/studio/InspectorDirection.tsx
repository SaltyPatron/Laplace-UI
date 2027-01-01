import { Check, Ear, EyeOff } from 'lucide-react'
import { Badge, Button, Input, Select, TextArea } from '@laplace/ui'
import { ageAt, historyAt, delivery, encoded, methods, routes } from './perspective'
import { SignalEditor } from './SignalPanel'
import { kinds, label, type Beat } from './story'
import { LanguageOptions, Readings } from './Choices'
import { People, Portrait } from './tools'
import type { InspectorProps } from './Inspector'

export function InspectorDirection({ m, cut, edit, all, world, talk, languages }: InspectorProps) {
  const b = m.beat
  const speaker = cut.cast.find((c) => c.id === b.actor)
  const langs = Array.from(
    new Set([...languages, ...cut.cast.flatMap((c) => c.languages), b.language]),
  ).filter(Boolean)
  const room = cut.cast.filter((a) => m.scene.cast.includes(a.id))
  const sources = historyAt(all, m)
    .filter((x) => x !== m)
    .filter((x) => !x.pending && x.linked?.id === b.fact && x.views.get(b.actor)?.understands)

  return (
    <div className="stack">
      <div className="row between">
        <small>Selected beat</small>
        <Badge tone="neutral">{b.seconds}s</Badge>
      </div>
      <div className="grid2">
        <label className="writerField">
          <span>Type</span>
          <Select
            disabled={!!b.check || !!b.signal}
            value={b.kind}
            onChange={(e) => {
              const kind = e.target.value as Beat['kind']
              const a = speaker ?? room[0]
              edit({
                kind,
                route: undefined,
                actor: ['Dialogue', 'Lyric', 'Thought', 'Improv', 'Disguise'].includes(kind)
                  ? (a?.id ?? '')
                  : '',
                language: kind === 'Dialogue' || kind === 'Lyric' ? (a?.languages[0] ?? '') : '',
                mode: kind === 'Dialogue' || kind === 'Lyric' ? 'Says' : 'Shows',
                subtitle: '',
                listeners: kind === 'Disguise' ? [] : null,
                from: '',
                requires: '',
                fact: '',
                reviewLink: false,
                newConversation: false,
              })
            }}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </label>
        <label className="writerField">
          <span>Performer</span>
          <Select
            disabled={!!b.check || !!b.signal}
            value={b.actor}
            onChange={(e) => edit({ actor: e.target.value, from: '' })}
          >
            <option value="">None</option>
            {cut.cast.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {b.kind !== 'Note' && b.kind !== 'Thought' && !b.check && (
        <label className="writerField">
          <span>Delivery</span>
          <Select
            value={b.route ?? ''}
            onChange={(e) => {
              const route = (e.target.value || undefined) as Beat['route']
              const symbolic = encoded(delivery({ ...b, route }))
              edit({ route, ...(symbolic ? {} : { language: '', subtitle: '' }) })
            }}
          >
            <option value="">Default · {delivery({ ...b, route: undefined })}</option>
            {(b.signal
              ? ['Physical contact', 'Visual event', 'Sound']
              : b.kind === 'Dialogue' || b.kind === 'Lyric'
                ? methods
                : routes
            ).map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </Select>
        </label>
      )}
      {encoded(delivery(b)) && (
        <>
          {b.kind === 'Dialogue' && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={!!b.newConversation}
              onClick={() => edit({ newConversation: !b.newConversation })}
            >
              {b.newConversation ? 'Join previous conversation' : 'Start a new conversation'}
            </Button>
          )}
          <label className="writerField">
            <span>Language</span>
            <Input
              list="languages"
              value={b.language}
              placeholder="Everyone understands"
              onChange={(e) => edit({ language: e.target.value })}
            />
            <LanguageOptions id="languages" query={b.language} extra={langs} />
          </label>
          <label className="writerField">
            <span>Audience subtitle</span>
            <TextArea
              rows={2}
              placeholder="Optional translation"
              value={b.subtitle}
              onChange={(e) => edit({ subtitle: e.target.value })}
            />
          </label>
        </>
      )}
      <SignalEditor m={m} all={all} edit={edit} />
      <Readings beat={b} edit={edit} />
      {b.kind === 'Disguise' && (
        <p>
          The line sets the public name until the next change. Skills and memories stay with the performer.
        </p>
      )}
      {b.check && (
        <div className="writerSubCard">
          <small>Original d20 record</small>
          <strong>
            {b.check.title} · {b.check.person}
          </strong>
          <p>{b.check.when}</p>
          <p>Success · {b.check.success}</p>
          <p>Failure · {b.check.failure}</p>
        </div>
      )}
      {b.kind !== 'Note' && b.kind !== 'Thought' && (
        <>
          <div className="rule" />
          <div className="row between">
            <small>{b.kind === 'Dialogue' ? 'Who understands' : 'Who observes'}</small>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => edit({ listeners: b.listeners === null ? [] : null })}
            >
              {b.listeners === null ? 'Limit access' : 'Make public'}
            </Button>
          </div>
          {b.listeners !== null && (
            <>
              <p>Private · select additional witnesses</p>
              <People
                people={room.filter((a) => a.id !== b.actor)}
                selected={b.listeners}
                change={(listeners) => edit({ listeners })}
              />
            </>
          )}
          <div className="stack">
            {room.map((a) => {
              const v = m.views.get(a.id)!
              return (
                <Button
                  key={a.id}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="writerCastBtn"
                  onClick={() => talk(a.id)}
                  title={'Interview ' + a.name}
                >
                  <Portrait a={a} />
                  <strong>
                    {a.name}
                    {ageAt(a, m.scene) !== undefined ? ' · age ' + ageAt(a, m.scene) : ''}
                  </strong>
                  <span className={v.understands ? 'yes' : v.perceived ? 'warn' : ''}>
                    {v.understands ? <Check size={13} /> : v.perceived ? <Ear size={13} /> : <EyeOff size={13} />}{' '}
                    {v.status}
                  </span>
                </Button>
              )
            })}
            {!room.length && <p>Add people to this scene to track what they hear.</p>}
          </div>
          <div className="rule" />
          <div className="row between">
            <small>Continuity</small>
            <Button type="button" size="sm" variant="ghost" onClick={world}>
              World book
            </Button>
          </div>
          <label className="writerField">
            <span>Information shared</span>
            <Select
              disabled={!!b.check || !!b.signal}
              value={b.fact}
              onChange={(e) => edit({ fact: e.target.value, from: '', reviewLink: false })}
            >
              <option value="">No linked fact</option>
              {cut.facts.map((f) => (
                <option key={f.id} value={f.id}>
                  {label(f)}
                </option>
              ))}
            </Select>
          </label>
          {b.reviewLink && (
            <div className="writerSubCard">
              <p>The line, linked entry or citation changed. Review the account before recording.</p>
              <div className="wrap">
                <Button type="button" size="sm" variant="secondary" onClick={() => edit({ reviewLink: false })}>
                  Confirm linked account
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    edit({
                      fact: '',
                      from: '',
                      mode: b.kind === 'Dialogue' ? 'Says' : 'Shows',
                      reviewLink: false,
                    })
                  }
                >
                  Unlink account
                </Button>
              </div>
            </div>
          )}
          {b.fact && encoded(delivery(b)) && (
            <label className="writerField">
              <span>Account type</span>
              <Select
                value={b.mode}
                onChange={(e) => edit({ mode: e.target.value as Beat['mode'], from: '' })}
              >
                {['Shows', 'Says', 'Denies', 'Retells'].map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {b.mode === 'Retells' && (
            <label className="writerField">
              <span>Original account</span>
              <Select value={b.from} onChange={(e) => edit({ from: e.target.value })}>
                <option value="">Pick a source</option>
                {sources.map((s) => (
                  <option key={s.beat.id} value={s.beat.id}>
                    {s.publicName} · {s.beat.text}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {speaker && (
            <label className="writerField">
              <span>Requires prior knowledge</span>
              <Select value={b.requires} onChange={(e) => edit({ requires: e.target.value })}>
                <option value="">None</option>
                {cut.facts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {label(f)}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </>
      )}
      <label className="writerField">
        <span>Duration in seconds</span>
        <Input
          type="number"
          min="1"
          max="600"
          value={b.seconds}
          onChange={(e) => edit({ seconds: Math.min(600, Math.max(1, Math.round(+e.target.value))) })}
        />
      </label>
    </div>
  )
}
