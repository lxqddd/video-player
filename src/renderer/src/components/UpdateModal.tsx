import { useCallback, useEffect, useRef, useState } from 'react'
import type { Locale, UpdateResult } from '../../../shared/types'
import { formatBytes } from '../lib/format'
import type { Translator } from '../lib/i18n'
import { CloseIcon, UpdateIcon } from './Icons'

interface UpdateModalProps {
  open: boolean
  onClose: () => void
  locale: Locale
  t: Translator
}

type Phase = { status: 'checking' } | { status: 'done'; result: UpdateResult }

type DisplayStatus = 'checking' | UpdateResult['status']

function fallbackResult(): UpdateResult {
  return {
    status: 'error',
    currentVersion: '',
    releasesUrl: 'https://github.com/lxqddd/video-player/releases'
  }
}

function titleParts(t: Translator, status: DisplayStatus): { a: string; em: string; b: string } {
  switch (status) {
    case 'checking':
      return {
        a: t('updates.titleCheckingA'),
        em: t('updates.titleCheckingEm'),
        b: t('updates.titleCheckingB')
      }
    case 'available':
      return {
        a: t('updates.titleAvailableA'),
        em: t('updates.titleAvailableEm'),
        b: t('updates.titleAvailableB')
      }
    case 'up-to-date':
      return {
        a: t('updates.titleCurrentA'),
        em: t('updates.titleCurrentEm'),
        b: t('updates.titleCurrentB')
      }
    case 'no-release':
      return {
        a: t('updates.titleNoReleaseA'),
        em: t('updates.titleNoReleaseEm'),
        b: t('updates.titleNoReleaseB')
      }
    default:
      return {
        a: t('updates.titleErrorA'),
        em: t('updates.titleErrorEm'),
        b: t('updates.titleErrorB')
      }
  }
}

function hintFor(t: Translator, status: UpdateResult['status']): string {
  switch (status) {
    case 'available':
      return t('updates.hintAvailable')
    case 'up-to-date':
      return t('updates.hintCurrent')
    case 'no-release':
      return t('updates.hintNoRelease')
    default:
      return t('updates.hintError')
  }
}

function archLabel(arch: string | undefined): string {
  if (arch === 'arm64') return 'Apple Silicon'
  if (arch === 'x64') return 'Intel'
  return arch ?? ''
}

function formatPublished(value: string | undefined, locale: Locale): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date)
}

