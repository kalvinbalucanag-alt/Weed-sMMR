import React from 'react';
import { useApp } from '../../state/AppState.jsx';
import MatchCard from './MatchCard.jsx';
import DuprExport from './DuprExport.jsx';
import EmptyState from '../common/EmptyState.jsx';

export default function MatchesScreen() {
  const { activeSession: s } = useApp();
  if (!s) return <div className="p-4"><EmptyState icon="📅" title="No active session" hint="Start one in the Session tab to see the match schedule." /></div>;
  const sorted = [...s.matches].sort((a, b) => a.round - b.round || a.court - b.court);
  return (
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-lg text-gray-900">Match Schedule</h2>
        <span className="text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded-lg">{s.matches.filter(m => m.result).length}/{s.matches.length} done</span>
      </div>
      <DuprExport session={s} />
      {sorted.map(m => <MatchCard key={m.id} match={m} courts={s.config.courts} />)}
    </div>
  );
}
