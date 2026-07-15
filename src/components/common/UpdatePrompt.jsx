import React, { useEffect, useState } from 'react';

// Uses vite-plugin-pwa virtual module; guarded so dev/test without SW still works.
export default function UpdatePrompt() {
  const [needRefresh, setNeedRefresh] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updateSW, setUpdateSW] = useState(null);

  useEffect(() => {
    let mounted = true;
    import('virtual:pwa-register')
      .then(({ registerSW }) => {
        const update = registerSW({
          onNeedRefresh: () => mounted && setNeedRefresh(true),
          onOfflineReady: () => mounted && setOfflineReady(true),
        });
        if (mounted) setUpdateSW(() => update);
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  if (offlineReady && !needRefresh) {
    setTimeout(() => setOfflineReady(false), 3500);
    return <div className="fixed top-2 left-3 right-3 z-50 bg-emerald-600 text-white rounded-xl px-4 py-2 text-sm font-semibold text-center shadow">✓ Ready to work offline</div>;
  }
  if (!needRefresh) return null;
  return (
    <div className="fixed top-2 left-3 right-3 z-50 bg-gray-900 text-white rounded-xl px-4 py-3 text-sm shadow-lg flex items-center gap-3">
      <span className="flex-1 font-semibold">A new version is available.</span>
      <button className="bg-emerald-500 rounded-lg px-3 py-2 font-bold min-h-[40px]" onClick={() => updateSW?.(true)}>Update</button>
      <button className="text-gray-300 px-2" onClick={() => setNeedRefresh(false)}>Later</button>
    </div>
  );
}
