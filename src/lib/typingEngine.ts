import type { LyricSegment, TypingMode } from '../types/index.js'
import { calculateTypingMetrics } from './wpmCalculator.js'

export function graphemes(value: string): string[] {
  return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value.normalize('NFC')), item => item.segment)
}
export interface EngineState {
  line: number
  buffer: string
  total: number
  correct: number
  incorrect: number
  committed: number
  stats: Record<string, { correct: number; incorrect: number }>
  done: boolean
}
export function initialEngine(): EngineState {
  return { line: 0, buffer: '', total: 0, correct: 0, incorrect: 0, committed: 0, stats: {}, done: false }
}
const matching = (buffer: string, text: string) => {
  const target = graphemes(text), typed = graphemes(buffer)
  return typed.filter((char, index) => char === target[index]).length
}
export function advance(s: EngineState, segments: LyricSegment[]): EngineState {
  if (s.done || !segments[s.line]) return s
  return { ...s, committed: s.committed + matching(s.buffer, segments[s.line].text), buffer: '', line: Math.min(s.line + 1, segments.length), done: s.line + 1 >= segments.length }
}
export function typeInput(s: EngineState, next: string, segments: LyricSegment[], mode: TypingMode): { state: EngineState; sounds: { char: string; correct: boolean }[]; completedLine: boolean } {
  const sounds: { char: string; correct: boolean }[] = []
  if (s.done || !segments[s.line]) return { state: s, sounds, completedLine: false }
  const target = graphemes(segments[s.line].text)
  const before = graphemes(s.buffer), after = graphemes(next)
  let prefix = 0
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix++
  let state = { ...s, buffer: before.slice(0, prefix).join(''), stats: { ...s.stats } }
  for (let i = prefix; i < Math.min(after.length, target.length); i++) {
    const expected = target[i], char = after[i], correct = char === expected
    const key = expected.toLocaleLowerCase()
    const stat = state.stats[key] || { correct: 0, incorrect: 0 }
    state.stats[key] = { correct: stat.correct + Number(correct), incorrect: stat.incorrect + Number(!correct) }
    state.total++
    if (correct) state.correct++; else state.incorrect++
    sounds.push({ char, correct })
    if (mode === 'challenge' && !correct) { state.buffer = ''; return { state, sounds, completedLine: false } }
    state.buffer += char
  }
  const filled = graphemes(state.buffer).length === target.length
  const canAdvance = filled && (mode !== 'practice' || matching(state.buffer, segments[s.line].text) === target.length)
  return { state: canAdvance ? advance(state, segments) : state, sounds, completedLine: canAdvance }
}
export function engineMetrics(s: EngineState, segments: LyricSegment[], elapsedSeconds: number) {
  const productive = s.committed + (segments[s.line] ? matching(s.buffer, segments[s.line].text) : 0)
  return calculateTypingMetrics({ totalTypedChars: s.total, correctChars: s.correct, incorrectChars: s.incorrect, errorsCount: s.incorrect, elapsedSeconds, totalTargetChars: segments.reduce((sum, seg) => sum + graphemes(seg.text).length, 0), characterStats: s.stats, productiveChars: productive })
}
