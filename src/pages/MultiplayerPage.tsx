import { Users, ArrowRight, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { isSupabaseConfigured } from '@/lib/supabase'
export function MultiplayerPage() {
  const {isGuest}=useAuth()
  return <section className="max-w-3xl mx-auto py-16">
    <div className="flex items-center gap-3"><Users className="h-8 w-8 text-[var(--accent)]"/><h1 className="text-3xl font-extrabold">Multiplayer Arena</h1></div>
    <div className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--bg-card)] p-8">
      <Lock className="h-6 w-6 text-[var(--accent)]"/>
      <h2 className="mt-4 text-xl font-bold">Live races are not available yet</h2>
      <p className="mt-3 text-sm text-[var(--text-muted)]">Private rooms and real-time rankings require an active cloud database and verified race services. No simulated opponents or fake leaderboard scores are shown.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/songs" className="flex items-center gap-2 rounded-xl px-5 py-3 bg-[var(--accent)] text-black font-semibold">Practice solo <ArrowRight className="h-4 w-4"/></Link>
        {isSupabaseConfigured && isGuest && <Link to="/auth/login" className="rounded-xl px-5 py-3 border border-[var(--border)]">Sign in</Link>}
      </div>
    </div>
  </section>
}
