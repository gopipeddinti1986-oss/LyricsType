import React, { createContext, useContext, useEffect, useState } from 'react'
import type { KeyboardSound } from '@/types'
import { loadStoredPreferences, saveStoredPreferences, STORAGE_CHANGED } from '@/lib/storage'
import { soundSynth } from '@/lib/soundSynthesis'

interface AudioSoundContextType {
  soundEffect: KeyboardSound
  setSoundEffect: (sound: KeyboardSound) => void
  soundVolume: number
  setSoundVolume: (volume: number) => void
  playKeySound: (isError?: boolean) => void
  playSuccessSound: () => void
}

const AudioSoundContext = createContext<AudioSoundContextType | undefined>(undefined)

export const AudioSoundProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preferences, setPreferences] = useState(() => loadStoredPreferences())
  useEffect(()=>{
    const reload=()=>setPreferences(loadStoredPreferences())
    window.addEventListener(STORAGE_CHANGED,reload)
    return()=>window.removeEventListener(STORAGE_CHANGED,reload)
  },[])

  const setSoundEffect = (soundEffect: KeyboardSound) => {
    const updated={...loadStoredPreferences(),soundEffect}
    saveStoredPreferences(updated)
    setPreferences(updated)
  }

  const setSoundVolume = (soundVolume: number) => {
    const updated={...loadStoredPreferences(),soundVolume}
    saveStoredPreferences(updated)
    setPreferences(updated)
  }

  const playKeySound = (isError: boolean = false) => {
    soundSynth.playKey(preferences.soundEffect, preferences.soundVolume, isError)
  }

  const playSuccessSound = () => {
    soundSynth.playSuccess(preferences.soundVolume)
  }

  return (
    <AudioSoundContext.Provider
      value={{
        soundEffect: preferences.soundEffect,
        setSoundEffect,
        soundVolume: preferences.soundVolume,
        setSoundVolume,
        playKeySound,
        playSuccessSound,
      }}
    >
      {children}
    </AudioSoundContext.Provider>
  )
}

export function useAudioSound() {
  const context = useContext(AudioSoundContext)
  if (!context) {
    throw new Error('useAudioSound must be used within an AudioSoundProvider')
  }
  return context
}
