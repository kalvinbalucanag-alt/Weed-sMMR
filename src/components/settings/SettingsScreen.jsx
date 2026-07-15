import React, { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppState.jsx';
import { useToast } from '../common/Toast.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import { exportBackup, importBackup, validateBackup } from '../../services/backup.js';
import { restoreLatestSnapshot, takeSnapshot, db } from '../../services/database.js';
import { shareOrDownload } from '../../services/exports.js';
import { APP_VERSION, SCHEMA_VERSION } from '../../services/migrations.js';

export default function SettingsScreen() {
  const { players, sessions, reloadAll, settings, saveSettings } = useApp();
  const notify = useToast();
  const fileRef = useRef(null);
  const [pendingImport, setPendingImport] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const doExport = async () => {
    const b = await exportBackup();
    const name = `weeds-mmr-backup-${new Date().toISOString().slice(0, 10)}.json`;
    await shareOrDownload(name, JSON.stringify(b, null, 2), 'application/json');
    notify(`Backup: ${b.counts.players} players, ${b.counts.sessions} sessions, ${b.counts.matches} matches`, 'success');
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const obj = JSON.parse(await f.text());
      const v = validateBackup(obj);
      if (!v.ok) { notify('Invalid backup: ' + v.errors[0], 'error'); }
      else setPendingImport(obj);
    } catch { notify('Could not read that file as JSON', 'error'); }
    e.target.value = '';
  };

  const runImport = async (mode) => {
    try {
      const counts = await importBackup(pendingImport, mode);
      await reloadAll();
      notify(`${mode === 'replace' ? 'Replaced with' : 'Merged'} backup (${counts.players ?? '?'} players)`, 'success');
    } catch (err) { notify('Import failed: ' + err.message, 'error'); }
    setPendingImport(null);
  };

  return (
    <div className="p-4 space-y-4">
      <h2 className="font-bold text-lg text-gray-900">Settings, Data & Backup</h2>

      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <p className="font-bold text-gray-800 text-sm">Preferences</p>
        <label className="flex items-center justify-between min-h-[44px]">
          <span className="text-sm text-gray-700">Keep screen awake during live sessions</span>
          <input type="checkbox" checked={settings.wakeLock} onChange={e => saveSettings({ wakeLock: e.target.checked })} className="w-6 h-6 accent-emerald-600" />
        </label>
        <p className="text-[11px] text-gray-400">Wake lock releases when the app is backgrounded; it re-requests automatically when you return.</p>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <p className="font-bold text-gray-800 text-sm">Backup</p>
        <button onClick={doExport} className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center gap-2"><Download size={16} /> Export full backup (JSON)</button>
        <button onClick={() => fileRef.current?.click()} className="w-full min-h-[48px] rounded-xl bg-gray-100 text-gray-700 font-bold flex items-center justify-center gap-2"><Upload size={16} /> Import backup</button>
        <input ref={fileRef} type="file" accept=".json" className="hidden" onChange={onFile} />
        <button onClick={async () => {
          const ok = await restoreLatestSnapshot();
          if (ok) { await reloadAll(); notify('Restored latest internal snapshot', 'success'); }
          else notify('No internal snapshot found yet', 'error');
        }} className="w-full min-h-[48px] rounded-xl bg-amber-50 text-amber-700 font-bold flex items-center justify-center gap-2"><RotateCcw size={16} /> Restore internal snapshot</button>
        <p className="text-[11px] text-gray-400">A snapshot is taken automatically before every import, reset, and session start (last 5 kept).</p>
      </div>

      <div className="bg-white rounded-2xl p-4 shadow-sm space-y-2">
        <p className="font-bold text-red-600 text-sm">Danger zone</p>
        <button onClick={() => setConfirmReset(true)} className="w-full min-h-[48px] rounded-xl bg-red-50 text-red-600 font-bold flex items-center justify-center gap-2"><Trash2 size={16} /> Reset all data</button>
      </div>

      <p className="text-center text-[11px] text-gray-400">Weed's MMR v{APP_VERSION} • schema v{SCHEMA_VERSION} • {players.length} players • {sessions.length} sessions • all data lives on this device</p>

      <ConfirmDialog open={!!pendingImport} title="Import backup"
        body={pendingImport ? `From ${pendingImport.exportedAtLocal || pendingImport.exportedAt}: ${pendingImport.counts?.players ?? '?'} players, ${pendingImport.counts?.sessions ?? '?'} sessions. Merge keeps current data; Replace overwrites everything. A snapshot is taken first either way.` : ''}
        confirmLabel="Merge"
        onCancel={() => runImport('replace')}
        onConfirm={() => runImport('merge')} />

      <ConfirmDialog open={confirmReset} danger title="Reset ALL data?"
        body="Every player, session, and result is deleted from this device. A snapshot is taken first, so one restore is possible."
        confirmLabel="Yes, reset everything"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          await takeSnapshot('pre-reset');
          await db.clear('players'); await db.clear('sessions'); await db.clear('settings');
          await db.setMeta('activeSessionId', null);
          await reloadAll();
          setConfirmReset(false);
          notify('All data reset (snapshot saved)', 'success');
        }} />
    </div>
  );
}
