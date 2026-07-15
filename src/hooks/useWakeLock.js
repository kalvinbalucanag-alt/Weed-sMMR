import { useEffect, useRef, useState } from 'react';

export function useWakeLock(enabled) {
  const [active, setActive] = useState(false);
  const [supported] = useState(() => 'wakeLock' in navigator);
  const lockRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    async function request() {
      if (!supported || !enabled) return;
      try {
        lockRef.current = await navigator.wakeLock.request('screen');
        if (!cancelled) setActive(true);
        lockRef.current.addEventListener('release', () => setActive(false));
      } catch { setActive(false); }
    }
    request();
    const onVis = () => { if (document.visibilityState === 'visible' && enabled) request(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      lockRef.current?.release?.().catch(() => {});
      setActive(false);
    };
  }, [enabled, supported]);

  return { supported, active };
}
