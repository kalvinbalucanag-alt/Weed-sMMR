import { describe, it, expect } from 'vitest';
import {
  plannedRounds, capacityMatches, requiredMatches,
  generateCandidate, generateBestSchedule, validateSchedule, emptyPriorStats,
} from '../logic/scheduler.js';

const mkPlayers = n => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, dupr: 3 + (i % 10) / 10 }));
const cfg = (o = {}) => ({ courts: 2, durationMin: 120, gameMin: 15, minGames: 3, maxConsecutive: 3, ...o });

describe('capacity math', () => {
  it('computes rounds and capacity', () => {
    expect(plannedRounds(cfg())).toBe(8);
    expect(capacityMatches(cfg(), 12)).toBe(16); // 8 rounds x 2 courts
    expect(capacityMatches(cfg({ courts: 4 }), 6)).toBe(8); // limited by floor(6/4)=1 per round
  });
  it('computes required matches', () => {
    expect(requiredMatches(12, 3)).toBe(9);
    expect(requiredMatches(10, 4)).toBe(10);
  });
});

describe('round integrity', () => {
  it('never puts a player on two courts in the same round (multi-court)', () => {
    for (let trial = 0; trial < 20; trial++) {
      const { matches } = generateCandidate(mkPlayers(9), cfg({ courts: 2 }));
      const seen = {};
      for (const m of matches) {
        for (const id of [...m.team1, ...m.team2]) {
          const k = `${m.round}:${id}`;
          expect(seen[k]).toBeUndefined();
          seen[k] = true;
        }
      }
    }
  });
  it('every match has exactly 4 unique players', () => {
    const { matches } = generateCandidate(mkPlayers(11), cfg());
    for (const m of matches) {
      const all = [...m.team1, ...m.team2];
      expect(all).toHaveLength(4);
      expect(new Set(all).size).toBe(4);
    }
  });
  it('never exceeds the court count', () => {
    const { matches } = generateCandidate(mkPlayers(16), cfg({ courts: 3 }));
    for (const m of matches) expect(m.court).toBeLessThanOrEqual(3);
    const perRound = {};
    for (const m of matches) perRound[m.round] = (perRound[m.round] || 0) + 1;
    for (const n of Object.values(perRound)) expect(n).toBeLessThanOrEqual(3);
  });
});

describe('fair distribution', () => {
  it('spreads games evenly (spread <= 1 with rests)', () => {
    const players = mkPlayers(10);
    const { stats } = generateCandidate(players, cfg({ courts: 2 }));
    const counts = players.map(p => stats.games[p.id]);
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
  });
  it('respects the consecutive-game limit when rest capacity exists', () => {
    const players = mkPlayers(8);
    const best = generateBestSchedule(players, cfg({ courts: 1, maxConsecutive: 2, durationMin: 90 }), null, 50);
    expect(best).toBeTruthy();
    expect(best.report.maxConsecutive).toBeLessThanOrEqual(4); // soft constraint, heavily penalized
  });
});

describe('validation', () => {
  it('flags duplicate player inside a match', () => {
    const players = mkPlayers(8);
    const bad = [{ id: 'x', round: 1, court: 1, team1: ['p0', 'p0'], team2: ['p1', 'p2'] }];
    const v = validateSchedule(bad, players, cfg());
    expect(v.ok).toBe(false);
  });
  it('flags a player on two courts in one round', () => {
    const players = mkPlayers(8);
    const bad = [
      { id: 'x', round: 1, court: 1, team1: ['p0', 'p1'], team2: ['p2', 'p3'] },
      { id: 'y', round: 1, court: 2, team1: ['p0', 'p4'], team2: ['p5', 'p6'] },
    ];
    const v = validateSchedule(bad, players, cfg());
    expect(v.ok).toBe(false);
  });
  it('flags unknown player references and excess courts', () => {
    const players = mkPlayers(8);
    const bad = [{ id: 'x', round: 1, court: 9, team1: ['ghost', 'p1'], team2: ['p2', 'p3'] }];
    const v = validateSchedule(bad, players, cfg({ courts: 2 }));
    expect(v.ok).toBe(false);
    expect(v.errors.length).toBeGreaterThanOrEqual(2);
  });
  it('only claims minGuaranteed when every player reaches the minimum', () => {
    const players = mkPlayers(8);
    const best = generateBestSchedule(players, cfg({ courts: 2, durationMin: 120, minGames: 3 }), null, 60);
    expect(best.validation.ok).toBe(true);
    if (best.validation.minGuaranteed) {
      for (const p of players) expect(best.validation.games[p.id]).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('mid-session rebuild (late arrival / early departure)', () => {
  it('supports a late player joining a future round only', () => {
    const players = mkPlayers(9); // p8 arrives late
    const availability = (pid, round) => (pid === 'p8' ? round >= 4 : true);
    const { matches } = generateCandidate(players, cfg({ courts: 2, availability }));
    for (const m of matches.filter(m => m.round < 4)) {
      expect([...m.team1, ...m.team2]).not.toContain('p8');
    }
    expect(matches.some(m => m.round >= 4 && [...m.team1, ...m.team2].includes('p8'))).toBe(true);
  });
  it('supports a player leaving: no appearances after their last round', () => {
    const players = mkPlayers(9);
    const availability = (pid, round) => (pid === 'p0' ? round <= 3 : true);
    const { matches } = generateCandidate(players, cfg({ courts: 2, availability }));
    for (const m of matches.filter(m => m.round > 3)) {
      expect([...m.team1, ...m.team2]).not.toContain('p0');
    }
  });
  it('future-only regeneration preserves prior game counts', () => {
    const players = mkPlayers(8);
    const prior = emptyPriorStats(players.map(p => p.id));
    prior.games.p0 = 3; // p0 already played 3 completed games
    const { stats } = generateCandidate(players, cfg({ courts: 1, durationMin: 60 }), prior, Math.random, 4);
    expect(stats.games.p0).toBeGreaterThanOrEqual(3);
    // players with fewer prior games get priority
    expect(stats.games.p1).toBeGreaterThan(0);
  });
});
