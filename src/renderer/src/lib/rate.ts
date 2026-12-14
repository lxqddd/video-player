import { clamp } from './format'

export const PLAYBACK_RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3] as const

export function stepRate(current: number, direction: 1 | -1): number {
  const index = PLAYBACK_RATES.findIndex((rate) => Math.abs(rate - current) < 0.001)
  if (index === -1) {
    const nearest = PLAYBACK_RATES.reduce((best, rate) =>
      Math.abs(rate - current) < Math.abs(best - current) ? rate : best
    )
    return nearest
  }
  return PLAYBACK_RATES[clamp(index + direction, 0, PLAYBACK_RATES.length - 1)]
}
