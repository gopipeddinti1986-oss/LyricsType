import { cloudRequest, getCloudIdentity } from './neonAuth'
import { applyCloudSnapshot, pendingChanges, unsyncedSessions, getStorageScope } from './storage'
import type { TypingSessionRecord, UserPreferences } from '@/types'
export type CloudSnapshot={profile:{username:string;bio:string;preferences:Partial<UserPreferences>;createdAt:string};sessions:TypingSessionRecord[];favorites:string[];acceptedIds:string[]}
const active=new Map<string,Promise<CloudSnapshot>>()
export async function syncCloudSessions(userId:string):Promise<CloudSnapshot>{
  if(active.has(userId))return active.get(userId)!
  const task=(async()=>{
    const changes=pendingChanges(userId)
    const preferences=Object.fromEntries(Object.entries(changes.preferences).map(([k,v])=>[k,v.value]))
    const favorites=Object.entries(changes.favorites).map(([songId,v])=>({songId,active:v.value}))
    const result=await cloudRequest<CloudSnapshot>('sync',{sessions:unsyncedSessions(userId),preferences,favorites},userId)
    if(getCloudIdentity()===userId&&getStorageScope()===userId)applyCloudSnapshot(userId,changes,result)
    return result
  })()
  active.set(userId,task)
  try{return await task}finally{active.delete(userId)}
}
export async function saveCloudSession(record:TypingSessionRecord){
  if(record.userId && record.userId===getCloudIdentity())await syncCloudSessions(record.userId)
}