export function UpdateModal({ open, onClose, locale, t }: UpdateModalProps) {
  const [phase, setPhase] = useState<Phase>({ status: 'checking' })
  const closeRef = useRef<HTMLButtonElement>(null)
  const requestRef = useRef(0)

  const runCheck = useCallback(() => {
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    setPhase({ status: 'checking' })

    const api = window.nocturne
    if (!api) {
      setPhase({ status: 'done', result: fallbackResult() })
      return
    }

    void api
      .checkForUpdates()
      .then((result) => {
        if (requestRef.current !== requestId) return
        setPhase({ status: 'done', result: result as UpdateResult })
      })
      .catch(() => {
        if (requestRef.current !== requestId) return
        setPhase({ status: 'done', result: fallbackResult() })
      })
  }, [])

  useEffect(() => {
    if (!open) return
    runCheck()
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      requestRef.current += 1
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [open, onClose, runCheck])

  if (!open) return null

  const result = phase.status === 'done' ? phase.result : null
  const displayStatus: DisplayStatus = result ? result.status : 'checking'
  const title = titleParts(t, displayStatus)
  const hint = result ? hintFor(t, result.status) : ''
  const latest = result?.latestVersion
  const published = formatPublished(result?.publishedAt, locale)

  const assets = result?.assets ?? []
  const arch = result?.arch ?? ''
  const primary =
    assets.find((asset) => asset.kind === 'dmg' && asset.arch === arch) ??
    assets.find((asset) => asset.kind === 'zip' && asset.arch === arch) ??
    assets.find((asset) => asset.arch === arch)
  const zip =
    primary && primary.kind === 'dmg'
      ? assets.find((asset) => asset.kind === 'zip' && asset.arch === arch)
      : undefined

  const openLink = (url: string | undefined) => {
    if (!url) return
    void window.nocturne?.openExternal(url)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="update-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        data-testid="update-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="help-head">
          <span className="help-kicker">{t('updates.kicker')}</span>
          <button
            ref={closeRef}
            type="button"
            className="ghost-icon"
            onClick={onClose}
            aria-label={t('updates.closeAria')}
            data-testid="updates-close"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <h2 id="update-title" className="help-title update-title" data-testid="updates-title">
          {title.a}
          <em>{title.em}</em>
          {title.b}
        </h2>

        {phase.status === 'checking' ? (
          <div className="update-checking" role="status" data-testid="updates-checking">
            <span className="update-pulse" aria-hidden="true" />
            <span>{t('updates.checking')}</span>
          </div>
        ) : result ? (
          <div className="update-body" data-testid="updates-body" data-status={result.status}>
            <p className="update-hint">{hint}</p>

            {result.status !== 'error' &&
              result.status !== 'no-release' &&
              (result.currentVersion || latest) && (
                <div className="update-versions" data-testid="update-versions">
                  <div className="update-version">
                    <span className="update-version-label">{t('updates.versionCurrent')}</span>
                    <span className="update-version-figure">
                      {result.currentVersion ? `v${result.currentVersion}` : '—'}
                    </span>
                  </div>
                  {latest && (
                    <>
                      <span className="update-version-arrow" aria-hidden="true">
                        →
                      </span>
                      <div
                        className={`update-version ${
                          result.status === 'available' ? 'is-fresh' : ''
                        }`}
                      >
                        <span className="update-version-label">
                          {t('updates.versionLatest')}
                        </span>
                        <span className="update-version-figure" data-testid="update-latest">
                          v{latest}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

            {result.status === 'available' && (
              <>
                {published && (
                  <p className="update-meta">{t('updates.published', { date: published })}</p>
                )}
                <div className="update-notes-wrap">
                  <div className="update-notes-head">{t('updates.notes')}</div>
                  <div className="update-notes" data-testid="update-notes">
                    {result.notes ? result.notes : t('updates.notesEmpty')}
                  </div>
                </div>
                <div className="update-downloads">
                  {primary ? (
                    <button
                      type="button"
                      className="update-primary"
                      data-testid="update-primary"
                      onClick={() => openLink(primary.url)}
                    >
                      <UpdateIcon size={15} />
                      <span>
                        {primary.kind === 'dmg'
                          ? t('updates.downloadMac', {
                              arch: archLabel(result.arch),
                              size: formatBytes(primary.size)
                            })
                          : t('updates.downloadZip', { size: formatBytes(primary.size) })}
                      </span>
                    </button>
                  ) : (
                    result.htmlUrl && (
                      <button
                        type="button"
                        className="update-primary"
                        data-testid="update-primary"
                        onClick={() => openLink(result.htmlUrl)}
                      >
                        <UpdateIcon size={15} />
                        <span>{t('updates.viewRelease')}</span>
                      </button>
                    )
                  )}
                  {zip && (
                    <button
                      type="button"
                      className="update-link"
                      data-testid="update-zip"
                      onClick={() => openLink(zip.url)}
                    >
                      {t('updates.downloadZip', { size: formatBytes(zip.size) })}
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : null}

        <div className="help-foot update-foot">
          <span>{t('updates.privacy')}</span>
          <span className="update-foot-actions">
            {result?.status === 'available' && result.htmlUrl && (
              <button
                type="button"
                className="update-link"
                data-testid="update-release-link"
                onClick={() => openLink(result.htmlUrl)}
              >
                {t('updates.viewRelease')}
              </button>
            )}
            {result?.status === 'no-release' && (
              <button
                type="button"
                className="update-link"
                onClick={() => openLink(result.releasesUrl)}
              >
                {t('updates.viewRelease')}
              </button>
            )}
            <button
              type="button"
              className="update-recheck"
              onClick={runCheck}
              disabled={phase.status === 'checking'}
              data-testid="update-recheck"
            >
              {phase.status === 'checking' ? t('updates.checking') : t('updates.recheck')}
            </button>
          </span>
        </div>
      </div>
    </div>
  )
}
