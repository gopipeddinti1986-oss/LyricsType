import React from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from '@/context/ThemeContext'
import { AudioSoundProvider } from '@/context/AudioSoundContext'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { Navbar } from '@/components/common/Navbar'
import { Footer } from '@/components/common/Footer'

// Route-level code splitting
const LandingPage=React.lazy(()=>import('@/pages/LandingPage').then(m=>({default:m.LandingPage})))
const SongCatalogPage=React.lazy(()=>import('@/pages/SongCatalogPage').then(m=>({default:m.SongCatalogPage})))
const TypingPracticePage=React.lazy(()=>import('@/pages/TypingPracticePage').then(m=>({default:m.TypingPracticePage})))
const ResultsPage=React.lazy(()=>import('@/pages/ResultsPage').then(m=>({default:m.ResultsPage})))
const DashboardPage=React.lazy(()=>import('@/pages/DashboardPage').then(m=>({default:m.DashboardPage})))
const MultiplayerPage=React.lazy(()=>import('@/pages/MultiplayerPage').then(m=>({default:m.MultiplayerPage})))
const CoachPage=React.lazy(()=>import('@/pages/CoachPage').then(m=>({default:m.CoachPage})))
const ProfilePage=React.lazy(()=>import('@/pages/ProfilePage').then(m=>({default:m.ProfilePage})))
const SettingsPage=React.lazy(()=>import('@/pages/SettingsPage').then(m=>({default:m.SettingsPage})))
const AuthPage=React.lazy(()=>import('@/pages/AuthPage').then(m=>({default:m.AuthPage})))

function AppShell() {
  const {user,isLoading}=useAuth()
  if(isLoading)return <div className="min-h-screen grid place-items-center text-[var(--text-muted)]" role="status">Loading LyricsType…</div>
  return (
    <ThemeProvider>
      <AudioSoundProvider>
          <Router>
            <div className="flex min-h-screen flex-col bg-[var(--bg-main)] text-[var(--text-main)] transition-colors duration-200">
              <Navbar />
              <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
                <React.Suspense fallback={<div className="py-12 text-center text-[var(--text-muted)]" role="status">Loading…</div>}>
                <Routes key={user?.id || "guest"}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/songs" element={<SongCatalogPage />} />
                  <Route path="/play/:id" element={<TypingPracticePage />} />
                  <Route path="/practice" element={<TypingPracticePage />} />
                  <Route path="/results/:sessionId" element={<ResultsPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/multiplayer" element={<MultiplayerPage />} />
                  <Route path="/coach" element={<CoachPage />} />
                  <Route path="/profile" element={<ProfilePage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/auth/login" element={<AuthPage />} />
                  <Route path="/auth/register" element={<AuthPage />} />
                  <Route path="/auth/reset" element={<AuthPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                </React.Suspense>
              </main>
              <Footer />
            </div>
          </Router>
      </AudioSoundProvider>
    </ThemeProvider>
  )
}

export function App(){return <AuthProvider><AppShell/></AuthProvider>}

export default App
