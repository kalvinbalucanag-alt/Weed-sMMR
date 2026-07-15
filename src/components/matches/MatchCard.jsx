import React, { useState } from 'react';
import { RotateCcw, Trash2, SkipForward, ArrowLeftRight } from 'lucide-react';
import ScoreEntry from './ScoreEntry.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { useApp } from '../../state/AppState.jsx';

export default function MatchCard({ match, courts = 1, compact = false }) {
  const { enterResult, clearResult, setMatchStatus, moveMatchCourt } = useApp();
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const done = !!match.result;
  const winner = done ? (match.result.t1Score > match.result.t2Score ? 'team1' : 'team2') : null;

  return (
    <div className={`rounded-2xl p-4 shadow-sm ${done ? 'bg-yellow-50 border-2 border-yellow-300' : match.status === 'skipped' ? 'bg-gray-100 opacity-70' : 'bg-white'}`}>
      <div className="flex items-center gap-2 flex-wrap mb-2">
        <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-1 rounded-lg">R{match.round} • Court {match.court}</span>
        {match.estStart && !done && <span className="text-xs text-gray-500">{match.estStart}</span>}
        {done && <span className="text-xs font-bold bg-gray-900 text-white px-2 py-1 rounded-lg">{match.result.t1Score}–{match.result.t2Score}</span>}
        {match.status === 'skipped' && <span className="text-xs font-bold bg-gray-400 text-white px-2 py-1 rounded-lg">Skipped</span>}
        {match.status === 'abandoned' && <span className="text-xs font-bold bg-orange-500 text-white px-2 py-1 rounded-lg">Abandoned</span>}
        {match.status === 'delayed' && <span className="text-xs font-bold bg-amber-500 text-white px-2 py-1 rounded-lg">Delayed</span>}
      </div>

      <div className="grid grid-cols-2 gap-2 mb-2">
        {[{ names: match.team1Names, avg: match.avg1, key: 'team1', c: 'blue' },
          { names: match.team2Names, avg: match.avg2, key: 'team2', c: 'red' }].map(t => (
          <div key={t.key} className={`rounded-xl p-2 border-2 ${winner === t.key
            ? (t.c === 'blue' ? 'bg-blue-600 border-blue-800 text-white' : 'bg-red-600 border-red-800 text-white')
            : (t.c === 'blue' ? 'bg-blue-50 border-blue-200' : 'bg-red-50 border-red-200')}`}>
            <p className={`text-[11px] font-bold ${winner === t.key ? 'text-white' : t.c === 'blue' ? 'text-blue-600' : 'text-red-600'}`}>
              {winner === t.key ? '🏆 ' : ''}TEAM {t.key === 'team1' ? 1 : 2}
            </p>
            {t.names.map((n, i) => <p key={i} className={`text-base font-semibold leading-tight ${winner === t.key ? 'text-white' : 'text-gray-800'}`}>{n}</p>)}
            <p className={`text-[11px] font-bold mt-1 ${winner === t.key ? 'opacity-80' : 'text-gray-500'}`}>Avg {t.avg}</p>
          </div>
        ))}
      </div>

      {!compact && match.balanceReason && !done && (
        <p className="text-[11px] text-gray-400 mb-2">⚖️ {match.balanceReason}</p>
      )}

      {!done && match.status !== 'skipped' && !editing && (
        <div className="space-y-2">
          <ScoreEntry match={match} onConfirm={(w, l) => enterResult(match.id, w, l)} />
          {!compact && (
            <div className="flex gap-2">
              <button onClick={() => setMatchStatus(match.id, match.status === 'delayed' ? 'scheduled' : 'delayed')}
                className="flex-1 min-h-[40px] text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl">
                {match.status === 'delayed' ? 'Resume' : 'Delay'}
              </button>
              <button onClick={() => setMatchStatus(match.id, 'skipped')}
                className="flex-1 min-h-[40px] text-xs font-bold text-gray-600 bg-gray-100 rounded-xl flex items-center justify-center gap-1">
                <SkipForward size={12} /> Skip
              </button>
              {courts > 1 && (
                <button onClick={() => moveMatchCourt(match.id, (match.court % courts) + 1)}
                  className="flex-1 min-h-[40px] text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-center gap-1">
                  <ArrowLeftRight size={12} /> Court {(match.court % courts) + 1}
                </button>
              )}
            </div>
          )}
        </div>
      )}
      {match.status === 'skipped' && !done && (
        <button onClick={() => setMatchStatus(match.id, 'scheduled')} className="w-full min-h-[40px] text-xs font-bold text-emerald-700 bg-emerald-50 rounded-xl">Restore match</button>
      )}

      {done && !editing && (
        <div className="flex gap-2">
          <button onClick={() => setEditing(true)}
            className="flex-1 min-h-[44px] text-xs font-bold text-orange-700 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-center gap-1">
            <RotateCcw size={13} /> Edit result
          </button>
          <button onClick={() => setConfirmDel(true)}
            className="min-h-[44px] px-4 text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl flex items-center justify-center gap-1">
            <Trash2 size={13} /> Delete
          </button>
        </div>
      )}
      {done && editing && (
        <ScoreEntry match={match} onCancel={() => setEditing(false)}
          onConfirm={(w, l) => { enterResult(match.id, w, l); setEditing(false); }} />
      )}

      <ConfirmDialog open={confirmDel} danger title="Delete this result?"
        body="The match returns to the schedule and all standings are recalculated."
        confirmLabel="Delete result"
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => { clearResult(match.id); setConfirmDel(false); }} />
    </div>
  );
}
