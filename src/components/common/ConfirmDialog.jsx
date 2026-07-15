import React from 'react';

export default function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" onClick={onCancel}>
      <div className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-xl" onClick={e => e.stopPropagation()}
           style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <h3 className="font-bold text-lg text-gray-900">{title}</h3>
        {body && <p className="text-sm text-gray-600 mt-2">{body}</p>}
        <div className="flex gap-2 mt-5">
          <button onClick={onCancel} className="flex-1 min-h-[44px] rounded-xl font-bold bg-gray-100 text-gray-700">Cancel</button>
          <button onClick={onConfirm} className={`flex-1 min-h-[44px] rounded-xl font-bold text-white ${danger ? 'bg-red-600' : 'bg-emerald-600'}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
