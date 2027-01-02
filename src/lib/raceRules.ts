import { graphemes } from './typingEngine.js'

export const RACE_COUNTDOWN_MS = 5000
export const RACE_DURATION_MS = 10 * 60 * 1000
export const RACE_MAX_PLAYERS = 8

export interface RaceProgress {
  correctPrefix: number
  total: number
  progress: number
  accuracy: number
  wpm: number
  completed: boolean
}

// A race uses identical original text for everyone; every character must be
// corrected before the participant can finish. Results never use a client-sent WPM.
export function calculateRaceProgress(target: string, entered: string, elapsedMs: number): RaceProgress {
  const expected = graphemes(target)
  const typed = graphemes(entered)
  const count = Math.min(expected.length, typed.length)
  let correct = 0
  let correctPrefix = 0
  for (let i = 0; i < count; i++) {
    if (typed[i] === expected[i]) {
      correct++
      if (correctPrefix === i) correctPrefix++
    }
  }
  const completed = expected.length > 0 && typed.length === expected.length && correctPrefix === expected.length
  return {
    correctPrefix,
    total: expected.length,
    progress: expected.length ? Math.floor(correctPrefix / expected.length * 100) : 0,
    accuracy: typed.length ? Math.round(correct / typed.length * 100) : 100,
    wpm: elapsedMs > 0 ? Math.floor((correctPrefix / 5) * 60000 / Math.max(elapsedMs, 1000)) : 0,
    completed,
  }
}

export function isRaceInputAllowed(target: string, entered: string, elapsedMs: number): boolean {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0 || elapsedMs > RACE_DURATION_MS || !target) return false
  const length = graphemes(entered).length
  // Bound size and impossible speeds. This is a sanity check, not full anti-cheat.
  return length <= graphemes(target).length && length <= Math.ceil(elapsedMs / 1000 * 20) + 2
}

export function compareRacePlayers(a: { finishedAt: string | null; progress: number; id: string }, b: { finishedAt: string | null; progress: number; id: string }) {
  if (a.finishedAt !== null && b.finishedAt === null) return -1
  if (a.finishedAt === null && b.finishedAt !== null) return 1
  if (a.finishedAt && b.finishedAt) return Date.parse(a.finishedAt) - Date.parse(b.finishedAt) || a.id.localeCompare(b.id)
  return b.progress - a.progress || a.id.localeCompare(b.id)
}
