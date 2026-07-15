import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export default function OfflineBadge() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener('online', up); window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);
  if (online) return null;
  return (
    <div className="bg-amber-500 text-white text-xs font-bold text-center py-1 flex items-center justify-center gap-1">
      <WifiOff size={12} /> Offline — everything still works, data saved on this device
    </div>
  );
}
