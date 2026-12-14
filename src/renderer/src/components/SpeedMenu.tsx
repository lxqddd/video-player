import { formatRate } from '../lib/format'
import { PLAYBACK_RATES } from '../lib/rate'

interface SpeedMenuProps {
  rate: number
  onSelect: (rate: number) => void
}

export function SpeedMenu({ rate, onSelect }: SpeedMenuProps) {
  return (
    <div className="speed-menu" role="menu" aria-label="Playback rate">
      <div className="speed-menu-head">
        <span>PROJECTION RATE</span>
        <span className="speed-rule" aria-hidden="true" />
        <span className="speed-current">{formatRate(rate)}</span>
      </div>
      <div className="speed-options">
        {PLAYBACK_RATES.map((value) => {
          const active = Math.abs(value - rate) < 0.001
          return (
            <button
              key={value}
              type="button"
              role="menuitemradio"
              aria-checked={active}
              className={`speed-option ${active ? 'is-active' : ''}`}
              onClick={() => onSelect(value)}
              data-testid={`rate-${value}`}
            >
              <span className="speed-tick" aria-hidden="true" />
              <span>{formatRate(value)}</span>
            </button>
          )
        })}
      </div>
      <div className="speed-menu-foot">
        KEYS <kbd>,</kbd><kbd>.</kbd> TO NUDGE
      </div>
    </div>
  )
}
