import React, { useMemo, useState } from 'react';
import { RotateCcw, UserPlus, LogOut, Pause, Play, Flag, Monitor, RefreshCw, Moon } from 'lucide-react';
import { useApp } from '../../state/AppState.jsx';
import { useToast } from '../common/Toast.jsx';
import { useWakeLock } from '../../hooks/useWakeLock.js';
import MatchCard from '../matches/MatchCard.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { completedMatches } from '../../logic/statistics.js';

export default function LiveScreen({ goStandings }) {
  const { activeSession: s, players, settings, saveSettings, undo, endSession, setAttendance, addLatePlayer, regenerateFuture } = useApp();
  const notify = useToast();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [managing, setManaging] = useState(false);
  const [display, setDisplay] = useState(false);
  const { supported: wlSupported, active: wlActive } = useWakeLock(settings.wakeLock && !!s);

  const derived = useMemo(() => {
    if (!s) return null;
    const pending = s.matches.filter(m => !m.result && m.status !== 'skipped');
    const done = completedMatches(s.matches);
    const currentRound = pending.length ? Math.min(...pending.map(m => m.round)) : null;
    const now = pending.filter(m => m.round === currentRound);
    const next = pending.filter(m => m.round === (currentRound ?? 0) + 1);
    const playingIds = new Set(now.flatMap(m => [...m.team1, ...m.team2]));
    const resting = s.roster.filter(p => {
      const a = s.attendance[p.id];
      if (!a || a.status === 'absent' || (a.toRound && currentRound > a.toRound)) return false;
      if (a.fromRound && currentRound < a.fromRound) return false;
      return !playingIds.has(p.id);
    });
    const gamesPer = {};
    for (const p of s.roster) gamesPer[p.id] = 0;
    for (const m of s.matches) for (const id of [...m.team1, ...m.team2]) if (gamesPer[id] !== undefined) gamesPer[id]++;
    const elapsed = Math.floor((Date.now() - s.startedAt) / 60000);
    const remainingRounds = pending.length ? new Set(pending.map(m => m.round)).size : 0;
    const eta = new Date(Date.now() + remainingRounds * s.config.gameMin * 60000);
    return { pending, done, currentRound, now, next, resting, gamesPer, elapsed, eta };
  }, [s]);

  if (!s) return <div className="p-4"><EmptyState icon="🎮" title="No active session" hint="Plan one in the Session tab." /></div>;
  const d = derived;
  const lateCandidates = players.filter(p => !p.archived && !s.roster.find(r => r.id === p.id));

  if (display) return <DisplayMode s={s} d={d} exit={() => setDisplay(false)} />;

  return (
    <div className="p-4 space-y-4">
      {/* status header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-4 shadow-lg">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs font-bold uppercase opacity-80">{s.status === 'paused' ? '⏸ Paused' : 'Live'} • Round {d.currentRound ?? '—'}</p>
            <p className="font-bold text-xl">{s.name}</p>
            <p className="text-sm opacity-90">{d.done.length}/{s.matches.length} done • {d.elapsed} min in • ETA {d.eta.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</p>
            <p className="text-xs opacity-80 mt-0.5">Fairness {s.fairness?.score ?? '—'}/100{s.guaranteeWarning ? ' • ⚠️ min-game guarantee affected' : ''}</p>
          </div>
          <div className="flex flex-col gap-1 items-end">
            <button onClick={() => setDisplay(true)} aria-label="Display mode" className="bg-white/20 rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center"><Monitor size={18} /></button>
            {wlSupported && (
              <button onClick={() => saveSettings({ wakeLock: !settings.wakeLock })} aria-label="Keep screen awake"
                className={`rounded-xl min-w-[44px] min-h-[44px] flex items-center justify-center ${wlActive ? 'bg-white text-emerald-700' : 'bg-white/20'}`}><Moon size={18} /></button>
            )}
          </div>
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={undo} disabled={!s.undoStack?.length}
            className="flex-1 min-h-[44px] rounded-xl bg-white/20 font-bold text-sm flex items-center justify-center gap-1 disabled:opacity-40"><RotateCcw size={14} /> Undo</button>
          <button onClick={() => setManaging(m => !m)} className="flex-1 min-h-[44px] rounded-xl bg-white/20 font-bold text-sm flex items-center justify-center gap-1"><UserPlus size={14} /> Players</button>
          <button onClick={() => setConfirmEnd(true)} className="flex-1 min-h-[44px] rounded-xl bg-red-500 font-bold text-sm flex items-center justify-center gap-1"><Flag size={14} /> End</button>
        </div>
      </div>

      {/* player management: late / leave / rest */}
      {managing && (
        <div className="bg-white rounded-2xl p-4 shadow-sm space-y-3">
          <h3 className="font-bold text-gray-900">Attendance (round {d.currentRound ?? '—'})</h3>
          <p className="text-xs text-gray-500">Completed matches are never changed — only future rounds are rebuilt.</p>
          <div className="space-y-2">
            {s.roster.map(p => {
              const a = s.attendance[p.id] || { status: 'present' };
              const left = a.toRound && d.currentRound > a.toRound;
              return (
                <div key={p.id} className="flex items-center justify-between bg-gray-50 rounded-xl p-2">
                  <div>
                    <p className="font-semibold text-gray-800">{p.name}</p>
                    <p className="text-xs text-gray-500">{d.gamesPer[p.id]} game(s){left ? ' • left' : a.status === 'late' ? ` • joins R${a.fromRound}` : ''}</p>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setAttendance(p.id, { restRounds: [...(a.restRounds || []), d.currentRound] }, `${p.name} resting R${d.currentRound}`)}
                      className="min-h-[40px] px-3 rounded-lg bg-amber-50 text-amber-700 text-xs font-bold">Rest</button>
                    <button onClick={() => { setAttendance(p.id, { toRound: (d.currentRound ?? 1) - 1 }, `${p.name} left early`); notify(`${p.name} marked as left`, 'info'); }}
                      className="min-h-[40px] px-3 rounded-lg bg-red-50 text-red-600 text-xs font-bold flex items-center gap-1"><LogOut size={12} /> Left</button>
                  </div>
                </div>
              );
            })}
          </div>
          {lateCandidates.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-1">Add late player (joins round {(d.currentRound ?? 0) + 1})</p>
              <div className="flex flex-wrap gap-1.5">
                {lateCandidates.map(p => (
                  <button key={p.id} onClick={() => { addLatePlayer(p, (d.currentRound ?? 0) + 1); notify(`${p.name} joins next round`, 'success'); }}
                    className="px-3 min-h-[40px] rounded-xl bg-emerald-50 text-emerald-700 text-sm font-bold">+ {p.name} ({p.dupr.toFixed(1)})</button>
                ))}
              </div>
            </div>
          )}
          <button onClick={() => { regenerateFuture(); notify('Future rounds regenerated', 'success'); }}
            className="w-full min-h-[44px] rounded-xl bg-blue-50 text-blue-700 font-bold text-sm flex items-center justify-center gap-1"><RefreshCw size={14} /> Regenerate future rounds</button>
        </div>
      )}

      {/* now playing */}
      <section>
        <h3 className="font-bold text-gray-900 mb-2">▶️ Now — Round {d.currentRound ?? '—'}</h3>
        {d.now.length === 0 && <EmptyState icon="🎉" title="All matches complete!" hint="End the session to lock in the report." />}
        <div className="space-y-3">{d.now.map(m => <MatchCard key={m.id} match={m} courts={s.config.courts} />)}</div>
      </section>

      {d.resting.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3">
          <p className="text-xs font-bold text-amber-800 mb-1">💤 Resting this round</p>
          <p className="text-sm text-amber-900 font-semibold">{d.resting.map(p => p.name).join(', ')}</p>
        </div>
      )}

      {d.next.length > 0 && (
        <section>
          <h3 className="font-bold text-gray-900 mb-2">⏭ On deck — Round {(d.currentRound ?? 0) + 1}</h3>
          <div className="space-y-2">
            {d.next.map(m => (
              <div key={m.id} className="bg-white rounded-xl p-3 shadow-sm text-sm">
                <span className="text-xs font-bold bg-teal-100 text-teal-800 px-2 py-0.5 rounded mr-2">Court {m.court}</span>
                <span className="font-semibold text-gray-800">{m.team1Names.join(' & ')}</span>
                <span className="text-gray-400"> vs </span>
                <span className="font-semibold text-gray-800">{m.team2Names.join(' & ')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* games per player */}
      <div className="bg-white rounded-2xl p-3 shadow-sm">
        <p className="text-xs font-bold text-gray-700 mb-2">Games per player (min {s.config.minGames})</p>
        <div className="flex flex-wrap gap-1.5">
          {s.roster.map(p => (
            <span key={p.id} className={`px-2 py-1 rounded-lg text-xs font-bold ${d.gamesPer[p.id] >= s.config.minGames ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
              {p.name}: {d.gamesPer[p.id]}
            </span>
          ))}
        </div>
      </div>

      <ConfirmDialog open={confirmEnd} title="End this session?"
        body={`${d.done.length} of ${s.matches.length} matches completed. A final report and standings will be saved to History.`}
        confirmLabel="End session"
        onCancel={() => setConfirmEnd(false)}
        onConfirm={async () => { setConfirmEnd(false); await endSession(); notify('Session saved to History', 'success'); goStandings(); }} />
    </div>
  );
}

function DisplayMode({ s, d, exit }) {
  return (
    <div className="fixed inset-0 z-40 bg-emerald-900 text-white p-6 overflow-auto" onClick={exit}>
      <p className="text-center text-emerald-300 font-bold text-xl mb-4">ROUND {d.currentRound ?? '—'} • tap to exit</p>
      <div className="space-y-4 max-w-lg mx-auto">
        {d.now.map(m => (
          <div key={m.id} className="bg-emerald-800 rounded-2xl p-5">
            <p className="text-emerald-300 font-bold text-2xl mb-2">COURT {m.court}</p>
            <p className="text-3xl font-bold leading-snug">{m.team1Names.join(' & ')}</p>
            <p className="text-emerald-400 text-xl my-1">vs</p>
            <p className="text-3xl font-bold leading-snug">{m.team2Names.join(' & ')}</p>
          </div>
        ))}
        {d.next.length > 0 && (
          <div className="bg-emerald-800/50 rounded-2xl p-4">
            <p className="text-emerald-300 font-bold text-lg mb-1">ON DECK</p>
            {d.next.map(m => <p key={m.id} className="text-xl font-semibold">C{m.court}: {m.team1Names.join(' & ')} vs {m.team2Names.join(' & ')}</p>)}
          </div>
        )}
        {d.resting.length > 0 && <p className="text-center text-2xl text-amber-300 font-bold">💤 {d.resting.map(p => p.name).join(', ')}</p>}
      </div>
    </div>
  );
}
