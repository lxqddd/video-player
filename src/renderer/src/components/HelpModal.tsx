import { useEffect, useRef } from 'react'
import { CloseIcon } from './Icons'

interface HelpModalProps {
  open: boolean
  onClose: () => void
}

const GROUPS: { title: string; rows: [string, string][] }[] = [
  {
    title: 'TRANSPORT',
    rows: [
      ['Space / K', 'Play or pause'],
      ['← / →', 'Seek five seconds'],
      ['Shift + ← / →', 'Seek thirty seconds'],
      ['J / L', 'Seek ten seconds'],
      ['Home / End', 'Head or tail'],
      ['N / P', 'Next or previous reel'],
      ['M', 'Mute the room'],
      ['F', 'Fullscreen']
    ]
  },
  {
    title: 'PROJECTION',
    rows: [
      [', / .', 'Slow down / speed up'],
      ['RATE', 'Open the rate menu'],
      ['0.25× – 3×', 'Available projection speeds']
    ]
  },
  {
    title: 'ARCHIVE',
    rows: [
      ['⌘ O', 'Import a folder'],
      ['⌘ B', 'Toggle the index'],
      ['/', 'Filter the index'],
      ['?', 'This manual']
    ]
  }
]

function KeyCaps({ label }: { label: string }) {
  const alternatives = label.split(' / ')
  return (
    <span className="keycaps">
      {alternatives.map((alternative, index) => (
        <span className="keycap-alternative" key={alternative + index}>
          {index > 0 && <span className="key-separator">/</span>}
          {alternative.split(' + ').map((key, keyIndex) => (
            <span className="keycap-part" key={key + keyIndex}>
              {keyIndex > 0 && <span className="key-plus">+</span>}
              <kbd>{key}</kbd>
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="help-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="help-head">
          <span className="help-kicker">HOUSE RULES — NO. 01</span>
          <button
            ref={closeRef}
            type="button"
            className="ghost-icon"
            onClick={onClose}
            aria-label="Close keyboard manual"
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <h2 id="help-title" className="help-title">
          A small manual for the <em>screening room.</em>
        </h2>
        <div className="help-groups">
          {GROUPS.map((group) => (
            <section className="help-group" key={group.title}>
              <h3>{group.title}</h3>
              <dl>
                {group.rows.map(([keys, description]) => (
                  <div className="help-row" key={keys + description}>
                    <dt>
                      <KeyCaps label={keys} />
                    </dt>
                    <dd>{description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <div className="help-foot">
          <span>NOCTURNE PLAYS LOCAL FILES ONLY.</span>
          <span>CODEC SUPPORT COMES FROM THE BUILT-IN CHROMIUM ENGINE.</span>
        </div>
      </div>
    </div>
  )
}
