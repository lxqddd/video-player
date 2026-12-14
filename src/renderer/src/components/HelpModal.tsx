import { useEffect, useRef } from 'react'
import type { Translator } from '../lib/i18n'
import { CloseIcon } from './Icons'

interface HelpModalProps {
  open: boolean
  onClose: () => void
  t: Translator
}

function buildGroups(t: Translator): { title: string; rows: [string, string][] }[] {
  return [
    {
      title: t('help.groupTransport'),
      rows: [
        [`${t('help.keySpace')} / K`, t('help.playPause')],
        ['← / →', t('help.seekFive')],
        ['Shift + ← / →', t('help.seekThirty')],
        ['J / L', t('help.seekTen')],
        ['Home / End', t('help.headTail')],
        ['N / P', t('help.nextPrev')],
        ['M', t('help.mute')],
        ['F', t('help.fullscreen')]
      ]
    },
    {
      title: t('help.groupProjection'),
      rows: [
        [', / .', t('help.slowFast')],
        [t('deck.rateMicro'), t('help.rateMenu')],
        ['0.25× – 3×', t('help.rateRange')]
      ]
    },
    {
      title: t('help.groupArchive'),
      rows: [
        ['⌘ O', t('help.importFolder')],
        ['⌘ B', t('help.toggleIndex')],
        ['/', t('help.filterIndex')],
        ['?', t('help.thisManual')]
      ]
    }
  ]
}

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

export function HelpModal({ open, onClose, t }: HelpModalProps) {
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

  const groups = buildGroups(t)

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
          <span className="help-kicker">{t('help.kicker')}</span>
          <button
            ref={closeRef}
            type="button"
            className="ghost-icon"
            onClick={onClose}
            aria-label={t('help.closeAria')}
          >
            <CloseIcon size={16} />
          </button>
        </div>
        <h2 id="help-title" className="help-title">
          {t('help.titleA')}
          <em>{t('help.titleEm')}</em>
          {t('help.titleB')}
        </h2>
        <div className="help-groups">
          {groups.map((group) => (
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
          <span>{t('help.footLocal')}</span>
          <span>{t('help.footCodec')}</span>
        </div>
      </div>
    </div>
  )
}
