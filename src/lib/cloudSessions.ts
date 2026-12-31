import { supabase } from './supabase'
import type { TypingSessionRecord } from '@/types'
import { loadStoredSessions, saveStoredSession } from './storage'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export async function saveCloudSession(record: TypingSessionRecord) {
  if (!supabase || !record.userId || !uuid.test(record.userId) || !uuid.test(record.id)) return
  const m=record.metrics
  const {error} = await supabase.from('typing_sessions').upsert({id:record.id,user_id:record.userId,song_title:record.songTitle,song_artist:record.songArtist,mode:record.mode,gross_wpm:m.grossWpm,net_wpm:m.netWpm,accuracy:m.accuracy,total_typed_chars:m.totalTypedChars,correct_chars:m.correctChars,incorrect_chars:m.incorrectChars,errors_count:m.errorsCount,elapsed_seconds:m.elapsedSeconds,completion_rate:m.completionRate,character_stats:m.characterStats,created_at:record.createdAt},{onConflict:'id',ignoreDuplicates:true})
  if(error) throw error
}
export async function syncCloudSessions(userId:string) {
  if(!supabase) return
  // Only sessions already owned by this account, never another user's local history.
  for(const record of loadStoredSessions().filter(r=>r.userId===userId)) await saveCloudSession(record)
  const {data,error}=await supabase.from('typing_sessions').select('*').eq('user_id',userId).order('created_at',{ascending:false}).limit(200)
  if(error)throw error
  for(const r of [...(data||[])].reverse()) {
    if(loadStoredSessions().some(s=>s.id===r.id)) continue
    saveStoredSession({id:r.id,userId:r.user_id,songId:r.song_id||'',songTitle:r.song_title,songArtist:r.song_artist,mode:r.mode,createdAt:r.created_at,metrics:{grossWpm:r.gross_wpm,netWpm:r.net_wpm,accuracy:Number(r.accuracy),totalTypedChars:r.total_typed_chars,correctChars:r.correct_chars,incorrectChars:r.incorrect_chars,errorsCount:r.errors_count,elapsedSeconds:r.elapsed_seconds,completionRate:Number(r.completion_rate),characterStats:r.character_stats||{}}})
  }
}
