import type { Song } from '../types/index.js'

// Original practice passages with an original instrumental backing track.
// The text is timed for practice, not a transcription of sung vocals.
const demo = (id: string, title: string, language: string, difficulty: Song['difficulty'], lines: string[]): Song => ({
  id, title, language, difficulty, artist: 'LyricsType Studio', genre: 'Lo-fi / Practice',
  youtubeUrl: '', youtubeVideoId: '', audioUrl: '/audio/lofi-practice.mp3',
  duration: 32, isCurated: true, hasSyncLyrics: true,
  lyrics: lines.map((text, index) => ({ id: id + '-' + index, text, time: index * 8, endTime: (index + 1) * 8 })),
})
export const CURATED_SONGS: Song[] = [
  demo('morning-flow', 'Morning Flow', 'English', 'easy', ['A quiet morning starts with light', 'Find your pace and breathe', 'One small step is all we need', 'Keep moving to the beat']),
  demo('city-pulse', 'City Pulse', 'English', 'medium', ['Windows glow across the evening', 'Every corner has a story', 'Follow footsteps through the city', 'Make a moment of the ordinary']),
  demo('moonlit-keys', 'Moonlit Keys', 'English', 'hard', ['Silver reflections ripple under the bridge', 'Patient fingers trace a rhythm through the silence', 'Little sparks of possibility brighten the horizon', 'Let the quiet finish what the daylight started']),
  demo('telugu-flow', 'తెలుగు రిథమ్', 'Telugu', 'medium', ['కొత్త రోజు కొత్త ఆశ', 'నెమ్మదిగా ముందుకు సాగు', 'ప్రతి అడుగు ఒక విజయం', 'నీ ప్రయత్నం నీ బలం']),
  demo('spanish-flow', 'Luz tranquila', 'Spanish', 'medium', ['La mañana despierta despacio', 'Cada paso encuentra su camino', 'Respira con calma y sigue', 'El ritmo vive en tus manos']),
  demo('hindi-flow', 'नई राह', 'Hindi', 'medium', ['नई सुबह की पहली किरण', 'धीरे धीरे आगे बढ़ो', 'हर पल में एक नई उम्मीद', 'अपने सपनों को सच बनाओ']),
  demo('tamil-flow', 'புது நாள்', 'Tamil', 'medium', ['புது நாள் புதிய கனவு', 'மெல்ல முன்னே செல்வோம்', 'ஒவ்வொரு அடியும் முன்னேற்றம்', 'நம்பிக்கை நம் துணை']),
]
