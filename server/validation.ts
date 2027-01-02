import type { TypingSessionRecord, TypingMetrics, UserPreferences } from '../src/types/index.js'
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new HttpError(400, 'Invalid request data.')
  return value as Record<string, unknown>
}
export function string(value: unknown, max: number, min = 1): string {
  if (typeof value !== 'string' || value.length < min || value.length > max || value.includes('\u0000')) throw new HttpError(400, 'Invalid text value.')
  return value
}
export function number(value: unknown, max: number, min = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) throw new HttpError(400, 'Invalid numeric value.')
  return value
}
export function uuid(value: unknown) {
  const v = string(value, 36)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) throw new HttpError(400, 'Invalid identifier.')
  return v
}
export function metrics(input: unknown): TypingMetrics {
  const m = object(input)
  const stats = object(m.characterStats)
  const entries = Object.entries(stats)
  if (entries.length > 500) throw new HttpError(400, 'Too many character statistics.')
  const charStats = Object.fromEntries(entries.map(([k, value]) => {
    const v = object(value)
    return [string(k, 64), { correct: number(v.correct, 1000000), incorrect: number(v.incorrect, 1000000) }]
  }))
  const totalTypedChars = number(m.totalTypedChars, 1000000)
  const correctChars = number(m.correctChars, 1000000)
  const incorrectChars = number(m.incorrectChars, 1000000)
  if (correctChars + incorrectChars !== totalTypedChars) throw new HttpError(400, 'Inconsistent typing metrics.')
  const elapsedSeconds = number(m.elapsedSeconds, 86400)
  const grossWpm = number(m.grossWpm, 12000000)
  const netWpm = number(m.netWpm, 12000000)
  if (grossWpm < netWpm) throw new HttpError(400, 'Inconsistent typing speed.')
  const accuracy = number(m.accuracy, 100)
  const expectedAccuracy = totalTypedChars ? correctChars / totalTypedChars * 100 : 100
  if (Math.abs(accuracy - expectedAccuracy) > 0.2) throw new HttpError(400, 'Inconsistent accuracy.')
  if (m.wpmHistory !== undefined && (!Array.isArray(m.wpmHistory) || m.wpmHistory.length > 3600)) throw new HttpError(400, 'Invalid speed samples.')
  const wpmHistory = m.wpmHistory === undefined ? undefined : (m.wpmHistory as unknown[]).map(v=>number(v,12000000))
  return { grossWpm, netWpm, accuracy, totalTypedChars, correctChars, incorrectChars, errorsCount: number(m.errorsCount,1000000), elapsedSeconds, completionRate:number(m.completionRate,100), characterStats:charStats, wpmHistory }
}
export function session(input: unknown, userId: string): TypingSessionRecord {
  const r = object(input)
  if (r.userId !== undefined && r.userId !== userId) throw new HttpError(403, 'This session belongs to a different account.')
  const date = new Date(string(r.createdAt, 60))
  if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000) throw new HttpError(400,'Invalid session date.')
  const mode = string(r.mode, 20)
  if (!['normal','rhythm','challenge','practice'].includes(mode)) throw new HttpError(400,'Invalid practice mode.')
  return {id:uuid(r.id), userId, songId:string(r.songId,200), songTitle:string(r.songTitle,300), songArtist:string(r.songArtist,300,0), mode:mode as TypingSessionRecord['mode'], metrics:metrics(r.metrics), createdAt:date.toISOString()}
}
export function preferencePatch(input: unknown): Partial<UserPreferences> {
  const p = object(input)
  const allowed = {
    theme:['spotify','monkeytype','cyberpunk','synthwave','light'],
    soundEffect:['mechanical','thock','typewriter','beep','off'],
    fontSize:['small','medium','large','huge'],
    wpmStandard:['standard5','actualWords']
  }
  const booleans = ['distractionFree','showVirtualKeyboard','highlightCurrentWord','autoScroll']
  const result: Record<string,unknown> = {}
  for(const [k,v] of Object.entries(p)) {
    if (Object.hasOwn(allowed,k) && typeof v==='string' && (allowed[k as keyof typeof allowed] as string[]).includes(v)) result[k]=v
    else if(booleans.includes(k) && typeof v==='boolean')result[k]=v
    else if(k==='soundVolume')result[k]=number(v,1)
    else throw new HttpError(400,'Invalid preference.')
  }
  return result as Partial<UserPreferences>
}
