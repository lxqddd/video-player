import type { Translator } from '../lib/i18n'

interface DropVeilProps {
  t: Translator
}

export function DropVeil({ t }: DropVeilProps) {
  return (
    <div className="drop-veil" aria-hidden="true">
      <div className="drop-frame">
        <span className="drop-kicker">
          <span className="amber-dot" />
          {t('drop.kicker')}
        </span>
        <p>
          {t('drop.titleA')}
          <em>{t('drop.titleEm')}</em>
        </p>
        <span className="drop-sub">{t('drop.sub')}</span>
      </div>
    </div>
  )
}
