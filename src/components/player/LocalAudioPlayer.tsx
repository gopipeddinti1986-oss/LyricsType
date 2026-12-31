import { useEffect, useRef } from 'react'
import { Music } from 'lucide-react'
export interface PlaybackControls { play: () => void; pause: () => void; restart: () => void }
export function LocalAudioPlayer({src, onTimeUpdate, onPlaybackStateChange, controls}: {src: string; onTimeUpdate: (time:number,duration:number)=>void; onPlaybackStateChange:(playing:boolean)=>void; controls: React.RefObject<PlaybackControls|null>}) {
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(()=>{
    controls.current = { play:()=>{ void audio.current?.play().catch(()=>{}) }, pause:()=>audio.current?.pause(), restart:()=>{ if(audio.current){audio.current.currentTime=0;void audio.current.play().catch(()=>{})}} }
    return ()=>{controls.current=null}
  },[controls])
  return <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] p-4">
    <div className="aspect-video rounded-xl bg-gradient-to-br from-violet-950 via-purple-700 to-indigo-950 flex flex-col items-center justify-center gap-3"><Music className="h-16 w-16 text-violet-200"/><span className="text-white font-semibold">Original instrumental</span></div>
    <audio ref={audio} src={src} controls preload="metadata" className="mt-4 w-full" onPlay={()=>onPlaybackStateChange(true)} onPause={()=>onPlaybackStateChange(false)} onEnded={()=>onPlaybackStateChange(false)} onTimeUpdate={e=>onTimeUpdate(e.currentTarget.currentTime, e.currentTarget.duration)} onLoadedMetadata={e=>onTimeUpdate(0,e.currentTarget.duration)}/>
  </div>
}
