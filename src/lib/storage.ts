import type { UserPreferences, TypingSessionRecord, Song } from '@/types'

const PREFS_KEY='lyricstype_preferences', SESSIONS_KEY='lyricstype_sessions', CUSTOM_SONGS_KEY='lyricstype_custom_songs', FAVORITES_KEY='lyricstype_favorites'
export const STORAGE_CHANGED='lyricstype-storage-changed', CLOUD_DIRTY='lyricstype-cloud-dirty'
let scope:string|null=null
const scoped=(key:string, owner=scope)=>owner?key+':'+owner:key
export function setStorageScope(owner:string|null) { if(scope!==owner){scope=owner;window.dispatchEvent(new Event(STORAGE_CHANGED))} }
export function getStorageScope(){return scope}
function read<T>(key:string,fallback:T):T {try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}}
function write(key:string,value:unknown){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
export const DEFAULT_PREFERENCES:UserPreferences={theme:'spotify',soundEffect:'mechanical',soundVolume:0.6,fontSize:'medium',distractionFree:false,showVirtualKeyboard:false,highlightCurrentWord:true,autoScroll:true,wpmStandard:'standard5'}
type Change={id:string;value:unknown}
type Pending={preferences:Record<string,Change>;favorites:Record<string,Change>}
const queueKey='lyricstype_pending_changes', syncedKey='lyricstype_synced_ids'
export function pendingChanges(owner:string):Pending{return read(scoped(queueKey,owner),{preferences:{},favorites:{}})}
function mark(owner:string,kind:keyof Pending,key:string,value:unknown){
  const pending=pendingChanges(owner)
  pending[kind][key]={id:crypto.randomUUID(),value}
  write(scoped(queueKey,owner),pending)
  window.dispatchEvent(new Event(CLOUD_DIRTY))
}
export function loadStoredPreferences(owner=scope):UserPreferences{return {...DEFAULT_PREFERENCES,...read<Partial<UserPreferences>>(scoped(PREFS_KEY,owner),{})}}
export function saveStoredPreferences(prefs:UserPreferences):void {
  const old=loadStoredPreferences()
  write(scoped(PREFS_KEY),prefs)
  if(scope)for(const k of Object.keys(prefs) as Array<keyof UserPreferences>)if(old[k]!==prefs[k])mark(scope,'preferences',k,prefs[k])
  window.dispatchEvent(new Event(STORAGE_CHANGED))
}
// Sessions existing before the cloud migration remain available to their original local guest.
function allSessions(){return read<TypingSessionRecord[]>(SESSIONS_KEY,[])}
export function loadStoredSessions(userId?:string):TypingSessionRecord[]{
  return allSessions().filter(r=>userId?r.userId===userId:scope?r.userId===scope:!r.userId||r.userId.startsWith('guest_')).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt))
}
function mergeSession(record:TypingSessionRecord) {
  const list=allSessions().filter(r=>r.id!==record.id||r.userId!==record.userId)
  list.unshift(record)
  const owner=list.filter(r=>r.userId===record.userId).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,200)
  const others=list.filter(r=>r.userId!==record.userId)
  write(SESSIONS_KEY,[...owner,...others].slice(0,1000))
}
export function saveStoredSession(record:TypingSessionRecord):void {
  mergeSession(record)
  if(scope && record.userId===scope)window.dispatchEvent(new Event(CLOUD_DIRTY))
  window.dispatchEvent(new Event(STORAGE_CHANGED))
}
export function unsyncedSessions(owner:string){
  const synced=new Set(read<string[]>(scoped(syncedKey,owner),[]))
  return loadStoredSessions(owner).filter(s=>!synced.has(s.id)).slice(0,25)
}
export function applyCloudSnapshot(owner:string, sent:Pending, snapshot:{profile:{preferences:Partial<UserPreferences>};sessions:TypingSessionRecord[];favorites:string[];acceptedIds:string[]}){
  if(scope!==owner)return
  for(const record of snapshot.sessions)if(record.userId===owner)mergeSession(record)
  const synced=new Set(read<string[]>(scoped(syncedKey,owner),[]))
  for(const id of [...snapshot.acceptedIds,...snapshot.sessions.map(s=>s.id)])synced.add(id)
  write(scoped(syncedKey,owner),[...synced].slice(-1000))
  const queue=pendingChanges(owner)
  for(const kind of ['preferences','favorites'] as const)for(const [key,change] of Object.entries(sent[kind]))if(queue[kind][key]?.id===change.id)delete queue[kind][key]
  write(scoped(queueKey,owner),queue)
  const prefs={...DEFAULT_PREFERENCES,...snapshot.profile.preferences,...Object.fromEntries(Object.entries(queue.preferences).map(([k,c])=>[k,c.value]))}
  write(scoped(PREFS_KEY,owner),prefs)
  const favorites=new Set(snapshot.favorites)
  for(const [id,c] of Object.entries(queue.favorites)) {if(c.value)favorites.add(id);else favorites.delete(id)}
  write(scoped(FAVORITES_KEY,owner),[...favorites])
  window.dispatchEvent(new Event(STORAGE_CHANGED))
}
export function loadCustomSongs():Song[]{return read<Song[]>(scoped(CUSTOM_SONGS_KEY),[])}
export function saveCustomSong(song:Song):void{
  const songs=loadCustomSongs().filter(s=>s.id!==song.id)
  write(scoped(CUSTOM_SONGS_KEY),[song,...songs])
  window.dispatchEvent(new Event(STORAGE_CHANGED))
}
export function loadFavorites():string[]{return read<string[]>(scoped(FAVORITES_KEY),[])}
export function toggleFavorite(id:string):string[]{
  const current=loadFavorites(),active=!current.includes(id),next=active?[...current,id]:current.filter(v=>v!==id)
  write(scoped(FAVORITES_KEY),next)
  if(scope)mark(scope,'favorites',id,active)
  window.dispatchEvent(new Event(STORAGE_CHANGED))
  return next
}
