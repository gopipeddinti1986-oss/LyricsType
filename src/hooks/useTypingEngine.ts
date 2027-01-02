import { useState, useEffect, useRef, useCallback } from 'react'
import type { LyricSegment, TypingMode, TypingMetrics } from '@/types'
import { advance, engineMetrics, initialEngine, typeInput } from '@/lib/typingEngine'

interface Props {
  segments: LyricSegment[]
  playbackTime: number
  playbackRunning?: boolean
  mode: TypingMode
  onLineComplete?: (lineIndex: number, lineText: string) => void
  onSongComplete?: (metrics: TypingMetrics) => void
  onCharacterTyped?: (char: string, isCorrect: boolean) => void
}
export function useTypingEngine({ segments, playbackTime, playbackRunning, mode, onLineComplete, onSongComplete, onCharacterTyped }: Props) {
  const [state, setState] = useState(initialEngine)
  const ref = useRef(state)
  const [isPaused, setIsPaused] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const accumulated = useRef(0), startedAt = useRef<number | null>(null)
  const [wpmHistory, setWpmHistory] = useState<number[]>([])
  const historyRef = useRef<number[]>([])
  const elapsedNow = useCallback(() => accumulated.current + (startedAt.current === null ? 0 : (performance.now() - startedAt.current) / 1000),[])
  const stopClock = useCallback(() => { accumulated.current = elapsedNow(); startedAt.current = null; setElapsed(accumulated.current) },[elapsedNow])
  const completed = useRef(false)
  const restart = useCallback(() => {
    ref.current = initialEngine(); setState(ref.current); completed.current = false
    accumulated.current = 0; startedAt.current = null; setElapsed(0); setIsPaused(false); setWpmHistory([]); historyRef.current = []
  }, [])
  useEffect(() => { restart() }, [segments, mode, restart])
  useEffect(() => {
    if (isPaused || state.done) stopClock()
    else if (ref.current.total > 0 && startedAt.current === null) startedAt.current = performance.now()
  }, [isPaused, state.done,stopClock])
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (startedAt.current === null) return
      const time = elapsedNow(); setElapsed(time)
      historyRef.current = [...historyRef.current, engineMetrics(ref.current, segments, time).netWpm]; setWpmHistory(historyRef.current)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [segments,elapsedNow])
  const commit = useCallback((next: typeof state) => {
    ref.current = next; setState(next)
    if (next.done && !completed.current) {
      completed.current = true; stopClock()
      const metrics = engineMetrics(next, segments, Math.max(accumulated.current, 1))
      onSongComplete?.({...metrics,wpmHistory:[...historyRef.current,metrics.netWpm]})
    }
  },[segments,stopClock,onSongComplete])
  const handleInput = (value: string) => {
    if (isPaused || ref.current.done || !segments.length) return
    if (mode === 'rhythm' && playbackRunning && playbackTime < segments[ref.current.line].time) return
    if (startedAt.current === null) startedAt.current = performance.now()
    const result = typeInput(ref.current, value, segments, mode)
    result.sounds.forEach(sound => onCharacterTyped?.(sound.char, sound.correct))
    if (result.completedLine) onLineComplete?.(ref.current.line, segments[ref.current.line].text)
    commit(result.state)
  }
  useEffect(() => {
    if (mode !== 'rhythm' || !playbackRunning || isPaused || !segments.length || ref.current.done || ref.current.total === 0) return
    let next = ref.current
    while (!next.done && playbackTime > (segments[next.line]?.endTime ?? Infinity) + .5) next = advance(next, segments)
    if (next !== ref.current) commit(next)
  }, [playbackTime, playbackRunning, mode, isPaused, segments,commit])
  return { currentLineIndex: state.line, inputBuffer: state.buffer, currentMetrics: engineMetrics(state, segments, elapsed), wpmHistory, isPaused, setIsPaused, isCompleted: state.done, handleInput, restart }
}
