import type { Translator } from '../lib/i18n'
import { PlusIcon, ReelGraphic } from './Icons'

interface EmptyStageProps {
  hasLibrary: boolean
  fileCount: number
  onImport: () => void
  showShortcut: boolean
  t: Translator
}

export function EmptyStage({ hasLibrary, fileCount, onImport, showShortcut, t }: EmptyStageProps) {
  return (
    <div className={`empty-stage ${hasLibrary ? 'has-library' : ''}`}>
      <ReelGraphic className="empty-reel" />
      <div className="empty-content">
        <p className="empty-kicker">
          <span className="amber-dot" aria-hidden="true" />
          {hasLibrary ? t('empty.kickerOpen') : t('empty.kickerNoFilm')}
        </p>
        <h2 className="empty-title">
          {hasLibrary ? (
            <>
              {t('empty.titleChooseA')}
              <em>{t('empty.titleChooseEm')}</em>
              {t('empty.titleChooseB')}
            </>
          ) : (
            <>
              {t('empty.titleEmptyA')}
              <em>{t('empty.titleEmptyEm')}</em>
            </>
          )}
        </h2>
        <p className="empty-copy">
          {hasLibrary
            ? fileCount === 1
              ? t('empty.copyLibraryOne')
              : t('empty.copyLibraryMany', { count: fileCount })
            : t('empty.copyEmpty')}
        </p>
        {!hasLibrary && (
          <button type="button" className="empty-cta" onClick={onImport} data-testid="empty-import">
            <PlusIcon size={14} />
            <span>{t('empty.cta')}</span>
            {showShortcut && <kbd>⌘O</kbd>}
          </button>
        )}
        <p className="empty-hint">{hasLibrary ? t('empty.hintReady') : t('empty.hintDrop')}</p>
      </div>
    </div>
  )
}
