import React, { useMemo } from 'react';
import { useApp } from '../../state/AppState.jsx';
import { deriveStats, rankStandings, RANK_METHODS } from '../../logic/statistics.js';
import EmptyState from '../common/EmptyState.jsx';

const MEDALS = ['🥇', '🥈', '🥉'];

export default function StandingsScreen({ session }) {
  const { activeSession, settings, saveSettings } = useApp();
  const s = session || activeSession;
  const rows = useMemo(() => {
    if (!s) return [];
    return rankStandings(deriveStats(s.matches, s.roster), settings.ranking);
  }, [s, settings.ranking]);

  if (!s) return <div className="p-4"><EmptyState icon="🏆" title="No session" hint="Standings appear once a session has results." /></div>;

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-lg text-gray-900">🏆 Standings</h2>
        <select value={settings.ranking} onChange={e => saveSettings({ ranking: e.target.value })}
          className="rounded-xl border-2 border-gray-200 bg-white px-2 py-2 text-sm font-semibold text-gray-700" style={{ fontSize: 16 }}>
          {Object.entries(RANK_METHODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      {rows.length === 0 && <EmptyState icon="⏳" title="No completed matches yet" hint="Standings are always recalculated from match records." />}
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={r.id} className={`rounded-2xl p-3 shadow-sm flex items-center justify-between ${i === 0 ? 'bg-yellow-50 border-2 border-yellow-300' : 'bg-white'}`}>
            <div className="flex items-center gap-3">
              <span className="text-xl w-7 text-center font-bold text-gray-400">{MEDALS[i] || i + 1}</span>
              <div>
                <p className="font-bold text-gray-900 text-base">{r.name}</p>
                <p className="text-xs text-gray-500">{r.avgFor} for / {r.avgAgainst} against per game{r.streak !== 0 ? ` • ${r.streak > 0 ? 'W' : 'L'}${Math.abs(r.streak)} streak` : ''}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-gray-900">{r.wins}–{r.losses}</p>
              <p className={`text-xs font-bold ${r.diff > 0 ? 'text-emerald-600' : r.diff < 0 ? 'text-red-500' : 'text-gray-400'}`}>{r.diff > 0 ? '+' : ''}{r.diff} • {(r.winPct * 100).toFixed(0)}%</p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-gray-400 text-center">Ranked by {RANK_METHODS[settings.ranking].toLowerCase()}, then tiebreakers. Always derived from completed matches.</p>
    </div>
  );
}
