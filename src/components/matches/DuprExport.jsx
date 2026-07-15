import React, { useState } from 'react';
import { Copy, Share2, FileDown } from 'lucide-react';
import { duprText, duprCsv, shareOrDownload, copyText } from '../../services/exports.js';
import { useToast } from '../common/Toast.jsx';

export default function DuprExport({ session }) {
  const notify = useToast();
  const [open, setOpen] = useState(false);
  const text = duprText(session);
  return (
    <div className="bg-white rounded-2xl p-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-bold text-gray-900 text-sm">📋 Prepared for manual DUPR entry</p>
          <p className="text-[11px] text-gray-500">No automatic sync — you enter these in the DUPR app yourself.</p>
        </div>
        <button onClick={() => setOpen(o => !o)} className="text-emerald-700 text-xs font-bold min-h-[40px] px-3">{open ? 'Hide' : 'Show'}</button>
      </div>
      {open && (
        <>
          <pre className="mt-2 bg-gray-900 text-green-400 rounded-xl p-3 text-xs whitespace-pre-wrap font-mono max-h-72 overflow-auto">{text}</pre>
          <div className="grid grid-cols-3 gap-2 mt-2">
            <button onClick={async () => notify((await copyText(text)) ? 'Copied!' : 'Copy failed', 'success')}
              className="min-h-[44px] rounded-xl bg-gray-100 text-gray-700 text-xs font-bold flex items-center justify-center gap-1"><Copy size={13} /> Copy</button>
            <button onClick={() => shareOrDownload('dupr-results.txt', text)}
              className="min-h-[44px] rounded-xl bg-gray-100 text-gray-700 text-xs font-bold flex items-center justify-center gap-1"><Share2 size={13} /> Share</button>
            <button onClick={() => shareOrDownload('dupr-results.csv', duprCsv(session), 'text/csv')}
              className="min-h-[44px] rounded-xl bg-gray-100 text-gray-700 text-xs font-bold flex items-center justify-center gap-1"><FileDown size={13} /> CSV</button>
          </div>
        </>
      )}
    </div>
  );
}
