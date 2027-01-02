import {describe,it,expect} from 'vitest'
import {session,preferencePatch,HttpError,metrics} from '../../server/validation'
import {DEFAULT_PREFERENCES,applyCloudSnapshot,loadFavorites,loadStoredPreferences,loadStoredSessions,pendingChanges,saveStoredPreferences,saveStoredSession,setStorageScope,toggleFavorite,unsyncedSessions} from '../lib/storage'
const m={grossWpm:60,netWpm:60,accuracy:100,totalTypedChars:10,correctChars:10,incorrectChars:0,errorsCount:0,elapsedSeconds:2,completionRate:100,characterStats:{a:{correct:10,incorrect:0}},wpmHistory:[45,60]}
const record={id:'aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',userId:'account-a',songId:'morning-flow',songTitle:'Morning Flow',songArtist:'LyricsType Studio',mode:'normal' as const,createdAt:new Date().toISOString(),metrics:m}
describe('cloud API validation',()=>{
  it('rejects cross-account session writes',()=>{expect(()=>session(record,'account-b')).toThrow(HttpError)})
  it('keeps complete measured session metrics',()=>{expect(session(record,'account-a')).toEqual(record)})
  it('rejects inconsistent metrics and invalid settings',()=>{
    expect(()=>metrics({...m,accuracy:20})).toThrow()
    expect(()=>metrics({...m,netWpm:100})).toThrow()
    expect(()=>preferencePatch({theme:'unrecognized'})).toThrow()
    expect(preferencePatch({theme:'light',soundVolume:.3})).toEqual({theme:'light',soundVolume:.3})
    expect(()=>preferencePatch({theme:['light']})).toThrow()
    expect(()=>preferencePatch({fontSize:['medium']})).toThrow()
    expect(()=>metrics({...m,wpmHistory:'invalid'})).toThrow()
    expect(()=>session({...record,songTitle:'bad\u0000text'},'account-a')).toThrow()
  })
})
describe('account cache and sync',()=>{
  it('isolates guest and account preferences, history and favorites',()=>{
    localStorage.clear();setStorageScope(null)
    saveStoredPreferences({...DEFAULT_PREFERENCES,theme:'cyberpunk'});toggleFavorite('guest-song')
    setStorageScope('account-a');saveStoredSession(record);toggleFavorite('a-song')
    expect(loadStoredPreferences().theme).toBe('spotify')
    expect(loadFavorites()).toEqual(['a-song']);expect(unsyncedSessions('account-a')).toHaveLength(1)
    setStorageScope('account-b');expect(loadStoredSessions()).toHaveLength(0);expect(loadFavorites()).toHaveLength(0)
    setStorageScope(null);expect(loadFavorites()).toEqual(['guest-song']);expect(loadStoredPreferences().theme).toBe('cyberpunk')
  })
  it('preserves a later local change while an earlier cloud batch is in flight',()=>{
    localStorage.clear();setStorageScope('account-a')
    saveStoredSession(record);saveStoredPreferences({...DEFAULT_PREFERENCES,theme:'light'});toggleFavorite('song')
    const sent=pendingChanges('account-a')
    saveStoredPreferences({...DEFAULT_PREFERENCES,theme:'synthwave'});toggleFavorite('song')
    applyCloudSnapshot('account-a',sent,{profile:{preferences:{theme:'light'}},sessions:[record],favorites:['song'],acceptedIds:[record.id]})
    expect(loadStoredPreferences().theme).toBe('synthwave');expect(loadFavorites()).toEqual([]);expect(unsyncedSessions('account-a')).toEqual([])
    expect(pendingChanges('account-a').preferences.theme.value).toBe('synthwave')
    setStorageScope(null)
  })
})
