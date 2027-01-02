// @vitest-environment node
import {beforeAll,afterAll,describe,it,expect,vi} from 'vitest'
import {readFile} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
const state=vi.hoisted(()=>({db:null as any}))
vi.mock('../../server/db',()=>({
  database:()=>state.db,
  transaction:async(fn:(client:any)=>Promise<unknown>)=>{
    await state.db.exec('BEGIN')
    try{const r=await fn(state.db);await state.db.exec('COMMIT');return r}
    catch(e){await state.db.exec('ROLLBACK');throw e}
  },
}))
import { syncAccount } from '../../server/account'
import { raceAction } from '../../server/races'
import { getCoach } from '../../server/coach'
import type { RaceRoomView } from '../types'
const a={id:'qa-a',name:'Alice QA',email:'qa-a@example.com'},b={id:'qa-b',name:'Bob QA',email:'qa-b@example.com'},c={id:'qa-c',name:'Carol QA',email:'qa-c@example.com'}
const record={id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',userId:a.id,songId:'morning-flow',songTitle:'Morning Flow',songArtist:'LyricsType Studio',mode:'normal',createdAt:new Date().toISOString(),metrics:{grossWpm:60,netWpm:60,accuracy:100,totalTypedChars:10,correctChars:10,incorrectChars:0,errorsCount:0,elapsedSeconds:2,completionRate:100,characterStats:{a:{correct:10,incorrect:0}},wpmHistory:[60]}}
beforeAll(async()=>{
  state.db=new PGlite()
  await state.db.exec(await readFile(new URL('../../database/neon.sql',import.meta.url),'utf8'))
  await state.db.exec(await readFile(new URL('../../database/002_coach_rate_limits.sql',import.meta.url),'utf8'))
},30000)
afterAll(async()=>{await state.db?.close()})
describe('real Postgres SQL account, race and coach integration',()=>{
  it('syncs account data idempotently while rejecting another user’s history',async()=>{
    const first=await syncAccount(a,{sessions:[record],preferences:{theme:'light'},favorites:[{songId:'morning-flow',active:true}]})
    expect(first.sessions).toHaveLength(1)
    expect(first.profile.preferences.theme).toBe('light')
    expect(first.favorites).toEqual(['morning-flow'])
    const second=await syncAccount(a,{sessions:[record]})
    expect(second.sessions).toHaveLength(1)
    expect(second.favorites).toEqual(['morning-flow'])
    expect((await syncAccount(b,{})).sessions).toEqual([])
    await expect(syncAccount(b,{sessions:[record]})).rejects.toMatchObject({status:403})
    expect((await syncAccount(b,{})).favorites).toEqual([])
  })
  it('lets two actual account identities race with server-verified room access and finishing order',async()=>{
    const room=await raceAction(a,'raceCreate',{songId:'morning-flow'}) as RaceRoomView
    await expect(raceAction(b,'raceState',{code:room.code})).rejects.toMatchObject({status:403})
    await expect(raceAction(a,'raceStart',{code:room.code})).rejects.toMatchObject({status:409})
    const joined=await raceAction(b,'raceJoin',{code:room.code}) as RaceRoomView
    expect(joined.players).toHaveLength(2)
    await expect(raceAction(b,'raceStart',{code:room.code})).rejects.toMatchObject({status:403})
    const started=await raceAction(a,'raceStart',{code:room.code}) as RaceRoomView
    expect(started.status).toBe('countdown')
    await expect(raceAction(c,'raceJoin',{code:room.code})).rejects.toMatchObject({status:409})
    await expect(raceAction(a,'raceProgress',{code:room.code,entered:room.target})).rejects.toMatchObject({status:400})
    // Simulate passage of time in the isolated test database, not in production.
    await state.db.query("UPDATE lyrictype.race_rooms SET starts_at=now()-interval '30 seconds',ends_at=now()+interval '5 minutes' WHERE code=$1",[room.code])
    const first=await raceAction(a,'raceProgress',{code:room.code,entered:room.target}) as RaceRoomView
    expect(first.players[0].progress).toBe(100)
    expect(first.status).toBe('racing')
    const finish=await raceAction(b,'raceProgress',{code:room.code,entered:room.target}) as RaceRoomView
    expect(finish.status).toBe('finished')
    expect(finish.players.map(p=>p.id)).toEqual([a.id,b.id])
    expect(finish.players.every(p=>p.finishedAt&&p.progress===100)).toBe(true)
  })
  it('only calls the model for an owned saved session, validates and reuses a cached response',async()=>{
    const providerResult={summary:'Steady practice.',overallGrade:'B',weakKeys:['a'],strengths:['Accuracy'],rhythmConsistency:'Timing varied.',recommendedDrills:[{title:'Key practice',description:'Practice slow words.',sampleText:'calm pace'}],actionableTips:['Practice slowly.']}
    const provider=vi.fn(async()=>Response.json({choices:[{message:{content:JSON.stringify(providerResult)}}]}))
    vi.stubGlobal('fetch',provider);vi.stubEnv('GROQ_API_KEY','test-only-placeholder')
    try{
      await expect(getCoach(b,{sessionId:record.id})).rejects.toMatchObject({status:404})
      expect(provider).not.toHaveBeenCalled()
      expect(await getCoach(a,{sessionId:record.id})).toEqual({...providerResult,source:'groq'})
      expect(await getCoach(a,{sessionId:record.id})).toEqual({...providerResult,source:'groq'})
      expect(provider).toHaveBeenCalledTimes(1)
    }finally{vi.unstubAllGlobals();vi.unstubAllEnvs()}
  })
})
