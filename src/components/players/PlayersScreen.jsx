import React, { useMemo, useRef, useState } from 'react';
import { Plus, Search, Archive, ArchiveRestore, Upload, Download, Pencil } from 'lucide-react';
import DuprPicker from './DuprPicker.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import EmptyState from '../common/EmptyState.jsx';
import { useApp } from '../../state/AppState.jsx';
import { useToast } from '../common/Toast.jsx';
import { deriveStats } from '../../logic/statistics.js';
import { playersCsv, parsePlayersCsv, shareOrDownload } from '../../services/exports.js';

const SORTS = { name: 'Name', dupr: 'DUPR', games: 'Games', wins: 'Wins', winPct: 'Win %' };

export default function PlayersScreen() {
  const { players, sessions, addPlayer, updatePlayer, importPlayers } = useApp();
  const notify = useToast();
  const [name, setName] = useState('');
  const [dupr, setDupr] = useState(null);
  const [guest, setGuest] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('dupr');
  const [showArchived, setShowArchived] = useState(false);
  const [dupWarn, setDupWarn] = useState(null);
  const [editing, setEditing] = useState(null);
  const [editName, setEditName] = useState('');
  const fileRef = useRef(null);

  // lifetime stats across all sessions — derived from completed matches, never stored
  const allMatches = useMemo(() => sessions.flatMap(s => s.matches || []), [sessions]);
  const stats = useMemo(() => deriveStats(allMatches, players), [allMatches, players]);

  const filtered = useMemo(() => {
    const list = players.filter(p => !!p.archived === showArchived &&
      p.name.toLowerCase().includes(search.toLowerCase()));
    const cmp = {
      name: (a, b) => a.name.localeCompare(b.name),
      dupr: (a, b) => b.dupr - a.dupr,
      games: (a, b) => (stats[b.id]?.games || 0) - (stats[a.id]?.games || 0),
      wins: (a, b) => (stats[b.id]?.wins || 0) - (stats[a.id]?.wins || 0),
      winPct: (a, b) => (stats[b.id]?.winPct || 0) - (stats[a.id]?.winPct || 0),
    }[sort];
    return [...list].sort(cmp); // never mutate state
  }, [players, search, sort, showArchived, stats]);

  const submit = async (allowDup = false) => {
    if (!name.trim() || dupr === null) return;
    const r = await addPlayer({ name, dupr, guest }, allowDup);
    if (!r.ok && r.reason === 'duplicate') { setDupWarn(r.existing); return; }
    if (r.ok) { notify(`${r.player.name} added (${dupr})`, 'success'); setName(''); setDupr(null); setGuest(false); }
  };

  const onImportFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      const text = await f.text();
      const list = f.name.endsWith('.json')
        ? JSON.parse(text).map(p => ({ name: p.name, dupr: parseFloat(p.dupr) || 3.0 }))
        : parsePlayersCsv(text);
      const n = await importPlayers(list);
      notify(`Imported ${n} player(s)`, 'success');
    } catch (err) { notify('Import failed: ' + err.message, 'error'); }
    e.target.value = '';
  };

  return (
    <div className="p-4 space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-bold text-lg text-gray-900 mb-3">Add Player</h2>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Player name"
          className="w-full px-3 py-3 border-2 border-gray-200 rounded-xl mb-3 text-base focus:outline-none focus:border-emerald-500"
          style={{ fontSize: 16 }} />
        <label className="block text-sm font-semibold text-gray-700 mb-1">DUPR rating</label>
        <DuprPicker value={dupr} onPick={setDupr} />
        <label className="flex items-center gap-2 mt-3 text-sm text-gray-600">
          <input type="checkbox" checked={guest} onChange={e => setGuest(e.target.checked)} className="w-5 h-5 accent-emerald-600" />
          Guest player (visitor, not a regular)
        </label>
        <button onClick={() => submit(false)} disabled={!name.trim() || dupr === null}
          className={`w-full min-h-[48px] mt-3 rounded-xl font-bold flex items-center justify-center gap-2 ${name.trim() && dupr !== null ? 'bg-emerald-600 text-white shadow' : 'bg-gray-200 text-gray-400'}`}>
          <Plus size={18} /> Add {name.trim() || 'player'}{dupr !== null ? ` (${dupr})` : ''}
        </button>
      </div>

      <div className="flex gap-2">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-3.5 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search"
            className="w-full pl-9 pr-3 py-3 rounded-xl border-2 border-gray-200 bg-white focus:outline-none focus:border-emerald-500" style={{ fontSize: 16 }} />
        </div>
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort players"
          className="rounded-xl border-2 border-gray-200 bg-white px-2 font-semibold text-sm text-gray-700" style={{ fontSize: 16 }}>
          {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-gray-900">{showArchived ? 'Archived' : 'Players'} ({filtered.length})</h2>
        <div className="flex gap-3 text-xs font-bold">
          <button onClick={() => fileRef.current?.click()} className="text-emerald-700 flex items-center gap-1"><Upload size={13} /> Import</button>
          <button onClick={() => shareOrDownload('players.csv', playersCsv(players), 'text/csv')} className="text-emerald-700 flex items-center gap-1"><Download size={13} /> Export</button>
          <button onClick={() => setShowArchived(a => !a)} className="text-gray-500">{showArchived ? 'Show active' : 'Show archived'}</button>
        </div>
        <input ref={fileRef} type="file" accept=".csv,.json" className="hidden" onChange={onImportFile} />
      </div>

      {filtered.length === 0 && <EmptyState title={showArchived ? 'No archived players' : 'No players yet'} hint="Add your regulars above, or import a CSV." />}

      <div className="space-y-2">
        {filtered.map(p => {
          const s = stats[p.id];
          return (
            <div key={p.id} className="bg-white rounded-2xl p-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-bold text-gray-900 text-base">{p.name} {p.guest && <span className="text-[10px] font-bold bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">GUEST</span>}</p>
                  <p className="text-sm font-bold text-emerald-600">DUPR {p.dupr.toFixed(1)}
                    {(p.ratingHistory?.length || 0) > 1 && (() => {
                      const last = p.ratingHistory[p.ratingHistory.length - 1];
                      return last.change ? <span className={`ml-2 text-xs ${last.change > 0 ? 'text-green-600' : 'text-red-600'}`}>{last.change > 0 ? '↑' : '↓'} {Math.abs(last.change).toFixed(1)}</span> : null;
                    })()}
                  </p>
                  {s?.games > 0 && <p className="text-xs text-gray-500 mt-0.5">{s.wins}W–{s.losses}L • {(s.winPct * 100).toFixed(0)}% • {s.diff >= 0 ? '+' : ''}{s.diff} pts</p>}
                </div>
                <div className="flex gap-1">
                  <button aria-label="Edit" onClick={() => { setEditing(editing === p.id ? null : p.id); setEditName(p.name); }}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center"><Pencil size={16} /></button>
                  <button aria-label={p.archived ? 'Restore' : 'Archive'}
                    onClick={() => { updatePlayer(p.id, { archived: !p.archived }); notify(p.archived ? `${p.name} restored` : `${p.name} archived`); }}
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-gray-50 text-gray-500 flex items-center justify-center">
                    {p.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
                  </button>
                </div>
              </div>
              {editing === p.id && (
                <div className="mt-3 bg-gray-50 rounded-xl p-3">
                  <input value={editName} onChange={e => setEditName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border-2 border-gray-200 mb-2" style={{ fontSize: 16 }} />
                  <DuprPicker compact value={p.dupr} onPick={r => { updatePlayer(p.id, { dupr: r }); notify(`${p.name} → ${r}`, 'success'); }} />
                  <div className="flex gap-2 mt-2">
                    <button onClick={() => { if (editName.trim()) { updatePlayer(p.id, { name: editName.trim() }); } setEditing(null); }}
                      className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 text-white font-bold text-sm">Save name</button>
                    <button onClick={() => setEditing(null)} className="flex-1 min-h-[44px] rounded-xl bg-gray-200 text-gray-700 font-bold text-sm">Close</button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog open={!!dupWarn} title="Possible duplicate"
        body={dupWarn ? `"${dupWarn.name}" already exists (DUPR ${dupWarn.dupr}). Add anyway?` : ''}
        confirmLabel="Add anyway"
        onCancel={() => setDupWarn(null)}
        onConfirm={() => { setDupWarn(null); submit(true); }} />
    </div>
  );
}
