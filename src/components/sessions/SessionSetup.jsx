import React, { useMemo, useState } from 'react';
import { Trophy, RefreshCw } from 'lucide-react';
import { useApp } from '../../state/AppState.jsx';
import { useToast } from '../common/Toast.jsx';
import { plannedRounds, capacityMatches, requiredMatches } from '../../logic/scheduler.js';
import EmptyState from '../common/EmptyState.jsx';

const GAME_TIMES = [12, 15, 18];

export default function SessionSetup({ goLive }) {
  const { players, activeSession, previewSchedule, startSession } = useApp();
  const notify = useToast();
  const active = players.filter(p => !p.archived);
  const [selected, setSelected] = useState(() => new Set(active.map(p => p.id)));
  const [name, setName] = useState('');
  const [courts, setCourts] = useState(1);
  const [durationMin, setDurationMin] = useState(120);
  const [gameMin, setGameMin] = useState(15);
  const [customGame, setCustomGame] = useState('');
  const [minGames, setMinGames] = useState(3);
  const [maxConsecutive, setMaxConsecutive] = useState(3);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const roster = useMemo(() => active.filter(p => selected.has(p.id)), [active, selected]);
  const config = {
    name, courts, durationMin, gameMin: customGame ? (parseInt(customGame) || 15) : gameMin,
    minGames, maxConsecutive,
  };
  const rounds = plannedRounds(config);
  const capacity = capacityMatches(config, roster.length);
  const required = requiredMatches(roster.length, minGames);
  const restPerRound = roster.length - Math.min(courts * 4, Math.floor(roster.length / 4) * 4);
  const endTime = new Date(Date.now() + rounds * config.gameMin * 60000);

  const runPreview = () => {
    setBusy(true);
    setTimeout(() => { // keep UI responsive
      setPreview(roster.length >= 4 ? previewSchedule(config, roster) : null);
      setBusy(false);
    }, 30);
  };

  const start = async () => {
    setBusy(true);
    const r = await startSession(config, roster);
    setBusy(false);
    if (!r.ok) { notify(r.reason, 'error'); return; }
    notify(`Session started — ${r.session.matches.length} matches, fairness ${r.session.fairness.score}/100`, 'success');
    goLive();
  };

  if (activeSession) {
    return (
      <div className="p-4">
        <EmptyState icon="🎮" title="A session is already running" hint="Open the Live tab to organize it, or end it first to plan a new one." />
      </div>
    );
  }

  const verified = preview && preview.validation.ok && preview.validation.minGuaranteed;

  return (
    <div className="p-4 space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-sm">
        <h2 className="font-bold text-lg text-gray-900 mb-3">📋 Plan a Session</h2>
        <input value={name} onChange={e => setName(e.target.value)} placeholder="Session name (optional)"
          className="w-full px-3 py-3 border-2 border-gray-200 rounded-xl mb-3" style={{ fontSize: 16 }} />

        <p className="text-sm font-semibold text-gray-700 mb-1">Who's playing? ({roster.length} selected)</p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {active.map(p => (
            <button key={p.id} onClick={() => setSelected(s => { const n = new Set(s); n.has(p.id) ? n.delete(p.id) : n.add(p.id); setPreview(null); return n; })}
              className={`px-3 min-h-[40px] rounded-xl text-sm font-bold transition ${selected.has(p.id) ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {p.name} <span className="opacity-70 font-semibold">{p.dupr.toFixed(1)}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Courts">
            <Stepper value={courts} min={1} max={8} onChange={v => { setCourts(v); setPreview(null); }} />
          </Field>
          <Field label="Hours of court time">
            <Stepper value={durationMin / 60} min={0.5} max={8} step={0.5} onChange={v => { setDurationMin(v * 60); setPreview(null); }} suffix="h" />
          </Field>
          <Field label="Min games / player">
            <Stepper value={minGames} min={1} max={12} onChange={v => { setMinGames(v); setPreview(null); }} />
          </Field>
          <Field label="Max consecutive games">
            <Stepper value={maxConsecutive} min={1} max={8} onChange={v => { setMaxConsecutive(v); setPreview(null); }} />
          </Field>
        </div>

        <p className="text-sm font-semibold text-gray-700 mt-3 mb-1">Average game time</p>
        <div className="flex gap-2">
          {GAME_TIMES.map(t => (
            <button key={t} onClick={() => { setGameMin(t); setCustomGame(''); setPreview(null); }}
              className={`flex-1 min-h-[44px] rounded-xl font-bold ${!customGame && gameMin === t ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
              {t} min
            </button>
          ))}
          <input value={customGame} onChange={e => { setCustomGame(e.target.value.replace(/\D/g, '')); setPreview(null); }}
            placeholder="Custom" inputMode="numeric"
            className={`w-20 rounded-xl border-2 text-center font-bold ${customGame ? 'border-emerald-500' : 'border-gray-200'}`} style={{ fontSize: 16 }} />
        </div>

        {/* Live feasibility preview (math) */}
        <div className="mt-4 rounded-xl p-3 text-sm bg-gray-50 border border-gray-200 text-gray-700 space-y-0.5">
          <p><b>{rounds}</b> rounds → up to <b>{capacity}</b> matches ({capacity * 4} player-slots)</p>
          <p>Need <b>{required}</b> matches ({roster.length} players × {minGames} games)</p>
          <p>~<b>{roster.length ? Math.floor((capacity * 4) / roster.length) : 0}</b> games each • <b>{Math.max(0, restPerRound)}</b> resting per round</p>
          <p>Estimated finish: <b>{endTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b></p>
          {roster.length < 4 && <p className="text-red-600 font-bold">Need at least 4 players.</p>}
          {roster.length >= 4 && required > capacity && (
            <p className="text-red-600 font-bold">Doesn't fit — max {Math.floor((capacity * 4) / roster.length)} games each. Add time/courts or lower the minimum.</p>
          )}
        </div>

        {/* Verified schedule preview */}
        <button onClick={runPreview} disabled={roster.length < 4 || busy}
          className="w-full min-h-[48px] mt-3 rounded-xl font-bold bg-teal-600 text-white disabled:bg-gray-200 disabled:text-gray-400 flex items-center justify-center gap-2">
          <RefreshCw size={16} className={busy ? 'animate-spin' : ''} /> {preview ? 'Regenerate preview' : 'Verify with a real schedule'}
        </button>

        {preview && (
          <div className={`mt-3 rounded-xl p-3 text-sm border ${verified ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-amber-50 border-amber-300 text-amber-900'}`}>
            <p className="font-bold">{verified ? `✅ Verified — every player gets ≥ ${minGames} games` : '⚠️ Generated, but the minimum is NOT guaranteed for everyone'}</p>
            <p className="mt-1">Fairness <b>{preview.report.score}/100</b> • game spread {preview.report.spread} • max consecutive {preview.report.maxConsecutive}</p>
            <p>Repeat partners {preview.report.repeatedPartners} • repeat opponents {preview.report.repeatedOpponents} • avg DUPR Δ {preview.report.avgDuprDiff}</p>
            {preview.validation.warnings.map((w, i) => <p key={i} className="text-xs mt-1">• {w}</p>)}
          </div>
        )}

        <button onClick={start} disabled={roster.length < 4 || busy}
          className="w-full min-h-[56px] mt-3 rounded-xl font-bold text-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg disabled:from-gray-300 disabled:to-gray-300 flex items-center justify-center gap-2">
          <Trophy size={22} /> Start Session
        </button>
        <p className="text-[11px] text-gray-400 text-center mt-2">Generates 120 candidate schedules and keeps the fairest valid one.</p>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return <div><p className="text-sm font-semibold text-gray-700 mb-1">{label}</p>{children}</div>;
}
function Stepper({ value, onChange, min, max, step = 1, suffix = '' }) {
  return (
    <div className="flex items-center gap-1">
      <button onClick={() => onChange(Math.max(min, +(value - step).toFixed(1)))} className="min-w-[44px] min-h-[44px] rounded-xl bg-gray-100 font-bold text-lg text-gray-700">−</button>
      <div className="flex-1 min-h-[44px] rounded-xl bg-white border-2 border-gray-200 flex items-center justify-center font-bold text-gray-900">{value}{suffix}</div>
      <button onClick={() => onChange(Math.min(max, +(value + step).toFixed(1)))} className="min-w-[44px] min-h-[44px] rounded-xl bg-gray-100 font-bold text-lg text-gray-700">+</button>
    </div>
  );
}
