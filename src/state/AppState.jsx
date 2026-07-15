import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { db, storageAvailable, takeSnapshot } from '../services/database.js';
import { uuid } from '../utils/ids.js';
import { generateBestSchedule, validateSchedule, plannedRounds, emptyPriorStats } from '../logic/scheduler.js';
import { recordMatchHistory } from '../logic/teamBalancer.js';
import { isValidResult } from '../logic/scoreValidation.js';
import { deriveStats, completedMatches } from '../logic/statistics.js';
import { fairnessReport } from '../logic/fairness.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const UNDO_LIMIT = 10;

export function AppProvider({ children, notify }) {
  const [ready, setReady] = useState(false);
  const [storageOk, setStorageOk] = useState(true);
  const [players, setPlayers] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [settings, setSettings] = useState({ ranking: 'wins', wakeLock: false, dimMode: false });

  // ---- boot: hydrate everything from IndexedDB (session recovery) ----
  useEffect(() => {
    (async () => {
      const ok = await storageAvailable();
      setStorageOk(ok);
      if (ok) {
        try {
          setPlayers(await db.all('players'));
          setSessions(await db.all('sessions'));
          setActiveSessionId(await db.getMeta('activeSessionId') || null);
          const savedSettings = await db.get('settings', 'ui');
          if (savedSettings) setSettings(s => ({ ...s, ...savedSettings.value }));
        } catch (e) {
          notify?.('Could not read saved data: ' + e.message, 'error');
        }
      }
      setReady(true);
    })();
  }, []);

  const activeSession = useMemo(
    () => sessions.find(s => s.id === activeSessionId && s.status !== 'completed') || null,
    [sessions, activeSessionId]
  );

  const persistSession = useCallback(async (session) => {
    setSessions(prev => {
      const i = prev.findIndex(s => s.id === session.id);
      const next = i >= 0 ? [...prev.slice(0, i), session, ...prev.slice(i + 1)] : [...prev, session];
      return next;
    });
    try { await db.put('sessions', session); } catch (e) { notify?.('Save failed: ' + e.message, 'error'); }
  }, [notify]);

  const saveSettings = useCallback(async (patch) => {
    setSettings(prev => {
      const next = { ...prev, ...patch };
      db.put('settings', { key: 'ui', value: next }).catch(() => {});
      return next;
    });
  }, []);

  // ---------- players ----------
  const addPlayer = useCallback(async ({ name, dupr, guest = false, notes = '' }, allowDuplicate = false) => {
    const trimmed = name.trim();
    if (!trimmed) return { ok: false, reason: 'empty' };
    const dup = players.find(p => !p.archived && p.name.toLowerCase() === trimmed.toLowerCase());
    if (dup && !allowDuplicate) return { ok: false, reason: 'duplicate', existing: dup };
    const player = {
      id: uuid(), name: trimmed, dupr: parseFloat(dupr), guest, notes,
      archived: false, createdAt: Date.now(),
      ratingHistory: [{ at: Date.now(), dupr: parseFloat(dupr) }],
    };
    setPlayers(p => [...p, player]);
    await db.put('players', player).catch(e => notify?.('Save failed: ' + e.message, 'error'));
    return { ok: true, player };
  }, [players, notify]);

  const updatePlayer = useCallback(async (id, patch) => {
    setPlayers(prev => prev.map(p => {
      if (p.id !== id) return p;
      const next = { ...p, ...patch };
      if (patch.dupr !== undefined && patch.dupr !== p.dupr) {
        next.ratingHistory = [...(p.ratingHistory || []), { at: Date.now(), dupr: patch.dupr, change: +(patch.dupr - p.dupr).toFixed(2) }];
      }
      db.put('players', next).catch(() => {});
      return next;
    }));
  }, []);

  const importPlayers = useCallback(async (list) => {
    let added = 0;
    for (const item of list) {
      const r = await addPlayer(item, true);
      if (r.ok) added++;
    }
    return added;
  }, [addPlayer]);

  // ---------- session helpers ----------
  const buildAvailability = (session) => (pid, round) => {
    const a = session.attendance?.[pid];
    if (!a) return false;
    if (a.status === 'absent') return false;
    if (a.fromRound && round < a.fromRound) return false;      // late arrival
    if (a.toRound && round > a.toRound) return false;          // left early
    if (a.restRounds?.includes(round)) return false;           // requested rest
    return true;
  };

  const priorFromCompleted = (session, playerList) => {
    const prior = emptyPriorStats(playerList.map(p => p.id));
    for (const m of completedMatches(session.matches)) {
      for (const id of [...m.team1, ...m.team2]) {
        if (prior.games[id] === undefined) { prior.games[id] = 0; prior.consecutive[id] = 0; prior.lastRound[id] = 0; prior.courtCounts[id] = {}; }
        prior.games[id] += 1;
        prior.lastRound[id] = Math.max(prior.lastRound[id], m.round);
      }
      recordMatchHistory(prior.history, m.team1, m.team2);
    }
    return prior;
  };

  // ---------- start / preview session ----------
  const previewSchedule = useCallback((config, roster) => {
    return generateBestSchedule(roster, config, null, 25);
  }, []);

  const startSession = useCallback(async (config, roster) => {
    const best = generateBestSchedule(roster, config, null, 120);
    if (!best) return { ok: false, reason: 'No valid schedule possible (need at least 4 available players and 1 round)' };
    const attendance = {};
    for (const p of roster) attendance[p.id] = { status: 'present' };
    const session = {
      id: uuid(), name: config.name || `Session ${new Date().toLocaleDateString()}`,
      status: 'active', startedAt: Date.now(), endedAt: null,
      config: { ...config }, roster: roster.map(p => ({ id: p.id, name: p.name, dupr: p.dupr })), // snapshot
      attendance, matches: best.matches, originalSchedule: best.matches.map(m => ({ ...m })),
      fairness: best.report, validation: best.validation,
      undoStack: [], audit: [{ at: Date.now(), what: 'Session started' }], notes: '',
    };
    await takeSnapshot('pre-session-start').catch(() => {});
    await persistSession(session);
    setActiveSessionId(session.id);
    await db.setMeta('activeSessionId', session.id).catch(() => {});
    return { ok: true, session };
  }, [persistSession]);

  // ---------- mutate session with undo ----------
  const mutateSession = useCallback((fn, auditMsg) => {
    if (!activeSession) return;
    const snapshot = JSON.stringify({ matches: activeSession.matches, attendance: activeSession.attendance });
    const next = fn(structuredClone(activeSession));
    if (!next) return;
    next.undoStack = [snapshot, ...(activeSession.undoStack || [])].slice(0, UNDO_LIMIT);
    if (auditMsg) next.audit = [...(next.audit || []), { at: Date.now(), what: auditMsg }];
    persistSession(next);
  }, [activeSession, persistSession]);

  const undo = useCallback(() => {
    if (!activeSession?.undoStack?.length) return;
    const [top, ...rest] = activeSession.undoStack;
    const prev = JSON.parse(top);
    persistSession({ ...activeSession, matches: prev.matches, attendance: prev.attendance, undoStack: rest,
      audit: [...(activeSession.audit || []), { at: Date.now(), what: 'Undo' }] });
  }, [activeSession, persistSession]);

  // ---------- scores ----------
  const enterResult = useCallback((matchId, winnerTeam, losingScore) => {
    const t1 = winnerTeam === 'team1' ? 11 : losingScore;
    const t2 = winnerTeam === 'team2' ? 11 : losingScore;
    if (!isValidResult(t1, t2)) { notify?.('Invalid score — winner must have exactly 11', 'error'); return; }
    mutateSession(s => {
      const m = s.matches.find(x => x.id === matchId);
      if (!m) return null;
      m.audit = [...(m.audit || []), { at: Date.now(), what: m.result ? `Score changed from ${m.result.t1Score}-${m.result.t2Score} to ${t1}-${t2}` : `Score entered ${t1}-${t2}` }];
      m.result = { t1Score: t1, t2Score: t2, enteredAt: Date.now() };
      m.status = 'completed';
      return s;
    }, `Result recorded ${t1}-${t2}`);
  }, [mutateSession, notify]);

  const clearResult = useCallback((matchId) => {
    mutateSession(s => {
      const m = s.matches.find(x => x.id === matchId);
      if (!m?.result) return null;
      m.audit = [...(m.audit || []), { at: Date.now(), what: `Result ${m.result.t1Score}-${m.result.t2Score} deleted` }];
      m.result = null; m.status = 'scheduled';
      return s;
    }, 'Result deleted');
  }, [mutateSession]);

  const setMatchStatus = useCallback((matchId, status) => {
    mutateSession(s => {
      const m = s.matches.find(x => x.id === matchId);
      if (!m) return null;
      m.status = status;
      return s;
    }, `Match marked ${status}`);
  }, [mutateSession]);

  const moveMatchCourt = useCallback((matchId, court) => {
    mutateSession(s => {
      const m = s.matches.find(x => x.id === matchId);
      if (!m || m.result) return null;
      m.court = court;
      return s;
    }, 'Match moved to another court');
  }, [mutateSession]);

  // ---------- attendance + future-only rebuild ----------
  const rebuildFuture = (s, playerLookup) => {
    // Completed matches are LOCKED. Everything without a result is regenerated.
    const done = s.matches.filter(m => m.result);
    const lastDoneRound = Math.max(0, ...done.map(m => m.round));
    const startRound = lastDoneRound + 1;
    const totalRounds = plannedRounds(s.config);
    const remainingRounds = Math.max(0, totalRounds - lastDoneRound);
    const roster = s.roster.map(r => playerLookup[r.id] ? { ...r, dupr: playerLookup[r.id].dupr } : r);
    const prior = priorFromCompleted(s, roster);
    const cfg = { ...s.config, durationMin: remainingRounds * s.config.gameMin, availability: buildAvailability(s) };
    const best = generateBestSchedule(roster, cfg, prior, 80, startRound);
    s.matches = [...done, ...(best?.matches || [])];
    if (best) { s.fairness = best.report; s.validation = best.validation; }
    const val = validateSchedule(s.matches.filter(m => !m.result), roster, s.config, prior.games);
    if (!val.minGuaranteed) s.guaranteeWarning = 'Minimum-game guarantee may no longer hold after this change.';
    else s.guaranteeWarning = null;
    return s;
  };

  const setAttendance = useCallback((playerId, patch, msg) => {
    const lookup = Object.fromEntries(players.map(p => [p.id, p]));
    mutateSession(s => {
      s.attendance[playerId] = { ...(s.attendance[playerId] || { status: 'present' }), ...patch };
      return rebuildFuture(s, lookup);
    }, msg || 'Attendance changed');
  }, [mutateSession, players]);

  const addLatePlayer = useCallback((player, joinRound) => {
    const lookup = Object.fromEntries(players.map(p => [p.id, p]));
    mutateSession(s => {
      if (!s.roster.find(r => r.id === player.id)) s.roster.push({ id: player.id, name: player.name, dupr: player.dupr });
      s.attendance[player.id] = { status: 'late', fromRound: joinRound };
      return rebuildFuture(s, lookup);
    }, `${player.name} joined from round ${joinRound}`);
  }, [mutateSession, players]);

  const regenerateFuture = useCallback(() => {
    const lookup = Object.fromEntries(players.map(p => [p.id, p]));
    mutateSession(s => rebuildFuture(s, lookup), 'Future rounds regenerated');
  }, [mutateSession, players]);

  // ---------- end / resume ----------
  const endSession = useCallback(async () => {
    if (!activeSession) return null;
    const stats = deriveStats(activeSession.matches, activeSession.roster);
    const report = {
      totalMatches: activeSession.matches.length,
      completed: completedMatches(activeSession.matches).length,
      skipped: activeSession.matches.filter(m => m.status === 'skipped').length,
      fairness: fairnessReport(completedMatches(activeSession.matches), activeSession.roster, activeSession.config),
      stats,
    };
    const finished = { ...activeSession, status: 'completed', endedAt: Date.now(), report };
    await persistSession(finished);
    setActiveSessionId(null);
    await db.setMeta('activeSessionId', null).catch(() => {});
    return finished;
  }, [activeSession, persistSession]);

  const resumeSession = useCallback(async (id) => {
    setActiveSessionId(id);
    await db.setMeta('activeSessionId', id).catch(() => {});
  }, []);

  const deleteSession = useCallback(async (id) => {
    setSessions(prev => prev.filter(s => s.id !== id));
    if (id === activeSessionId) { setActiveSessionId(null); await db.setMeta('activeSessionId', null).catch(() => {}); }
    await db.del('sessions', id).catch(() => {});
  }, [activeSessionId]);

  const renameSession = useCallback(async (id, name) => {
    const s = sessions.find(x => x.id === id);
    if (s) await persistSession({ ...s, name });
  }, [sessions, persistSession]);

  const reloadAll = useCallback(async () => {
    setPlayers(await db.all('players'));
    setSessions(await db.all('sessions'));
    setActiveSessionId(await db.getMeta('activeSessionId') || null);
  }, []);

  const value = {
    ready, storageOk, players, sessions, settings, saveSettings,
    activeSession, addPlayer, updatePlayer, importPlayers,
    previewSchedule, startSession, enterResult, clearResult, setMatchStatus, moveMatchCourt,
    setAttendance, addLatePlayer, regenerateFuture, undo,
    endSession, resumeSession, deleteSession, renameSession, reloadAll,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
