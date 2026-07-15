import React from 'react';
export default function EmptyState({ icon = '🏓', title, hint }) {
  return (
    <div className="bg-white rounded-2xl p-8 text-center shadow-sm">
      <p className="text-3xl mb-2">{icon}</p>
      <p className="font-bold text-gray-800">{title}</p>
      {hint && <p className="text-sm text-gray-500 mt-1">{hint}</p>}
    </div>
  );
}
