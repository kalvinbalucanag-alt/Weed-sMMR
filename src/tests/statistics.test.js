import { describe, it, expect } from 'vitest';
import { deriveStats, rankStandings, completedMatches } from '../logic/statistics.js';

const players = [
  { id: 'a', name: 'A', dupr: 3.5 }, { id: 'b', name: 'B', dupr: 3.5 },
  { id: 'c', name: 'C', dupr: 3.5 }, { id: 'd', name: 'D', dupr: 3.5 },
];
const match = (id, t1, t2, s1, s2, extra = {}) => ({
  id, round: 1, court: 1, team1: t1, team2: t2,
  team1Names: t1, team2Names: t2,
  result: s1 === null ? null : { t1Score: s1, t2Score: s2, enteredAt: Date.now() },
  status: s1 === null ? 'scheduled' : 'completed', ...extra,
});

describe('statistics derived from completed matches', () => {
  it('derives wins, losses, points from match records only', () => {
    const matches = [
      match('1', ['a', 'b'], ['c', 'd'], 11, 7),
      match('2', ['a', 'c'], ['b', 'd'], 5, 11),
      match('3', ['a', 'd'], ['b', 'c'], null, null), // unfinished — ignored
    ];
    const s = deriveStats(matches, players);
    expect(s.a.wins).toBe(1); expect(s.a.losses).toBe(1); expect(s.a.games).toBe(2);
    expect(s.a.pf).toBe(16); expect(s.a.pa).toBe(18); expect(s.a.diff).toBe(-2);
    expect(s.d.wins).toBe(1); expect(s.d.winPct).toBe(0.5);
  });
  it('editing a result changes stats correctly (full recalculation)', () => {
    const m = match('1', ['a', 'b'], ['c', 'd'], 11, 7);
    let s = deriveStats([m], players);
    expect(s.a.wins).toBe(1);
    m.result = { t1Score: 4, t2Score: 11, enteredAt: Date.now() }; // edit flips the winner
    s = deriveStats([m], players);
    expect(s.a.wins).toBe(0); expect(s.a.losses).toBe(1);
    expect(s.c.wins).toBe(1);
  });
  it('deleting a result fully reverses all statistics', () => {
    const m1 = match('1', ['a', 'b'], ['c', 'd'], 11, 7);
    const m2 = match('2', ['a', 'c'], ['b', 'd'], 11, 9);
    let s = deriveStats([m1, m2], players);
    expect(s.a.games).toBe(2);
    m2.result = null; m2.status = 'scheduled'; // delete
    s = deriveStats([m1, m2], players);
    expect(s.a.games).toBe(1); expect(s.a.pf).toBe(11); expect(s.a.pa).toBe(7);
  });
  it('abandoned matches are excluded', () => {
    const m = match('1', ['a', 'b'], ['c', 'd'], 11, 7, { status: 'abandoned' });
    expect(completedMatches([m])).toHaveLength(0);
    const s = deriveStats([m], players);
    expect(s.a.games).toBe(0);
  });
  it('tracks partner and opponent records and streaks', () => {
    const matches = [
      match('1', ['a', 'b'], ['c', 'd'], 11, 7),
      match('2', ['a', 'b'], ['c', 'd'], 11, 3),
    ];
    const s = deriveStats(matches, players);
    expect(s.a.partners.b.wins).toBe(2);
    expect(s.c.opponents.a.losses).toBe(2);
    expect(s.a.streak).toBe(2);
    expect(s.c.streak).toBe(-2);
  });
});

describe('standings ranking', () => {
  it('ranks by wins then point diff by default and never mutates input', () => {
    const matches = [
      match('1', ['a', 'b'], ['c', 'd'], 11, 2),
      match('2', ['c', 'a'], ['b', 'd'], 11, 9),
    ];
    const statsMap = deriveStats(matches, players);
    const before = JSON.stringify(statsMap);
    const rows = rankStandings(statsMap, 'wins');
    expect(rows[0].id).toBe('a'); // 2 wins
    expect(JSON.stringify(statsMap)).toBe(before);
  });
});
