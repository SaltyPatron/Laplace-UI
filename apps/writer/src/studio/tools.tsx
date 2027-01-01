import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { Button } from '@laplace/ui'
import type { Actor } from './story'

const BLAKE3_RE = /^[0-9a-fA-F]{32}$/

export function HandleLink({ id, label }: { id: string; label?: string }) {
  if (!BLAKE3_RE.test(id)) return <code>{label ?? id}</code>
  return (
    <a className="writerEntityLink" href={`/entity/${id.toLowerCase()}`} title={`Open Laplace Character Sheet ${id}`}>
      <span>{label ?? `${id.slice(0, 12)}…`}</span>
      <ExternalLink size={11} />
    </a>
  )
}

export function Icon({
  title,
  children,
  onClick,
  disabled = false,
  pressed,
}: {
  title: string
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
}) {
  return (
    <Button
      type="button"
      variant={pressed ? 'primary' : 'ghost'}
      size="sm"
      title={title}
      aria-label={title}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  )
}

export function Portrait({ a }: { a: Actor }) {
  return (
    <span className="writerPortrait" style={{ '--lp-actor-color': a.color } as CSSProperties}>
      {Array.from(a.name)[0]}
    </span>
  )
}

export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'writerDialog writerDialogWide' : 'writerDialog'}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.currentTarget === e.target) close()
      }}
    >
      <div className="writerDialogBody">
        <header className="writerDialogHead">
          <h2>{title}</h2>
          <Icon title="Close" onClick={close}>
            <X />
          </Icon>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function download(filename: string, text: string, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

export function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((i) => i !== id) : [...list, id]
}

export function People({
  people,
  selected,
  change,
}: {
  people: Actor[]
  selected: string[]
  change: (v: string[]) => void
}) {
  return (
    <div className="wrap">
      {people.map((a) => {
        const on = selected.includes(a.id)
        return (
          <Button
            type="button"
            size="sm"
            variant={on ? 'primary' : 'secondary'}
            key={a.id}
            aria-pressed={on}
            onClick={() => change(toggle(selected, a.id))}
          >
            {a.name}
          </Button>
        )
      })}
    </div>
  )
}

export function say(text: string, voice: string, rate: number) {
  if (!('speechSynthesis' in window)) return false
  const synth = window.speechSynthesis
  const available = synth.getVoices().filter((v) => v.localService)
  const chosen = available.find((v) => v.voiceURI === voice) ?? available.find((v) => v.default) ?? available[0]
  if (!chosen) return false
  synth.cancel()
  const line = new SpeechSynthesisUtterance(text)
  line.voice = chosen
  line.rate = rate
  synth.speak(line)
  return true
}
