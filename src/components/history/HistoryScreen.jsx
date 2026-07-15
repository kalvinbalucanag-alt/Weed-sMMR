import React, { useState } from 'react';
import { Trash2, Play, Pencil, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../../state/AppState.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import EmptyState from '../common/EmptyState.jsx';
import StandingsScreen from '../standings/StandingsScreen.jsx';
import DuprExport from '../matches/DuprExport.jsx';
import { completedMatches } from '../../logic/statistics.js';

export default function HistoryScreen({ goLive }) {
  const { sessions, activeSession, resumeSession, deleteSession, renameSession } = useApp();
  const [expanded, setExpanded] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [newName, setNewName] = useState('');
  const list = [...sessions].sort((a, b) => b.startedAt - a.startedAt);

  return (
    <div className="p-4 space-y-3">
      <h2 className="font-bold text-lg text-gray-900">Session History ({list.length})</h2>
      {list.length === 0 && <EmptyState icon="📖" title="No sessions yet" />}
      {list.map(s => {
        const done = completedMatches(s.matches || []).length;
        const isActive = activeSession?.id === s.id;
        return (
          <div key={s.id} className={`rounded-2xl p-4 shadow-sm ${isActive ? 'bg-emerald-50 border-2 border-emerald-400' : 'bg-white'}`}>
            <div className="flex justify-between items-start">
              <div className="flex-1">
                {renaming === s.id ? (
                  <div className="flex gap-2">
                    <input value={newName} onChange={e => setNewName(e.target.value)} className="flex-1 px-2 py-1 rounded-lg border-2 border-gray-200" style={{ fontSize: 16 }} />
                    <button onClick={() => { renameSession(s.id, newName || s.name); setRenaming(null); }} className="text-emerald-700 font-bold text-sm">Save</button>
                  </div>
                ) : (
                  <p className="font-bold text-gray-900">{s.name} {isActive && <span className="text-[10px] font-bold bg-emerald-500 text-white px-1.5 py-0.5 rounded">ACTIVE</span>}</p>
                )}
                <p className="text-xs text-gray-500 mt-0.5">
                  {new Date(s.startedAt).toLocaleString()} • {s.roster.length} players • {done}/{s.matches?.length || 0} matches
                  {s.report && ` • fairness ${s.report.fairness.score}/100`}
                </p>
              </div>
              <div className="flex gap-1">
                <button aria-label="Rename" onClick={() => { setRenaming(s.id); setNewName(s.name); }} className="min-w-[40px] min-h-[40px] rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center"><Pencil size={15} /></button>
                <button aria-label="Delete" onClick={() => setConfirmDel(s.id)} className="min-w-[40px] min-h-[40px] rounded-xl bg-gray-50 text-red-500 flex items-center justify-center"><Trash2 size={15} /></button>
              </div>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 my-3">
              <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${s.matches?.length ? (done / s.matches.length) * 100 : 0}%` }} />
            </div>
            <div className="flex gap-2">
              {s.status !== 'completed' && !isActive && (
                <button onClick={() => { resumeSession(s.id); goLive(); }} className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-bold text-sm flex items-center justify-center gap-1"><Play size={14} /> Resume</button>
              )}
              <button onClick={() => setExpanded(expanded === s.id ? null : s.id)}
                className="flex-1 min-h-[44px] rounded-xl bg-gray-100 text-gray-700 font-bold text-sm flex items-center justify-center gap-1">
                {expanded === s.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />} {expanded === s.id ? 'Hide' : 'Details'}
              </button>
            </div>
            {expanded === s.id && (
              <div className="mt-3 space-y-3">
                <DuprExport session={s} />
                <div className="-mx-4"><StandingsScreen session={s} /></div>
                <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-600 space-y-1">
                  <p className="font-bold text-gray-800">Match-by-match</p>
                  {(s.matches || []).filter(m => m.result).map(m => (
                    <p key={m.id}>R{m.round}C{m.court}: {m.team1Names.join(' & ')} {m.result.t1Score}–{m.result.t2Score} {m.team2Names.join(' & ')}</p>
                  ))}
                  {s.audit?.length > 0 && (
                    <>
                      <p className="font-bold text-gray-800 mt-2">Audit</p>
                      {s.audit.slice(-8).map((a, i) => <p key={i}>{new Date(a.at).toLocaleTimeString()} — {a.what}</p>)}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
      <ConfirmDialog open={!!confirmDel} danger title="Delete this session?"
        body="Its matches and results are removed permanently. Lifetime player stats will recalculate without them."
        confirmLabel="Delete session"
        onCancel={() => setConfirmDel(null)}
        onConfirm={() => { deleteSession(confirmDel); setConfirmDel(null); }} />
    </div>
  );
}
