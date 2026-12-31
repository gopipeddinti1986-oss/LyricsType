import { describe, expect, it } from 'vitest'
import { validateCoachAnalysis } from '../lib/coachValidation'
const valid = {
  summary: 'Use a steady pace.', overallGrade: 'B', weakKeys: ['a'], strengths: ['accuracy'],
  rhythmConsistency: 'More timing samples are needed.', recommendedDrills: [
    { title:'Target A', description: 'Practice common words.', sampleText:'calm pace' },
  ], actionableTips: ['Practice slowly.'],
}
describe('Groq response validation', () => {
  it('accepts the expected bounded response', () => expect(validateCoachAnalysis(valid)).toEqual(valid))
  it('rejects missing fields, invalid drills and invented grades', () => {
    expect(validateCoachAnalysis({ ...valid, recommendedDrills: [null] })).toBeNull()
    expect(validateCoachAnalysis({ ...valid, overallGrade: 'Z' })).toBeNull()
    expect(validateCoachAnalysis({ ...valid, weakKeys: [5] })).toBeNull()
    expect(validateCoachAnalysis({ summary: 'something' })).toBeNull()
  })
  it('rejects oversized strings or arrays', () => {
    expect(validateCoachAnalysis({ ...valid, summary: 'x'.repeat(1000) })).toBeNull()
    expect(validateCoachAnalysis({ ...valid, weakKeys: Array(10).fill('a') })).toBeNull()
  })
})
