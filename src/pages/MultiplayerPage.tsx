import { useCallback,useEffect,useRef,useState } from 'react'
import { Users, ArrowRight, Lock, Copy, Trophy, LogOut, Timer, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { cloudRequest, isCloudConfigured } from '@/lib/neonAuth'
import { CURATED_SONGS } from '@/data/curatedSongs'
import { calculateRaceProgress } from '@/lib/raceRules'
import { graphemes } from '@/lib/typingEngine'
import type { RaceRoomView } from '@/types'
const button='rounded-xl bg-[var(--accent)] px-5 py-3 font-semibold text-black disabled:opacity-50 disabled:cursor-not-allowed'
const secondary='rounded-xl border border-[var(--border)] bg-[var(--bg-card)] px-4 py-3 text-sm font-semibold hover:border-[var(--accent)] disabled:opacity-50'
const panel='rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-5 sm:p-7'

export function MultiplayerPage(){
  const {user,isGuest}=useAuth()
  const owner=user?.id
  const [room,setRoom]=useState<RaceRoomView|null>(null)
  const [songId,setSongId]=useState(CURATED_SONGS[0].id)
  const [joinCode,setJoinCode]=useState('')
  const [entered,setEntered]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [now,setNow]=useState(()=>Date.now())
  const [copied,setCopied]=useState(false)
  const [lastUpdate,setLastUpdate]=useState(0)
  const roomRef=useRef<RaceRoomView|null>(null)
  const enteredRef=useRef('')
  const busyRef=useRef(false)
  const pollRef=useRef(false)
  const inputRef=useRef<HTMLTextAreaElement|null>(null)
  const mounted=useRef(true)
  const clockOffset=useRef(0)
  const [displayOffset,setDisplayOffset]=useState(0)
  const actionVersion=useRef(0)
  const accept=useCallback((view:RaceRoomView,restore=false)=>{
    if(!mounted.current)return
    roomRef.current=view;setRoom(view);clockOffset.current=view.serverTime-Date.now();setDisplayOffset(clockOffset.current);setLastUpdate(Date.now());setError('')
    if(restore){enteredRef.current=view.myInput;setEntered(view.myInput)}
    if(owner)sessionStorage.setItem('lyrictype_room:'+owner,view.code)
  },[owner])
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])
  useEffect(()=>{
    if(!owner||isGuest||!isCloudConfigured)return
    const saved=sessionStorage.getItem('lyrictype_room:'+owner)
    if(saved){
      busyRef.current=true;setBusy(true)
      void cloudRequest<RaceRoomView>('raceState',{code:saved},owner).then(v=>accept(v,true)).catch(()=>sessionStorage.removeItem('lyrictype_room:'+owner)).finally(()=>{busyRef.current=false;if(mounted.current)setBusy(false)})
    }
  },[owner,isGuest,accept])
  useEffect(()=>{
    if(!owner||isGuest||!room)return
    if(room.status==='finished'||room.status==='cancelled')return
    let disposed=false
    const poll=async()=>{
      const current=roomRef.current
      if(disposed||!current||pollRef.current||busyRef.current||!navigator.onLine)return
      pollRef.current=true
      const version=actionVersion.current
      try{
        const me=current.players.find(p=>p.id===owner)
        const active=current.startsAt!==null&&Date.now()+clockOffset.current>current.startsAt&&!me?.finishedAt
        const action=active?'raceProgress':'raceState'
        const value=await cloudRequest<RaceRoomView>(action,{code:current.code,...(active?{entered:enteredRef.current}:{})},owner)
        if(!disposed&&version===actionVersion.current&&roomRef.current?.code===current.code)accept(value)
      }catch(e){if(!disposed&&version===actionVersion.current)setError(e instanceof Error?e.message:'Connection lost. Retrying…')}
      finally{pollRef.current=false}
    }
    const timer=window.setInterval(poll,1200)
    return()=>{disposed=true;window.clearInterval(timer)}
  },[owner,isGuest,room?.code,room?.status==='finished',room?.status==='cancelled'])
  useEffect(()=>{
    if(!room||room.status==='finished'||room.status==='cancelled')return
    const t=setInterval(()=>setNow(Date.now()),150)
    return()=>clearInterval(t)
  },[room?.code,room?.status])
  const action=async(name:string,args:Record<string,unknown>,restore=false)=>{
    if(!owner||busyRef.current)return
    actionVersion.current++;busyRef.current=true;setBusy(true);setError('')
    try{
      const result=await cloudRequest<RaceRoomView|{left:true}>(name,args,owner)
      if('left'in result){roomRef.current=null;setRoom(null);setEntered('');enteredRef.current='';sessionStorage.removeItem('lyrictype_room:'+owner)}
      else accept(result,restore)
    }catch(e){setError(e instanceof Error?e.message:'Could not complete request.')}
    finally{busyRef.current=false;setBusy(false)}
  }
  const leave=()=>room&&void action('raceLeave',{code:room.code})
  const clientTime=now+displayOffset
  const countdown=room?.startsAt?Math.max(0,Math.ceil((room.startsAt-clientTime)/1000)):0
  const me=room?.players.find(p=>p.id===owner)
  const racing=room&&room.startsAt!==null&&countdown===0&&(room.status==='racing'||room.status==='countdown')&&!me?.finishedAt
  const elapsed=room?.startsAt?Math.max(0,clientTime-room.startsAt):0
  const local=room?calculateRaceProgress(room.target,entered,elapsed):null
  const typed=graphemes(entered)
  const connected=now-lastUpdate<10000
  return <section className="mx-auto max-w-5xl py-8 sm:py-12 flex flex-col gap-6">
    <header className="flex items-center gap-4"><div className="h-12 w-12 grid place-items-center rounded-2xl bg-[var(--accent-glow)] text-[var(--accent)]"><Users className="h-6 w-6"/></div><div><h1 className="text-3xl font-extrabold">Multiplayer Arena</h1><p className="text-sm text-[var(--text-muted)]">Race real players using the same original practice passage.</p></div></header>
    {(!isCloudConfigured||isGuest)?<div className={panel}><Lock className="text-[var(--accent)]"/><h2 className="mt-3 text-xl font-bold">{isCloudConfigured?'Sign in to race your friends':'Live racing requires the cloud'}</h2><p className="my-3 text-[var(--text-muted)] text-sm">Create a private room, share a code, and compete with up to eight players. Guest solo practice is always available.</p><div className="flex flex-wrap gap-3">{isCloudConfigured&&<Link to="/auth/login" className={button}>Sign in <ArrowRight className="inline h-4 w-4"/></Link>}<Link to="/songs" className={secondary}>Practice solo</Link></div></div>:
    <>
      {error&&<p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">{error}</p>}
      {!room?<div className="grid gap-5 md:grid-cols-2">
        <form className={panel+' flex flex-col gap-4'} onSubmit={e=>{e.preventDefault();void action('raceCreate',{songId},true)}}><div><h2 className="text-xl font-bold">Host a private race</h2><p className="text-sm text-[var(--text-muted)] mt-1">Choose an original track, then invite friends.</p></div><label htmlFor="race-song" className="text-xs font-semibold">Practice passage</label><select id="race-song" value={songId} onChange={e=>setSongId(e.target.value)} className="rounded-xl border border-[var(--border)] bg-[var(--bg-main)] p-3">{CURATED_SONGS.map(s=><option value={s.id} key={s.id}>{s.title} · {s.language}</option>)}</select><button className={button} disabled={busy}>Create room</button></form>
        <form className={panel+' flex flex-col gap-4'} onSubmit={e=>{e.preventDefault();void action('raceJoin',{code:joinCode.trim().toUpperCase()},true)}}><div><h2 className="text-xl font-bold">Join a race</h2><p className="text-sm text-[var(--text-muted)] mt-1">Enter the code your friend shares with you.</p></div><label htmlFor="room-code" className="text-xs font-semibold">Room code</label><input id="room-code" value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} maxLength={8} minLength={8} required placeholder="8-character code" className="rounded-xl border border-[var(--border)] bg-[var(--bg-main)] p-3 tracking-widest font-mono"/><button className={button} disabled={busy||joinCode.length!==8}>Join room</button></form>
      </div>:<>
        <div className={panel+' flex flex-wrap items-center justify-between gap-4'}>
          <div><p className="text-xs uppercase tracking-widest text-[var(--text-muted)]">Private room</p><div className="mt-1 flex items-center gap-3"><span className="font-mono text-3xl font-bold text-[var(--accent)]">{room.code}</span><button className={secondary+' !p-2'} title="Copy room code" aria-label="Copy room code" onClick={async()=>{try{await navigator.clipboard.writeText(room.code);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{setError('Could not copy. Select the room code and copy it manually.')}}}>{copied?'Copied!':<Copy className="h-4 w-4"/>}</button></div><p className="mt-1 text-sm">{room.title} · {room.players.filter(p=>!p.left).length}/8 players</p></div>
          <div className="flex gap-2 flex-wrap items-center"><span className="rounded-full border border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)]">{room.status==='waiting'?'Waiting for players':room.status==='finished'?'Race finished':room.status==='cancelled'?'Room closed':countdown>0?'Race starting':'Live race'} · {connected?'Connected':'Reconnecting'}</span><button onClick={leave} disabled={busy} className={secondary}><LogOut className="inline h-4 w-4"/> Leave</button></div>
        </div>
        {room.status==='waiting'&&<div className={panel}><h2 className="font-bold text-lg">Invite your friends</h2><p className="text-sm text-[var(--text-muted)] mt-2">{room.hostId===owner?'Start once at least two players have joined.':'The host will start when everyone is ready.'}</p>{room.hostId===owner&&<button className={button+' mt-4'} disabled={busy||room.players.filter(p=>!p.left).length<2} onClick={()=>void action('raceStart',{code:room.code})}>Start race</button>}</div>}
        {countdown>0&&room.status==='countdown'&&<div className={panel+' text-center'}><Timer className="h-8 w-8 mx-auto text-[var(--accent)]"/><p className="text-sm mt-2">Get ready!</p><div className="text-6xl font-extrabold text-[var(--accent)]">{countdown}</div></div>}
        {(room.status==='countdown'||room.status==='racing'||room.status==='finished')&&<div className={panel+' flex flex-col gap-4'}><div className="flex items-center justify-between gap-3 flex-wrap"><div><h2 className="text-lg font-bold">{room.title}</h2><p className="text-xs text-[var(--text-muted)]">Type the complete text exactly as shown.</p></div><div className="text-sm flex gap-4"><span><Zap className="inline h-4 w-4"/> {local?.wpm||0} WPM</span><span>{local?.progress||0}%</span></div></div>
          <audio controls preload="none" src="/audio/lofi-practice.mp3" className="w-full" aria-label="Original instrumental backing track"/>
          <div className="text-xl sm:text-2xl leading-relaxed font-mono rounded-xl border border-[var(--border)] bg-[var(--bg-main)] p-4 break-words whitespace-pre-wrap" data-testid="race-target">{graphemes(room.target).map((char,i)=><span key={i} className={i<typed.length?(typed[i]===char?'text-emerald-400':'text-red-400 underline'):'text-[var(--text-muted)]'}>{char}</span>)}</div>
          <label htmlFor="race-input" className="text-sm font-semibold">Your typing</label><textarea id="race-input" ref={inputRef} rows={4} value={entered} disabled={!racing} autoComplete="off" autoCapitalize="none" spellCheck={false} onPaste={e=>e.preventDefault()} onDrop={e=>e.preventDefault()} onChange={e=>{const next=e.target.value; if(graphemes(next).length<=graphemes(room.target).length){enteredRef.current=next;setEntered(next)}}} className="w-full rounded-2xl bg-[var(--bg-main)] border border-[var(--border)] p-4 font-mono text-base focus:border-[var(--accent)] focus:outline-none disabled:opacity-60" placeholder={me?.finishedAt?'Completed!':countdown>0?'Wait for the countdown…':'Type here…'}/>
          {me?.finishedAt&&<p className="font-semibold text-emerald-400">Finished! Your time was recorded by the server.</p>}{local?.completed&&!me?.finishedAt&&<p className="text-sm text-[var(--text-muted)]">Waiting for server confirmation…</p>}
        </div>}
        <div className={panel}><div className="flex gap-2 items-center"><Trophy className="text-[var(--accent)] h-5 w-5"/><h2 className="text-lg font-bold">{room.status==='finished'?'Final standings':'Live standings'}</h2></div><div className="mt-4 flex flex-col gap-4" data-testid="race-standings">{room.players.map((p,i)=><div key={p.id} className="min-w-0"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="font-bold">{i+1}. {p.username}{p.id===owner?' (you)':''}{p.id===room.hostId?' · Host':''}</span><span className="text-[var(--text-muted)]">{p.left?'Left':p.finishedAt?'Finished':p.progress+'%'} · {p.wpm} WPM · {p.accuracy}%</span></div><div className="mt-2 bg-[var(--bg-subtle)] rounded-full h-2.5 overflow-hidden"><div className="bg-[var(--accent)] h-full rounded-full transition-all" style={{width:p.progress+'%'}}/></div></div>)}</div></div>
        {room.status==='cancelled'&&<p className="text-sm text-[var(--text-muted)]">The host closed this room. Leave to create or join another race.</p>}
      </>}
      <p className="text-xs text-[var(--text-muted)]">Private, casual races. Standings refresh about once per second; finishing is confirmed by the server. Internet access is required.</p>
    </>}
  </section>
}
