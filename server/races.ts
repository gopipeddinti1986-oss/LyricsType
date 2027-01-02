import { randomBytes } from 'node:crypto'
import type pg from 'pg'
import type { Identity } from './auth.js'
import { transaction } from './db.js'
import { ensureProfile } from './account.js'
import { HttpError, string } from './validation.js'
import { CURATED_SONGS } from '../src/data/curatedSongs.js'
import { calculateRaceProgress, compareRacePlayers, isRaceInputAllowed, RACE_COUNTDOWN_MS, RACE_DURATION_MS, RACE_MAX_PLAYERS } from '../src/lib/raceRules.js'
import type { RaceRoomView } from '../src/types/index.js'

const codePattern = /^[A-Z2-9]{8}$/
function normalizeCode(code:unknown) {
  const v=string(code,8).toUpperCase()
  if(!codePattern.test(v))throw new HttpError(400,'Enter a valid 8-character room code.')
  return v
}
const randomCode = () => Array.from(randomBytes(8), n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
type RoomRow = {id:string; code:string; host_id:string; song_id:string; title:string; target:string; created_at:Date; starts_at:Date|null; ends_at:Date|null; cancelled:boolean }
async function findRoom(client:pg.PoolClient,code:string) {
  const room=(await client.query<RoomRow>('SELECT id,code,host_id,song_id,title,target,created_at,starts_at,ends_at,cancelled FROM lyrictype.race_rooms WHERE code=$1 FOR UPDATE',[code])).rows[0]
  if(!room)throw new HttpError(404,'Room not found.')
  return room
}
async function getMember(client:pg.PoolClient, room:RoomRow, user:Identity) {
  const member=(await client.query('SELECT user_id,entered,finished_at,left_at FROM lyrictype.race_players WHERE room_id=$1 AND user_id=$2',[room.id,user.id])).rows[0]
  if(!member || member.left_at)throw new HttpError(403,'Join this room first.')
  return member
}
function roomExpired(room:RoomRow, now=Date.now()) {
  return room.cancelled || (room.ends_at ? now>=room.ends_at.getTime() : now-room.created_at.getTime()>30*60000)
}
async function view(client:pg.PoolClient,room:RoomRow,user:Identity):Promise<RaceRoomView> {
  const member=await getMember(client,room,user)
  const rows=(await client.query('SELECT user_id,username,progress,accuracy,wpm,finished_at,left_at FROM lyrictype.race_players WHERE room_id=$1',[room.id])).rows
  const players=rows.map(r=>({id:r.user_id,username:r.username,progress:r.progress,accuracy:r.accuracy,wpm:r.wpm,finishedAt:r.finished_at?new Date(r.finished_at).toISOString():null,left:Boolean(r.left_at)}))
  const active=players.filter(p=>!p.left)
  const now=Date.now(), started=room.starts_at?.getTime()??null
  const status=room.cancelled?'cancelled':roomExpired(room,now)||(started!==null&&active.length>0&&active.every(p=>p.finishedAt))?'finished':started===null?'waiting':started>now?'countdown':'racing'
  return {code:room.code,hostId:room.host_id,songId:room.song_id,title:room.title,target:room.target,status,startsAt:started,endsAt:room.ends_at?.getTime()??null,serverTime:now,players:players.sort((a,b)=>Number(a.left)-Number(b.left)||compareRacePlayers(a,b)),myInput:member.entered}
}
export async function raceAction(user:Identity,action:string,body:Record<string,unknown>) {
  return transaction(async client=>{
    if(action==='raceCreate'){
      await ensureProfile(client,user)
      const song=CURATED_SONGS.find(s=>s.id===body.songId)
      if(!song)throw new HttpError(400,'Select an original practice track.')
      const recent=Number((await client.query('SELECT count(*) FROM lyrictype.race_rooms WHERE host_id=$1 AND created_at>now()-interval \'1 hour\'',[user.id])).rows[0].count)
      if(recent>=10)throw new HttpError(429,'Room creation limit reached. Try again later.')
      const username=(await client.query('SELECT username FROM lyrictype.profiles WHERE user_id=$1',[user.id])).rows[0].username
      const code=randomCode()
      const target=song.lyrics.map(l=>l.text).join(' ').normalize('NFC')
      const room=(await client.query<RoomRow>('INSERT INTO lyrictype.race_rooms(code,host_id,song_id,title,target) VALUES($1,$2,$3,$4,$5) RETURNING *',[code,user.id,song.id,song.title,target])).rows[0]
      await client.query('INSERT INTO lyrictype.race_players(room_id,user_id,username) VALUES($1,$2,$3)',[room.id,user.id,username])
      return view(client,room,user)
    }
    const code=normalizeCode(body.code)
    let room=await findRoom(client,code)
    if(action==='raceJoin'){
      await ensureProfile(client,user)
      const member=(await client.query('SELECT left_at FROM lyrictype.race_players WHERE room_id=$1 AND user_id=$2',[room.id,user.id])).rows[0]
      if(member&&!member.left_at)return view(client,room,user)
      if(room.starts_at || roomExpired(room))throw new HttpError(409,'This race is already started or closed.')
      const count=Number((await client.query('SELECT count(*) FROM lyrictype.race_players WHERE room_id=$1 AND left_at IS NULL',[room.id])).rows[0].count)
      if(count>=RACE_MAX_PLAYERS)throw new HttpError(409,'This room is full.')
      const username=(await client.query('SELECT username FROM lyrictype.profiles WHERE user_id=$1',[user.id])).rows[0].username
      await client.query('INSERT INTO lyrictype.race_players(room_id,user_id,username) VALUES($1,$2,$3) ON CONFLICT(room_id,user_id) DO UPDATE SET left_at=NULL,username=EXCLUDED.username',[room.id,user.id,username])
      return view(client,room,user)
    }
    const member=await getMember(client,room,user)
    if(action==='raceStart'){
      if(room.host_id!==user.id)throw new HttpError(403,'Only the host can start the race.')
      if(room.starts_at || roomExpired(room))throw new HttpError(409,'This race cannot be started.')
      const count=Number((await client.query('SELECT count(*) FROM lyrictype.race_players WHERE room_id=$1 AND left_at IS NULL',[room.id])).rows[0].count)
      if(count<2)throw new HttpError(409,'At least two players are required.')
      room=(await client.query<RoomRow>('UPDATE lyrictype.race_rooms SET starts_at=now()+($2::int * interval \'1 millisecond\'),ends_at=now()+($3::int * interval \'1 millisecond\') WHERE id=$1 RETURNING *',[room.id,RACE_COUNTDOWN_MS,RACE_COUNTDOWN_MS+RACE_DURATION_MS])).rows[0]
    } else if(action==='raceProgress'){
      if(!room.starts_at||roomExpired(room))return view(client,room,user)
      const entered=string(body.entered,1500,0).normalize('NFC')
      const elapsed=Date.now()-room.starts_at.getTime()
      if (!member.finished_at&&entered!==member.entered) {
        if(!isRaceInputAllowed(room.target,entered,elapsed))throw new HttpError(400,'Race input is too early, too long, or too fast.')
        const m=calculateRaceProgress(room.target,entered,elapsed)
        await client.query('UPDATE lyrictype.race_players SET entered=$3,progress=$4,accuracy=$5,wpm=$6,updated_at=now(),finished_at=CASE WHEN $7::boolean THEN now() ELSE NULL END WHERE room_id=$1 AND user_id=$2 AND finished_at IS NULL AND left_at IS NULL',[room.id,user.id,entered,m.progress,m.accuracy,m.wpm,m.completed])
      }
    } else if(action==='raceLeave'){
      if(room.host_id===user.id && !room.starts_at)await client.query('UPDATE lyrictype.race_rooms SET cancelled=true WHERE id=$1',[room.id])
      await client.query('UPDATE lyrictype.race_players SET left_at=now() WHERE room_id=$1 AND user_id=$2',[room.id,user.id])
      return {left:true}
    } else if(action!=='raceState')throw new HttpError(400,'Unknown race action.')
    return view(client,room,user)
  })
}
