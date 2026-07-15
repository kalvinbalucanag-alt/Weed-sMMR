import React, { createContext, useCallback, useContext, useState } from 'react';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const notify = useCallback((text, kind = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts(t => [...t, { id, text, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={notify}>
      {children}
      <div className="fixed left-3 right-3 z-50 space-y-2 pointer-events-none" style={{ bottom: 'calc(env(safe-area-inset-bottom) + 88px)' }}>
        {toasts.map(t => (
          <div key={t.id} role="status" className={`rounded-xl px-4 py-3 text-sm font-semibold shadow-lg text-white ${
            t.kind === 'error' ? 'bg-red-600' : t.kind === 'success' ? 'bg-emerald-600' : 'bg-gray-800'
          }`}>{t.text}</div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
