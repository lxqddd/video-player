const PREFIX = 'nocturne.v1.'

export interface ResumeEntry {
  time: number
  duration: number
  updatedAt: number
}

export type ResumeMap = Record<string, ResumeEntry>

export function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    if (raw === null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeStored<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Private browsing or a full quota — persistence is best-effort.
  }
}

export function readResumeMap(): ResumeMap {
  const stored = readStored<ResumeMap>('resume', {})
  return stored && typeof stored === 'object' ? stored : {}
}

export function writeResumeEntry(
  map: ResumeMap,
  path: string,
  time: number,
  duration: number
): ResumeMap {
  const next = { ...map }
  if (!Number.isFinite(duration) || duration <= 0 || time < 3 || time > duration - 4) {
    delete next[path]
  } else {
    next[path] = { time, duration, updatedAt: Date.now() }
  }
  writeStored('resume', next)
  return next
}
