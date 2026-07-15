import { SCHEMA_VERSION, APP_VERSION } from './migrations.js';

// database.js (idb) is imported lazily so validateBackup stays a pure,
// node-testable function with no browser dependencies.
const loadDb = () => import('./database.js');

export async function exportBackup() {
  const { db } = await loadDb();
  const players = await db.all('players');
  const sessions = await db.all('sessions');
  const settings = await db.all('settings');
  const matchCount = sessions.reduce((n, s) => n + (s.matches?.length || 0), 0);
  return {
    app: "Weed's MMR", appVersion: APP_VERSION, schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(), exportedAtLocal: new Date().toLocaleString(),
    counts: { players: players.length, sessions: sessions.length, matches: matchCount },
    players, sessions, settings,
  };
}

export function validateBackup(obj) {
  const errors = [];
  if (!obj || typeof obj !== 'object') errors.push('Not a JSON object');
  else {
    if (obj.app !== "Weed's MMR") errors.push('Not a Weed\u2019s MMR backup');
    if (!Number.isInteger(obj.schemaVersion)) errors.push('Missing schema version');
    if (obj.schemaVersion > SCHEMA_VERSION) errors.push(`Backup schema v${obj.schemaVersion} is newer than this app (v${SCHEMA_VERSION})`);
    if (!Array.isArray(obj.players)) errors.push('Missing players array');
    if (!Array.isArray(obj.sessions)) errors.push('Missing sessions array');
    for (const p of obj.players || []) if (!p.id || typeof p.name !== 'string') { errors.push('Invalid player record'); break; }
  }
  return { ok: errors.length === 0, errors };
}

// mode: 'replace' | 'merge' (merge keeps existing records, adds/overwrites by id)
export async function importBackup(obj, mode = 'merge') {
  const v = validateBackup(obj);
  if (!v.ok) throw new Error(v.errors.join('; '));
  const { db, takeSnapshot } = await loadDb();
  await takeSnapshot('pre-import');
  if (mode === 'replace') {
    await db.clear('players'); await db.clear('sessions'); await db.clear('settings');
  }
  for (const p of obj.players) await db.put('players', p);
  for (const s of obj.sessions) await db.put('sessions', s);
  for (const s of obj.settings || []) await db.put('settings', s);
  return obj.counts || {};
}
