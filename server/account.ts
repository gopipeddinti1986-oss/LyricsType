import type pg from 'pg'
import type { Identity } from './auth.js'
import { database, transaction } from './db.js'
import { HttpError, object, preferencePatch, session, string } from './validation.js'
import type { TypingSessionRecord } from '../src/types/index.js'
export async function ensureProfile(client: Pick<pg.PoolClient,'query'>,user:Identity) {
  await client.query('INSERT INTO lyrictype.profiles(user_id,username) VALUES($1,$2) ON CONFLICT DO NOTHING',[user.id,user.name])
}
async function insertSession(client: Pick<pg.PoolClient,'query'>,r:TypingSessionRecord) {
  await client.query(`INSERT INTO lyrictype.sessions(user_id,id,song_id,song_title,song_artist,mode,metrics,created_at)
  VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8) ON CONFLICT (user_id,id) DO NOTHING`,[r.userId,r.id,r.songId,r.songTitle,r.songArtist,r.mode,JSON.stringify(r.metrics),r.createdAt])
}
export function sessionRow(r: Record<string,any>): TypingSessionRecord {
  return {id:r.id,userId:r.user_id,songId:r.song_id,songTitle:r.song_title,songArtist:r.song_artist,mode:r.mode,metrics:r.metrics,createdAt:new Date(r.created_at).toISOString()}
}
export async function syncAccount(user:Identity,body:Record<string,unknown>) {
  const records=body.sessions??[]
  const favs=body.favorites??[]
  if (!Array.isArray(records)||records.length>50||!Array.isArray(favs)||favs.length>200) throw new HttpError(400,'Invalid synchronization batch.')
  const sessions=records.map(r=>session(r,user.id))
  const preferences=preferencePatch(body.preferences??{})
  const favorites=favs.map(raw=>{
    const r=object(raw)
    if(typeof r.active!=='boolean')throw new HttpError(400,'Invalid favorite.')
    return {songId:string(r.songId,200),active:r.active}
  })
  return transaction(async client=>{
    await ensureProfile(client,user)
    for (const r of sessions) await insertSession(client,r)
    if(Object.keys(preferences).length) await client.query('UPDATE lyrictype.profiles SET preferences=preferences || $2::jsonb,updated_at=now() WHERE user_id=$1',[user.id,JSON.stringify(preferences)])
    for(const r of favorites) await client.query('INSERT INTO lyrictype.favorites(user_id,song_id,active) VALUES($1,$2,$3) ON CONFLICT(user_id,song_id) DO UPDATE SET active=EXCLUDED.active,updated_at=now()',[user.id,r.songId,r.active])
    const profile=(await client.query('SELECT username,bio,preferences,created_at FROM lyrictype.profiles WHERE user_id=$1',[user.id])).rows[0]
    const rows=(await client.query('SELECT id,user_id,song_id,song_title,song_artist,mode,metrics,created_at FROM lyrictype.sessions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 200',[user.id])).rows
    const favoritesRows=(await client.query('SELECT song_id FROM lyrictype.favorites WHERE user_id=$1 AND active=true ORDER BY song_id LIMIT 500',[user.id])).rows
    return {profile:{...profile,createdAt:new Date(profile.created_at).toISOString()},sessions:rows.map(sessionRow),favorites:favoritesRows.map(r=>r.song_id),acceptedIds:sessions.map(r=>r.id)}
  })
}
export async function editProfile(user:Identity,body:Record<string,unknown>) {
  const username=string(body.username,60).trim(),bio=string(body.bio??'',300,0).trim()
  if (!username) throw new HttpError(400,'Enter a username.')
  await ensureProfile(database(),user)
  await database().query('UPDATE lyrictype.profiles SET username=$2,bio=$3,updated_at=now() WHERE user_id=$1',[user.id,username,bio])
  return {username,bio}
}
