export const SCHEMA_VERSION = 1;
export const APP_VERSION = '2.0.0';

// idb upgrade callback. Add new versions here; NEVER delete existing stores/data.
export function runMigrations(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore('players', { keyPath: 'id' });
    db.createObjectStore('sessions', { keyPath: 'id' });
    db.createObjectStore('settings', { keyPath: 'key' });
    db.createObjectStore('snapshots', { keyPath: 'id' });
    db.createObjectStore('meta', { keyPath: 'key' });
  }
}
