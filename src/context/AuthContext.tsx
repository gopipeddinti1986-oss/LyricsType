import React, { createContext,useContext,useEffect,useState,useRef,useCallback } from 'react'
import { authClient, setCloudIdentity, getCloudIdentity, cloudRequest } from '@/lib/neonAuth'
import { syncCloudSessions } from '@/lib/cloudSessions'
import type { UserProfile } from '@/types'
import { CLOUD_DIRTY, loadStoredPreferences, loadStoredSessions, setStorageScope } from '@/lib/storage'

type SyncStatus='guest'|'syncing'|'synced'|'offline'|'error'
interface AuthContextType {
  user:UserProfile|null
  isLoading:boolean
  isGuest:boolean
  syncStatus:SyncStatus
  refreshSync:()=>Promise<void>
  signInWithEmail:(email:string,password:string)=>Promise<{error:Error|null}>
  signUpWithEmail:(email:string,password:string,username:string)=>Promise<{error:Error|null}>
  signOut:()=>Promise<void>
  continueAsGuest:(customUsername?:string)=>void
  updateProfile:(updates:Partial<UserProfile>)=>Promise<void>
}
const GUEST_KEY='lyricstype_guest_user'
const CACHED_ACCOUNT='lyricstype_cached_account'
function getGuest(customUsername?:string):UserProfile{
  try{const raw=localStorage.getItem(GUEST_KEY);if(raw)return JSON.parse(raw)}catch{}
  const name=customUsername||`RhythmTyper_${Math.floor(1000+Math.random()*9000)}`
  const user:UserProfile={id:'guest_'+Date.now(),email:'',username:name,avatarUrl:'/favicon.svg',bio:'Music and typing enthusiast.',createdAt:new Date().toISOString(),totalPracticeTimeSeconds:0,totalSessions:0,bestWpm:0,averageWpm:0,averageAccuracy:100,preferences:loadStoredPreferences(null)}
  try{localStorage.setItem(GUEST_KEY,JSON.stringify(user))}catch{}
  return user
}
function accountCache():UserProfile|null{try{return JSON.parse(localStorage.getItem(CACHED_ACCOUNT)||'null')}catch{return null}}
function setAccountCache(user:UserProfile|null){try{if(user)localStorage.setItem(CACHED_ACCOUNT,JSON.stringify(user));else localStorage.removeItem(CACHED_ACCOUNT)}catch{}}
function stats(user:UserProfile):UserProfile{
  const sessions=loadStoredSessions(user.id),total=sessions.length
  return {...user,preferences:loadStoredPreferences(user.id),totalSessions:total,totalPracticeTimeSeconds:sessions.reduce((a,s)=>a+s.metrics.elapsedSeconds,0),bestWpm:Math.max(0,...sessions.map(s=>s.metrics.netWpm)),averageWpm:total?Math.round(sessions.reduce((a,s)=>a+s.metrics.netWpm,0)/total):0,averageAccuracy:total?Math.round(sessions.reduce((a,s)=>a+s.metrics.accuracy,0)/total):100}
}
type NeonUser={id:string;email:string;name:string;createdAt:string|Date}
const AuthContext=createContext<AuthContextType|undefined>(undefined)
export const AuthProvider:React.FC<{children:React.ReactNode}>=({children})=>{
  const [user,setUser]=useState<UserProfile|null>(null)
  const [isLoading,setLoading]=useState(true)
  const [isGuest,setGuest]=useState(true)
  const [syncStatus,setSyncStatus]=useState<SyncStatus>('guest')
  const userRef=useRef<UserProfile|null>(null)
  const generation=useRef(0)
  const profileRevision=useRef(0)
  const guestMode=useCallback((name?:string)=>{
    generation.current++;setCloudIdentity(null);setStorageScope(null);setAccountCache(null)
    const guest=getGuest(name);userRef.current=guest;setUser(guest);setGuest(true);setSyncStatus('guest');setLoading(false)
  },[])
  const refreshSync=useCallback(async()=>{
    const current=userRef.current
    if(!current||current.id!==getCloudIdentity())return
    if(!navigator.onLine){setSyncStatus('offline');return}
    const gen=generation.current, revision=profileRevision.current
    setSyncStatus('syncing')
    try{
      const value=await syncCloudSessions(current.id)
      if(generation.current!==gen)return
      const base=userRef.current??current
      const updated=stats({...base,...(profileRevision.current===revision?{username:value.profile.username,bio:value.profile.bio,createdAt:value.profile.createdAt}:{})})
      userRef.current=updated;setUser(updated);setAccountCache(updated);setSyncStatus('synced')
    }catch {if(generation.current===gen)setSyncStatus(navigator.onLine?'error':'offline')}
  },[])
  const enterAccount=useCallback(async(n:NeonUser)=>{
    generation.current++
    setCloudIdentity(n.id);setStorageScope(n.id)
    const cache=accountCache()
    const profile=stats(cache?.id===n.id?cache:{id:n.id,email:n.email,username:n.name||'Typist',createdAt:new Date(n.createdAt).toISOString(),bio:'',totalSessions:0,totalPracticeTimeSeconds:0,bestWpm:0,averageWpm:0,averageAccuracy:100,preferences:loadStoredPreferences(n.id)})
    userRef.current=profile
    setUser(profile);setAccountCache(profile);setGuest(false);setLoading(false)
    await refreshSync()
  },[refreshSync])
  useEffect(()=>{
    let stopped=false
    const initialize=async()=>{
      if(!authClient){guestMode();return}
      try {
        if(!navigator.onLine)throw new Error('Offline')
        const result=await Promise.race([authClient.getSession(),new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error('Authentication timed out')),8000))])
        if(stopped)return
        if(result.data?.user){await enterAccount(result.data.user as NeonUser);return}
        if(result.error)throw new Error(result.error.message)
        guestMode()
      }catch{
        if(stopped)return
        const cache=accountCache()
        if(cache&&!navigator.onLine){
          setCloudIdentity(cache.id);setStorageScope(cache.id);userRef.current=cache;setUser(stats(cache));setGuest(false);setLoading(false);setSyncStatus('offline')
        }else guestMode()
      }
    }
    void initialize()
    return()=>{stopped=true}
  },[guestMode,enterAccount])
  useEffect(()=>{
    if(isGuest||!user||user.id!==getCloudIdentity())return
    const who=user.id
    let timer:number|undefined
    const request=()=>{if(getCloudIdentity()!==who)return;window.clearTimeout(timer);timer=window.setTimeout(()=>void refreshSync(),250)}
    const offline=()=>setSyncStatus('offline')
    const interval=window.setInterval(()=>{if(document.visibilityState==='visible')request()},30000)
    window.addEventListener(CLOUD_DIRTY,request);window.addEventListener('online',request);window.addEventListener('offline',offline)
    return()=>{window.clearInterval(interval);window.clearTimeout(timer);window.removeEventListener(CLOUD_DIRTY,request);window.removeEventListener('online',request);window.removeEventListener('offline',offline)}
  },[user?.id,isGuest,refreshSync])
  const signInWithEmail=async(email:string,password:string)=>{
    if(!authClient)return {error:new Error('Cloud accounts are not configured.')}
    try{
      const r=await authClient.signIn.email({email,password})
      if(r.error)throw new Error(r.error.message||'Incorrect email or password.')
      const session=await authClient.getSession()
      if(!session.data?.user)throw new Error('Could not restore your account session.')
      await enterAccount(session.data.user as NeonUser)
      return {error:null}
    }catch(e){return {error:e instanceof Error?e:new Error('Sign-in failed.')}}
  }
  const signUpWithEmail=async(email:string,password:string,username:string)=>{
    if(!authClient)return {error:new Error('Cloud accounts are not configured.')}
    try{
      const r=await authClient.signUp.email({email,password,name:username.trim()})
      if(r.error)throw new Error(r.error.message||'Could not create account.')
      const session=await authClient.getSession()
      if(session.data?.user)await enterAccount(session.data.user as NeonUser)
      return {error:null}
    }catch(e){return {error:e instanceof Error?e:new Error('Registration failed.')}}
  }
  const signOut=async()=>{
    // Do not leave authenticated state on the browser after a successful logout.
    if(authClient && getCloudIdentity()){
      const result=await authClient.signOut()
      if(result.error)throw new Error(result.error.message||'Could not sign out. Try again online.')
    }
    guestMode()
  }
  const continueAsGuest=(name?:string)=>{if(getCloudIdentity())void signOut().catch(()=>{});else guestMode(name)}
  const updateProfile=async(updates:Partial<UserProfile>)=>{
    const current=userRef.current
    if(!current)return
    const username=(updates.username??current.username).trim(),bio=(updates.bio??current.bio??'').trim()
    if(!username||username.length>60||bio.length>300)throw new Error('Enter a valid name and bio.')
    if(!isGuest){await cloudRequest('profile',{username,bio},current.id);if(userRef.current?.id!==current.id)return;profileRevision.current++}
    const updated={...current,username,bio}
    userRef.current=updated;setUser(updated)
    if(isGuest)localStorage.setItem(GUEST_KEY,JSON.stringify(updated));else setAccountCache(updated)
  }
  return <AuthContext.Provider value={{user,isLoading,isGuest,syncStatus,refreshSync,signInWithEmail,signUpWithEmail,signOut,continueAsGuest,updateProfile}}>{children}</AuthContext.Provider>
}
export function useAuth(){const context=useContext(AuthContext);if(!context)throw new Error('useAuth must be used within AuthProvider');return context}
