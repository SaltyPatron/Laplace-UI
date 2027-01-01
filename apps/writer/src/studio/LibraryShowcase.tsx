import { BookOpen } from 'lucide-react'
import { Button } from '@laplace/ui'
import { writerHome } from '@writer-host'
import { Vista } from './Vista'

export function Showcase({ onOpenDesk }: { onOpenDesk?: () => void }) {
  return (
    <div className="stack">
      <section className="writerHero">
        <div className="writerHeroVista">
          <Vista />
        </div>
        <div className="writerHeroContent">
          <small>Story & Epistemic Simulation Tools · Powered by Laplace</small>
          <h1>Who knows what, and when?</h1>
          <p>
            Write a scene once. Read it through every character’s eyes. Catch a secret escaping three scenes
            too early, or inspect verified Space Mechanic & Apollo 12 telemetry timelines.
          </p>
          <div className="wrap">
            {onOpenDesk ? (
              <Button type="button" variant="primary" icon={<BookOpen size={14} />} onClick={onOpenDesk}>
                Open the writing desk
              </Button>
            ) : (
              <a className="writerLink" href={writerHome}>
                Open the writing desk →
              </a>
            )}
          </div>
        </div>
      </section>
      <div className="writerShowcaseGrid">
        {[
          [
            '01 / Screenwriters & Campaigns',
            'Test the reveal',
            'Hear a line in context. Fork the moment a character lies, roll d20 checks, and see which later lines lose their source.',
          ],
          [
            '02 / Production & Telemetry',
            'Prepare a table read or flight log',
            'Export Fountain, Final Draft, ChordPro, cue sheets, actor-specific handouts, and Laplace-verified provenance reports.',
          ],
          [
            '03 / World Builders & Cast',
            'Ask the cast',
            'Rehearse a conversation from the memories available at that beat, backed by Laplace recall, and project answers to the audience stage.',
          ],
        ].map(([n, t, b]) => (
          <article key={n} className="writerCard">
            <small>{n}</small>
            <h3>{t}</h3>
            <p>{b}</p>
          </article>
        ))}
      </div>
    </div>
  )
}
