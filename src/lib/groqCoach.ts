import type { TypingMetrics, AICoachAnalysis } from '@/types'
import { cloudRequest, getCloudIdentity } from '@/lib/neonAuth'
import { syncCloudSessions } from '@/lib/cloudSessions'
import { validateCoachAnalysis } from './coachValidation'

export async function analyzeTypingSession(
  metrics: TypingMetrics,
  songTitle: string,
  songArtist: string,
  sessionId?: string,
  userId?: string
): Promise<AICoachAnalysis> {

  // Compute character weakness from actual typed character statistics
  const weakKeysList = Object.entries(metrics.characterStats || {})
    .filter(([_, stats]) => stats.incorrect > 0)
    .sort((a, b) => b[1].incorrect - a[1].incorrect)
    .map(([char]) => char)
    .slice(0, 5)

  // Grade calculation
  let grade: AICoachAnalysis['overallGrade'] = 'B'
  if (metrics.netWpm >= 85 && metrics.accuracy >= 97) grade = 'S'
  else if (metrics.netWpm >= 65 && metrics.accuracy >= 94) grade = 'A'
  else if (metrics.netWpm >= 45 && metrics.accuracy >= 88) grade = 'B'
  else if (metrics.netWpm >= 30) grade = 'C'
  else grade = 'D'

  // Groq is accessed only by an authenticated server-side endpoint. The
  // local fallback is always labeled separately and never sent to the provider.
  if(sessionId && userId && userId===getCloudIdentity() && navigator.onLine){
    try{
      await syncCloudSessions(userId)
      // A previous sync may have started before the just-completed session was saved.
      await syncCloudSessions(userId)
      const data=await cloudRequest<unknown>('coach',{sessionId},userId)
      const validated=validateCoachAnalysis(data)
      if(validated)return {...validated,source:'groq'}
    }catch{}
  }

  // 3. Fallback intelligent heuristic coach analysis based on true typing statistics
  return generateHeuristicAnalysis(metrics, songTitle, songArtist, weakKeysList, grade)
}

function generateHeuristicAnalysis(
  metrics: TypingMetrics,
  songTitle: string,
  songArtist: string,
  weakKeys: string[],
  grade: AICoachAnalysis['overallGrade']
): AICoachAnalysis {
  const isHighAccuracy = metrics.accuracy >= 95
  const isSpeedy = metrics.netWpm >= 60

  const summary = isHighAccuracy
    ? `Impressive precision on "${songTitle}"! You sustained ${metrics.accuracy}% accuracy while maintaining a net cadence of ${metrics.netWpm} WPM.`
    : `Good effort on "${songTitle}". Your rhythm showed bursts of speed (${metrics.grossWpm} Gross WPM), but unforced errors lowered your net output to ${metrics.netWpm} WPM.`

  const strengths = []
  if (metrics.accuracy >= 92) strengths.push('High keystroke accuracy and clean finger placement')
  if (metrics.grossWpm > 50) strengths.push('Fluid burst typing during fast lyrical bridges')
  if (metrics.completionRate >= 90) strengths.push('Strong stamina throughout the track')
  if (strengths.length === 0) strengths.push('Steadily developing musical rhythm recognition')

  const recommendedDrills = []

  if (weakKeys.length > 0) {
    const keyTargets = weakKeys.slice(0, 3).join(', ')
    recommendedDrills.push({
      title: `Finger Targeting Drill (${keyTargets.toUpperCase()})`,
      description: `Targeting your most frequent misfires: keys [${keyTargets}].`,
      sampleText: `${weakKeys[0] || 't'}est ${weakKeys[1] || 'r'}hythm ${weakKeys[2] || 'e'}xcellence ${weakKeys[0] || 't'}actical`,
    })
  }

  recommendedDrills.push({
    title: isSpeedy ? 'Syncopated Tempo Sprint' : 'Cadence Metronome Practice',
    description: isSpeedy
      ? 'Try a faster authorized practice track.'
      : 'Focus on smooth keystrokes without rushing the lyric beats.',
    sampleText: 'music rhythm harmony tempo melody symphony cadence pulse',
  })

  return {
    source: 'local',
    summary,
    overallGrade: grade,
    weakKeys,
    strengths,
    rhythmConsistency: isHighAccuracy
      ? 'Your session accuracy was high; timing consistency requires sampled speed data.'
      : 'Focus on accuracy before increasing speed.',
    recommendedDrills,
    actionableTips: [
      'Keep your eyes on the upcoming line rather than the character currently under your cursor.',
      'Maintain continuous finger hovering over the home row to minimize travel distance.',
      'In Rhythm mode, let the beat guide your keystroke tempo.',
    ],
  }
}
