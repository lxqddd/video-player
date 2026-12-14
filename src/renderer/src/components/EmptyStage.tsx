import { PlusIcon, ReelGraphic } from './Icons'

interface EmptyStageProps {
  hasLibrary: boolean
  fileCount: number
  onImport: () => void
  showShortcut: boolean
}

export function EmptyStage({ hasLibrary, fileCount, onImport, showShortcut }: EmptyStageProps) {
  return (
    <div className={`empty-stage ${hasLibrary ? 'has-library' : ''}`}>
      <ReelGraphic className="empty-reel" />
      <div className="empty-content">
        <p className="empty-kicker">
          <span className="amber-dot" aria-hidden="true" />
          {hasLibrary ? 'THE HOUSE IS OPEN' : 'NO FILM LOADED'}
        </p>
        <h2 className="empty-title">
          {hasLibrary ? (
            <>
              Choose a <em>reel</em> from the index.
            </>
          ) : (
            <>
              The reel is <em>empty.</em>
            </>
          )}
        </h2>
        <p className="empty-copy">
          {hasLibrary
            ? `The archive holds ${fileCount} ${fileCount === 1 ? 'reel' : 'reels'}. Select one to begin the screening.`
            : 'Import a folder of films to begin the screening.'}
        </p>
        {!hasLibrary && (
          <button type="button" className="empty-cta" onClick={onImport} data-testid="empty-import">
            <PlusIcon size={14} />
            <span>Import a folder</span>
            {showShortcut && <kbd>⌘O</kbd>}
          </button>
        )}
        <p className="empty-hint">
          {hasLibrary ? 'THE PROJECTOR IS WARM — TAKE YOUR SEAT' : 'OR DROP A FOLDER ANYWHERE IN THIS ROOM'}
        </p>
      </div>
    </div>
  )
}
