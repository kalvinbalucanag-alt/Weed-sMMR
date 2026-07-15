import React, { useState } from 'react';

// Tap-only DUPR picker: tier 2.x / 3.x / 4.x, then decimal grid.
export default function DuprPicker({ value, onPick, compact = false }) {
  const [tier, setTier] = useState(value ? String(Math.floor(value)) : '3');
  return (
    <div>
      <div className="flex gap-2 mb-2">
        {['2', '3', '4'].map(t => (
          <button key={t} onClick={() => setTier(t)}
            className={`flex-1 min-h-[44px] rounded-xl font-bold transition ${tier === t ? 'bg-emerald-600 text-white shadow' : 'bg-gray-100 text-gray-700'}`}>
            {compact ? `${t}.x` : `${t}.0 – ${t}.9`}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 10 }, (_, d) => `${tier}.${d}`).map(r => (
          <button key={r} onClick={() => onPick(parseFloat(r))}
            className={`min-h-[44px] rounded-lg font-bold text-sm transition ${parseFloat(r) === value ? 'bg-emerald-600 text-white shadow' : 'bg-gray-100 text-gray-700'}`}>
            {r}
          </button>
        ))}
      </div>
    </div>
  );
}
