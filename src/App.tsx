import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isDemo, supabase } from './lib/supabase'
import { BrandTitle } from './components/BrandTitle'
import { SideMenu, type View } from './components/SideMenu'
import { useCoachData } from './lib/useCoachData'
import { useLibrary } from './lib/useLibrary'
import { useTeams } from './lib/useTeams'
import { LessonsView } from './views/LessonsView'
import { LibraryView } from './views/LibraryView'
import { LoginScreen } from './views/LoginScreen'
import { PlayerDetail } from './views/PlayerDetail'
import { PlayersView } from './views/PlayersView'
import { TeamDetail } from './views/TeamDetail'
import { TeamsView } from './views/TeamsView'
import { TestingDayDetail } from './views/TestingDayDetail'
import { TestingDaysView } from './views/TestingDaysView'
import { WeighInDayDetail } from './views/WeighInDayDetail'
import { WeighInsView } from './views/WeighInsView'
import './App.css'

function App() {
  // undefined = still checking for a saved login; null = signed out.
  const [session, setSession] = useState<Session | null | undefined>(undefined)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    // Keeps the screen in sync when signing in, signing out, or a login expires.
    const { data } = supabase.auth.onAuthStateChange((_event, newSession) => setSession(newSession))
    return () => data.subscription.unsubscribe()
  }, [])

  if (session === undefined) return null
  if (session === null) {
    return (
      <main className="app">
        <LoginScreen />
      </main>
    )
  }
  // key= remounts everything if a different coach signs in, so no data leaks between accounts.
  return (
    <CoachApp
      key={session.user.id}
      email={session.user.email ?? ''}
      firstName={(session.user.user_metadata.first_name as string | undefined) ?? ''}
    />
  )
}

function CoachApp({ email, firstName }: { email: string; firstName: string }) {
  const { players, metrics, loading, error, reload } = useCoachData()
  const library = useLibrary()
  const teams = useTeams()
  const [view, setView] = useState<View>('players')
  const [menuOpen, setMenuOpen] = useState(false)
  const [openPlayerId, setOpenPlayerId] = useState<string | null>(null)
  const [openTeamId, setOpenTeamId] = useState<string | null>(null)
  const [openLessonId, setOpenLessonId] = useState<string | null>(null)
  const [openDayId, setOpenDayId] = useState<string | null>(null)
  const openPlayer = players.find((p) => p.id === openPlayerId)
  const openTeam = teams.teams.find((t) => t.id === openTeamId)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  function goTo(next: View) {
    setView(next)
    setOpenPlayerId(null)
    setOpenTeamId(null)
    setOpenLessonId(null)
    setOpenDayId(null)
    setMenuOpen(false)
  }

  // A team change can move players between teams, so both lists are refreshed together.
  function reloadTeamsAndPlayers() {
    void teams.reload()
    void reload()
  }

  function signOut() {
    if (isDemo || window.confirm(`Sign out ${email}?`)) void supabase.auth.signOut()
  }

  const ready = !loading && !error && !library.loading && !teams.loading

  return (
    <main className="app">
      {isDemo && (
        <p className="demo-banner">Demo mode: made-up players and data. Changes reset when you refresh.</p>
      )}
      <header className="app-header app-header-bar">
        <button className="btn-icon menu-button" onClick={() => setMenuOpen(true)} aria-label="Open menu">
          ☰
        </button>
        <BrandTitle />
      </header>

      {menuOpen && (
        <SideMenu
          view={view}
          firstName={firstName}
          signOutLabel={isDemo ? 'Exit demo' : 'Sign out'}
          onSelect={goTo}
          onSignOut={signOut}
          onClose={closeMenu}
        />
      )}

      {(loading || library.loading || teams.loading) && <p className="subtitle">Loading…</p>}
      {(error ?? library.error ?? teams.error) && (
        <p className="msg msg-error">Couldn’t load data: {error ?? library.error ?? teams.error}</p>
      )}

      {ready && view === 'players' && !openPlayer && <PlayersView players={players} teams={teams.teams} onChanged={reloadTeamsAndPlayers} onOpenPlayer={setOpenPlayerId} />}
      {ready && view === 'players' && openPlayer && (
        <PlayerDetail
          player={openPlayer}
          teams={teams.teams}
          metrics={metrics}
          onBack={() => setOpenPlayerId(null)}
          onChanged={reload}
          onOpenLesson={(id) => {
            setView('lessons')
            setOpenLessonId(id)
          }}
        />
      )}
      {ready && view === 'teams' && !openTeam && (
        <TeamsView teams={teams.teams} players={players} onChanged={reloadTeamsAndPlayers} onOpenTeam={setOpenTeamId} />
      )}
      {ready && view === 'teams' && openTeam && (
        <TeamDetail
          team={openTeam}
          teams={teams.teams}
          players={players}
          onBack={() => setOpenTeamId(null)}
          onChanged={reloadTeamsAndPlayers}
          onOpenPlayer={(id) => {
            setView('players')
            setOpenPlayerId(id)
          }}
        />
      )}
      {ready && view === 'prodays' && !openDayId && <TestingDaysView teams={teams.teams} onOpenDay={setOpenDayId} />}
      {ready && view === 'prodays' && openDayId && (
        <TestingDayDetail key={openDayId} dayId={openDayId} players={players} teams={teams.teams} onBack={() => setOpenDayId(null)} onPlayersChanged={reload} />
      )}
      {ready && view === 'weighins' && !openDayId && <WeighInsView players={players} teams={teams.teams} onOpenDay={setOpenDayId} />}
      {ready && view === 'weighins' && openDayId && (
        <WeighInDayDetail key={openDayId} dayId={openDayId} players={players} teams={teams.teams} onBack={() => setOpenDayId(null)} />
      )}
      {ready && view === 'lessons' && (
        <LessonsView players={players} teams={teams.teams} library={library.items} openLessonId={openLessonId} setOpenLessonId={setOpenLessonId} />
      )}
      {ready && view === 'library' && <LibraryView items={library.items} onChanged={library.reload} />}
    </main>
  )
}

export default App
