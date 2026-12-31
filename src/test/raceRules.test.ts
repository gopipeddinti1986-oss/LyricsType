import { describe, expect, it } from 'vitest'
import { calculateRaceProgress, compareRacePlayers, isRaceInputAllowed } from '../lib/raceRules'

describe('private race progress', () => {
  it('requires the entire exact text to finish', () => {
    expect(calculateRaceProgress('abcd', 'abXd', 1000)).toMatchObject({ correctPrefix: 2, progress: 50, accuracy: 75, completed: false })
    expect(calculateRaceProgress('abcd', 'abcd', 20000)).toMatchObject({ progress: 100, completed: true })
    expect(calculateRaceProgress('abcd', 'abcde', 1000).completed).toBe(false)
  })
  it('counts Unicode graphemes rather than individual code units', () => {
    expect(calculateRaceProgress('కా ఆ', 'కా', 1000)).toMatchObject({ total: 3, correctPrefix: 1, progress: 33 })
    expect(calculateRaceProgress('é', 'é', 1000).completed).toBe(true)
  })
  it('rejects pre-start, oversized, implausible and expired inputs', () => {
    expect(isRaceInputAllowed('hello', 'h', 0)).toBe(false)
    expect(isRaceInputAllowed('hello', 'hello!', 3000)).toBe(false)
    expect(isRaceInputAllowed('hello hello', 'hello hello', 100)).toBe(false)
    expect(isRaceInputAllowed('hello', 'hello', 601000)).toBe(false)
    expect(isRaceInputAllowed('hello', 'hello', 3000)).toBe(true)
  })
  it('ranks by server finish timestamp, then progress', () => {
    const players = [{ id: '3', progress: 99, finishedAt: null }, { id: '2', progress: 100, finishedAt:'2026-12-31T00:01:02Z' }, { id: '1', progress: 100, finishedAt:'2026-12-31T00:01:01Z' }]
    expect(players.sort(compareRacePlayers).map(p=>p.id)).toEqual(['1','2','3'])
  })
})
