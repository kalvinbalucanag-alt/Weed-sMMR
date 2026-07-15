import { openDB } from 'idb';
import { runMigrations, SCHEMA_VERSION } from './migrations.js';
import { uuid } from '../utils/ids.js';

let dbPromise = null;

export function getDB() {
  if (!dbPromise) {
    dbPromise = openDB('weeds-mmr', SCHEMA_VERSION, {
      upgrade(db, oldVersion) { runMigrations(db, oldVersion); },
    }).catch(err => {
      dbPromise = null;
      throw new Error('Storage unavailable: ' + (err?.message || err));
    });
  }
  return dbPromise;
}

export async function storageAvailable() {
  try { await getDB(); return true; } catch { return false; }
}

export const db = {
  async all(store) { return (await getDB()).getAll(store); },
  async get(store, key) { return (await getDB()).get(store, key); },
  async put(store, value) { return (await getDB()).put(store, value); },
  async del(store, key) { return (await getDB()).delete(store, key); },
  async clear(store) { return (await getDB()).clear(store); },
  async setMeta(key, value) { return (await getDB()).put('meta', { key, value }); },
  async getMeta(key) { return (await (await getDB()).get('meta', key))?.value; },
};

// Internal snapshot before risky operations (import, reset, big edits). Keeps last 5.
export async function takeSnapshot(label) {
  const d = await getDB();
  const snapshot = {
    id: uuid(), label, at: Date.now(),
    players: await d.getAll('players'),
    sessions: await d.getAll('sessions'),
    settings: await d.getAll('settings'),
  };
  await d.put('snapshots', snapshot);
  const snaps = (await d.getAll('snapshots')).sort((a, b) => b.at - a.at);
  for (const old of snaps.slice(5)) await d.delete('snapshots', old.id);
  return snapshot.id;
}

export async function restoreLatestSnapshot() {
  const d = await getDB();
  const snaps = (await d.getAll('snapshots')).sort((a, b) => b.at - a.at);
  if (!snaps.length) return false;
  const s = snaps[0];
  await d.clear('players'); await d.clear('sessions'); await d.clear('settings');
  for (const p of s.players) await d.put('players', p);
  for (const x of s.sessions) await d.put('sessions', x);
  for (const x of s.settings) await d.put('settings', x);
  return true;
}
