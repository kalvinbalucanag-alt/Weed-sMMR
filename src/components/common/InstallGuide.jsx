import React, { useState } from 'react';
import { Share, X } from 'lucide-react';

function isIosSafari() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua);
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return ios && safari;
}
function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export default function InstallGuide() {
  const [dismissed, setDismissed] = useState(() => localStorage.getItem('installGuideDismissed') === '1');
  if (dismissed || !isIosSafari() || isStandalone()) return null;
  return (
    <div className="bg-emerald-600 text-white p-3 text-sm flex items-start gap-2">
      <Share size={18} className="mt-0.5 shrink-0" />
      <p className="flex-1">Install: tap <b>Share</b> → <b>Add to Home Screen</b> → <b>Add</b>. Works offline afterwards.</p>
      <button aria-label="Dismiss" onClick={() => { localStorage.setItem('installGuideDismissed', '1'); setDismissed(true); }}><X size={18} /></button>
    </div>
  );
}
