import React, { useState } from 'react';
import { losingScoreOptions, WIN_SCORE } from '../../logic/scoreValidation.js';

// Flow: 1) tap winning team  2) tap losing score 0-10  3) confirm. Winner auto = 11.
export default function ScoreEntry({ match, onConfirm, onCancel }) {
  const [winner, setWinner] = useState(null);
  const [losing, setLosing] = useState(null);

  const canConfirm = winner !== null && losing !== null;

  return (
    <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
      <p className="text-xs font-bold text-gray-700 mb-2">1. Tap the winning team</p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        <button onClick={() => setWinner('team1')}
          className={`min-h-[56px] rounded-xl p-2 border-2 text-left transition ${winner === 'team1' ? 'bg-blue-600 border-blue-800 text-white' : 'bg-blue-50 border-blue-300 text-gray-800'}`}>
          <span className="text-xs font-bold block">{winner === 'team1' ? '🏆 ' : ''}TEAM 1</span>
          <span className="text-sm font-semibold">{match.team1Names.join(' & ')}</span>
        </button>
        <button onClick={() => setWinner('team2')}
          className={`min-h-[56px] rounded-xl p-2 border-2 text-left transition ${winner === 'team2' ? 'bg-red-600 border-red-800 text-white' : 'bg-red-50 border-red-300 text-gray-800'}`}>
          <span className="text-xs font-bold block">{winner === 'team2' ? '🏆 ' : ''}TEAM 2</span>
          <span className="text-sm font-semibold">{match.team2Names.join(' & ')}</span>
        </button>
      </div>

      <p className="text-xs font-bold text-gray-700 mb-2">2. Tap the losing team's score</p>
      <div className="grid grid-cols-6 gap-1.5 mb-3">
        {losingScoreOptions().map(n => (
          <button key={n} onClick={() => setLosing(n)}
            className={`min-h-[44px] rounded-lg font-bold transition ${losing === n ? 'bg-emerald-600 text-white shadow' : 'bg-white border border-gray-300 text-gray-700'}`}>
            {n}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        {onCancel && <button onClick={onCancel} className="flex-1 min-h-[48px] rounded-xl font-bold bg-gray-200 text-gray-700">Cancel</button>}
        <button disabled={!canConfirm} onClick={() => onConfirm(winner, losing)}
          className={`flex-[2] min-h-[48px] rounded-xl font-bold transition ${canConfirm ? 'bg-emerald-600 text-white shadow' : 'bg-gray-300 text-gray-500'}`}>
          {canConfirm
            ? `✓ Confirm ${winner === 'team1' ? 'Team 1' : 'Team 2'} wins ${WIN_SCORE}–${losing}`
            : 'Pick winner and losing score'}
        </button>
      </div>
      <p className="text-[11px] text-gray-400 text-center mt-2">First to 11 • sudden death at 10–10 • no win-by-two</p>
    </div>
  );
}
