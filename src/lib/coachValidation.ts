import type { AICoachAnalysis } from '../types/index.js'

const text = (value: unknown, max = 800): value is string =>
  typeof value === 'string' && value.trim().length > 0 && value.length <= max
const list = (value: unknown, maxItems = 8, maxLength = 300): value is string[] =>
  Array.isArray(value) && value.length <= maxItems && value.every(item => text(item, maxLength))

// Untrusted model output must be validated before it reaches any UI.
export function validateCoachAnalysis(value: unknown): Omit<AICoachAnalysis, 'source'> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (!text(v.summary) || !text(v.rhythmConsistency) ||
      typeof v.overallGrade !== 'string' || !['S', 'A', 'B', 'C', 'D'].includes(v.overallGrade) ||
      !list(v.weakKeys, 8, 32) || !list(v.strengths) || !list(v.actionableTips) ||
      !Array.isArray(v.recommendedDrills) || v.recommendedDrills.length > 6 ||
      !v.recommendedDrills.every(drill => drill && typeof drill === 'object' &&
        text(drill.title, 120) && text(drill.description, 500) && text(drill.sampleText, 300))) return null
  return {
    summary: v.summary,
    overallGrade: v.overallGrade as AICoachAnalysis['overallGrade'],
    weakKeys: v.weakKeys,
    strengths: v.strengths,
    rhythmConsistency: v.rhythmConsistency,
    recommendedDrills: v.recommendedDrills.map(drill => ({
      title: drill.title, description: drill.description, sampleText: drill.sampleText,
    })),
    actionableTips: v.actionableTips,
  }
}
