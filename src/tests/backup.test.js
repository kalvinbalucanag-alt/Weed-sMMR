import { describe, it, expect } from 'vitest';
import { validateBackup } from '../services/backup.js';
import { SCHEMA_VERSION } from '../services/migrations.js';

const good = () => ({
  app: "Weed's MMR", appVersion: '2.0.0', schemaVersion: SCHEMA_VERSION,
  exportedAt: new Date().toISOString(),
  counts: { players: 1, sessions: 0, matches: 0 },
  players: [{ id: 'x', name: 'Test', dupr: 3.5 }],
  sessions: [], settings: [],
});

describe('backup validation', () => {
  it('accepts a well-formed backup', () => {
    expect(validateBackup(good()).ok).toBe(true);
  });
  it('rejects non-objects and foreign files', () => {
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup('hello').ok).toBe(false);
    expect(validateBackup({ app: 'SomethingElse', schemaVersion: 1, players: [], sessions: [] }).ok).toBe(false);
  });
  it('rejects a newer schema than this app understands', () => {
    const b = good(); b.schemaVersion = SCHEMA_VERSION + 5;
    expect(validateBackup(b).ok).toBe(false);
  });
  it('rejects missing arrays and malformed players', () => {
    const b1 = good(); delete b1.players;
    expect(validateBackup(b1).ok).toBe(false);
    const b2 = good(); b2.players = [{ name: 42 }];
    expect(validateBackup(b2).ok).toBe(false);
  });
});
