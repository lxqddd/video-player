import { useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import type { FlatItem } from '../lib/archive'
import type { Translator } from '../lib/i18n'
import { clamp, extensionOf, formatBytes, formatDimensions, formatRate, formatTime } from '../lib/format'
import { SpeedMenu } from './SpeedMenu'
import {
  ExitFullscreenIcon,
  ForwardIcon,
  FullscreenIcon,
  LoopIcon,
  PauseIcon,
  PipIcon,
  PlayIcon,
  RewindIcon,
  SkipBackIcon,
  SkipForwardIcon,
  VolumeIcon,
  VolumeMuteIcon
} from './Icons'

interface DeckProps {
  active: FlatItem | null
  isPlaying: boolean
  currentTime: number
  duration: number
  buffered: number
  rate: number
  volume: number
  muted: boolean
  isFullscreen: boolean
  autoplayNext: boolean
  dimensions: { width: number; height: number } | null
  pipSupported: boolean
  onTogglePlay: () => void
  onSeek: (time: number) => void
  onSkip: (seconds: number) => void
  onPrev: () => void
  onNext: () => void
  onRateChange: (rate: number) => void
  onVolumeChange: (volume: number) => void
  onToggleMute: () => void
  onToggleAutoplay: () => void
  onTogglePip: () => void
  onToggleFullscreen: () => void
  t: Translator
}

export function Deck({
  active,
  isPlaying,
  currentTime,
  duration,
  buffered,
  rate,
  volume,
  muted,
  isFullscreen,
  autoplayNext,
  dimensions,
  pipSupported,
  onTogglePlay,
  onSeek,
  onSkip,
  onPrev,
  onNext,
  onRateChange,
  onVolumeChange,
  onToggleMute,
  onToggleAutoplay,
  onTogglePip,
  onToggleFullscreen,
  t
}: DeckProps) {
  const [speedOpen, setSpeedOpen] = useState(false)
  const [dragRatio, setDragRatio] = useState<number | null>(null)
  const [hoverRatio, setHoverRatio] = useState<number | null>(null)
  const speedWrapRef = useRef<HTMLDivElement>(null)
  const scrubRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)

  const mediaDisabled = !active
  const hasDuration = duration > 0

  useEffect(() => {
    if (mediaDisabled) setSpeedOpen(false)
  }, [mediaDisabled])

  useEffect(() => {
    if (!speedOpen) return

    const onPointerDown = (event: PointerEvent) => {
      if (!speedWrapRef.current?.contains(event.target as Node)) {
        setSpeedOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSpeedOpen(false)
    }

    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [speedOpen])

  const ratioAt = (clientX: number): number => {
    const element = scrubRef.current
    if (!element) return 0
    const rect = element.getBoundingClientRect()
    return clamp((clientX - rect.left) / rect.width, 0, 1)
  }

  const seekToRatio = (ratio: number) => {
    if (!hasDuration) return
    onSeek(ratio * duration)
  }

  const handleScrubDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mediaDisabled || !hasDuration) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    draggingRef.current = true
    const ratio = ratioAt(event.clientX)
    setDragRatio(ratio)
    seekToRatio(ratio)
  }

  const handleScrubMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mediaDisabled) return
    const ratio = ratioAt(event.clientX)
    setHoverRatio(ratio)
    if (draggingRef.current) {
      setDragRatio(ratio)
      seekToRatio(ratio)
    }
  }

  const handleScrubUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const ratio = ratioAt(event.clientX)
    seekToRatio(ratio)
    setDragRatio(null)
  }

  const displayTime = dragRatio !== null && hasDuration ? dragRatio * duration : currentTime
  const playedRatio = clamp(hasDuration ? displayTime / duration : 0, 0, 1)
  const bufferedRatio = clamp(hasDuration ? buffered / duration : 0, 0, 1)
  const previewRatio = hoverRatio ?? dragRatio

  const specs = active
    ? [
        formatDimensions(dimensions?.width, dimensions?.height),
        formatBytes(active.size),
        extensionOf(active.name)
      ].filter((value): value is string => Boolean(value))
    : []

  return (
    <div className="deck">
      <div className="deck-top">
        <div className="deck-ident">
          <span className="deck-kicker">
            {active
              ? t('deck.reelKicker', { index: String(active.index).padStart(3, '0') })
              : t('deck.idleKicker')}
          </span>
          <span className="deck-name">{active ? active.name : t('deck.idleName')}</span>
        </div>
        <div className="deck-specs">
          {specs.length > 0 ? specs.join('  ·  ') : t('deck.specsFallback')}
        </div>
      </div>

      <div className="scrub-row">
        <span className="timecode">{formatTime(displayTime)}</span>
        <div
          ref={scrubRef}
          className={`scrub ${mediaDisabled ? 'is-disabled' : ''} ${dragRatio !== null ? 'is-dragging' : ''}`}
          role="slider"
          tabIndex={mediaDisabled || !hasDuration ? -1 : 0}
          aria-label={t('deck.seekAria')}
          aria-valuemin={0}
          aria-valuemax={Math.floor(duration)}
          aria-valuenow={Math.floor(currentTime)}
          aria-valuetext={formatTime(currentTime)}
          aria-disabled={mediaDisabled}
          onPointerDown={handleScrubDown}
          onPointerMove={handleScrubMove}
          onPointerUp={handleScrubUp}
          onPointerCancel={handleScrubUp}
          onPointerLeave={() => setHoverRatio(null)}
          data-testid="scrub"
        >
          <span className="scrub-rail" aria-hidden="true">
            <span className="scrub-buffered" style={{ width: `${bufferedRatio * 100}%` }} />
            <span className="scrub-played" style={{ width: `${playedRatio * 100}%` }} />
          </span>
          <span className="scrub-ticks" aria-hidden="true" />
          <span className="scrub-thumb" style={{ left: `${playedRatio * 100}%` }} aria-hidden="true" />
          {previewRatio !== null && hasDuration && (
            <span
              className="scrub-preview"
              style={{ left: `${clamp(previewRatio * 100, 6, 94)}%` }}
              aria-hidden="true"
            >
              {formatTime(previewRatio * duration)}
            </span>
          )}
        </div>
        <span className="timecode">{formatTime(duration)}</span>
      </div>

      <div className="deck-controls">
        <div className="transport">
          <button
            type="button"
            className="transport-button nav-button"
            onClick={onPrev}
            disabled={mediaDisabled}
            aria-label={t('deck.prev')}
            title={t('deck.prevTitle')}
          >
            <SkipBackIcon size={20} />
          </button>
          <button
            type="button"
            className="transport-button skip-button"
            onClick={() => onSkip(-10)}
            disabled={mediaDisabled}
            aria-label={t('deck.back10')}
            title={t('deck.back10Title')}
          >
            <RewindIcon size={17} />
            <span className="skip-label">10</span>
          </button>
          <button
            type="button"
            className={`play-button ${isPlaying ? 'is-playing' : ''}`}
            onClick={onTogglePlay}
            disabled={mediaDisabled}
            aria-label={isPlaying ? t('deck.pause') : t('deck.play')}
            title={isPlaying ? t('deck.pauseTitle') : t('deck.playTitle')}
            data-testid="play-button"
          >
            <span className="play-ring" aria-hidden="true" />
            {isPlaying ? <PauseIcon size={19} /> : <PlayIcon size={19} />}
          </button>
          <button
            type="button"
            className="transport-button skip-button"
            onClick={() => onSkip(10)}
            disabled={mediaDisabled}
            aria-label={t('deck.forward10')}
            title={t('deck.forward10Title')}
          >
            <ForwardIcon size={17} />
            <span className="skip-label">10</span>
          </button>
          <button
            type="button"
            className="transport-button nav-button"
            onClick={onNext}
            disabled={mediaDisabled}
            aria-label={t('deck.next')}
            title={t('deck.nextTitle')}
          >
            <SkipForwardIcon size={20} />
          </button>
        </div>

        <div className="deck-right">
          <button
            type="button"
            className={`autoplay-button ${autoplayNext ? 'is-on' : ''}`}
            onClick={onToggleAutoplay}
            aria-pressed={autoplayNext}
            aria-label={t('deck.autoplayAria')}
            title={t('deck.autoplayTitle')}
            data-testid="autoplay-button"
          >
            <LoopIcon size={14} />
            <span className="autoplay-label">{t('deck.autoplayLabel')}</span>
          </button>

          <div className={`rate-wrap ${speedOpen ? 'is-open' : ''}`} ref={speedWrapRef}>
            <button
              type="button"
              className="rate-button"
              onClick={() => setSpeedOpen((open) => !open)}
              aria-haspopup="menu"
              aria-expanded={speedOpen}
              title={t('deck.rateTitle')}
              data-testid="rate-button"
            >
              <span className="rate-micro">{t('deck.rateMicro')}</span>
              <span className="rate-figure">{formatRate(rate)}</span>
            </button>
            {speedOpen && (
              <SpeedMenu
                rate={rate}
                t={t}
                onSelect={(value) => {
                  onRateChange(value)
                  setSpeedOpen(false)
                }}
              />
            )}
          </div>

          <div className="volume-cluster">
            <button
              type="button"
              className="transport-button icon-button"
              onClick={onToggleMute}
              aria-label={muted ? t('deck.unmute') : t('deck.mute')}
              title={muted ? t('deck.unmuteTitle') : t('deck.muteTitle')}
            >
              {muted || volume === 0 ? (
                <VolumeMuteIcon size={16} />
              ) : (
                <VolumeIcon size={16} />
              )}
            </button>
            <input
              type="range"
              className="volume-slider"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(event) => onVolumeChange(Number(event.target.value))}
              aria-label={t('deck.volumeAria')}
              data-testid="volume"
            />
          </div>

          <span className="control-divider" aria-hidden="true" />

          {pipSupported && (
            <button
              type="button"
              className="transport-button icon-button pip-button"
              onClick={onTogglePip}
              disabled={mediaDisabled}
              aria-label={t('deck.pip')}
              title={t('deck.pip')}
            >
              <PipIcon size={16} />
            </button>
          )}

          <button
            type="button"
            className="transport-button icon-button fullscreen-button"
            onClick={onToggleFullscreen}
            disabled={mediaDisabled}
            aria-label={isFullscreen ? t('deck.exitFullscreen') : t('deck.fullscreen')}
            title={isFullscreen ? t('deck.exitFullscreenTitle') : t('deck.fullscreenTitle')}
            data-testid="fullscreen-button"
          >
            {isFullscreen ? <ExitFullscreenIcon size={16} /> : <FullscreenIcon size={16} />}
          </button>
        </div>
      </div>

      <div className="deck-foot">
        <span className="deck-hints">
          <span className="hint-pair">
            <kbd>SPACE</kbd> {t('deck.hintPlay')}
          </span>
          <span className="hint-pair">
            <kbd>←</kbd>
            <kbd>→</kbd> {t('deck.hintSeek')}
          </span>
          <span className="hint-pair">
            <kbd>,</kbd>
            <kbd>.</kbd> {t('deck.hintRate')}
          </span>
          <span className="hint-pair">
            <kbd>F</kbd> {t('deck.hintFullscreen')}
          </span>
        </span>
        <span className="deck-motto">{t('deck.motto')}</span>
      </div>
    </div>
  )
}
