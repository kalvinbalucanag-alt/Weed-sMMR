import React, { useEffect, useState } from 'react';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import { ToastProvider, useToast } from './components/common/Toast.jsx';
import { AppProvider, useApp } from './state/AppState.jsx';
import BottomNav from './components/navigation/BottomNav.jsx';
import InstallGuide from './components/common/InstallGuide.jsx';
import OfflineBadge from './components/common/OfflineBadge.jsx';
import UpdatePrompt from './components/common/UpdatePrompt.jsx';
import PlayersScreen from './components/players/PlayersScreen.jsx';
import SessionSetup from './components/sessions/SessionSetup.jsx';
import LiveScreen from './components/live/LiveScreen.jsx';
import MatchesScreen from './components/matches/MatchesScreen.jsx';
import StandingsScreen from './components/standings/StandingsScreen.jsx';
import HistoryScreen from './components/history/HistoryScreen.jsx';
import SettingsScreen from './components/settings/SettingsScreen.jsx';

function Shell() {
  const { ready, storageOk, activeSession } = useApp();
  const [tab, setTab] = useState(() => localStorage.getItem('lastTab') || 'players');
  useEffect(() => { localStorage.setItem('lastTab', tab); }, [tab]);

  // Session recovery: if a live session exists on boot, land on Live.
  useEffect(() => {
    if (ready && activeSession && localStorage.getItem('lastTab') !== 'live') setTab('live');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    if (activeSession && tab === 'session') setTab('live');
    if (!activeSession && tab === 'live') setTab('session');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSession]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50">
        <p className="text-emerald-700 font-bold animate-pulse">🏓 Loading Weed's MMR…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-emerald-50 flex flex-col">
      <UpdatePrompt />
      <header className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white safe-top sticky top-0 z-30 shadow">
        <OfflineBadge />
        <InstallGuide />
        <div className="px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg leading-tight">🏓 Weed's MMR</h1>
            <p className="text-[11px] opacity-80">Balance • Play • Dominate</p>
          </div>
          {activeSession && (
            <button onClick={() => setTab('live')} className="bg-white/20 rounded-xl px-3 min-h-[40px] text-xs font-bold">
              ● LIVE
            </button>
          )}
        </div>
      </header>

      {!storageOk && (
        <div className="bg-red-600 text-white text-xs font-bold text-center py-2 px-4">
          Storage is unavailable in this browser mode (e.g. some private tabs). Data will NOT be saved.
        </div>
      )}

      <main className="flex-1 max-w-lg w-full mx-auto" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 76px)' }}>
        {tab === 'players' && <PlayersScreen />}
        {tab === 'session' && <SessionSetup goLive={() => setTab('live')} />}
        {tab === 'live' && <LiveScreen goStandings={() => setTab('standings')} />}
        {tab === 'matches' && <MatchesScreen />}
        {tab === 'standings' && <StandingsScreen />}
        {tab === 'history' && <HistoryScreen goLive={() => setTab('live')} />}
        {tab === 'settings' && <SettingsScreen />}
      </main>

      <BottomNav tab={tab} setTab={setTab} hasLive={!!activeSession} />
    </div>
  );
}

function ShellWithNotify() {
  const notify = useToast();
  return (
    <AppProvider notify={notify}>
      <Shell />
    </AppProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <ShellWithNotify />
      </ToastProvider>
    </ErrorBoundary>
  );
}
