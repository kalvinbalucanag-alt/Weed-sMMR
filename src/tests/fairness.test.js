import { describe, it, expect } from 'vitest';
import { fairnessReport } from '../logic/fairness.js';
import { generateBestSchedule } from '../logic/scheduler.js';

const mkPlayers = n => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, dupr: 3 + (i % 8) / 10 }));

describe('fairness scoring', () => {
  it('returns a 0-100 score with breakdown fields', () => {
    const players = mkPlayers(8);
    const best = generateBestSchedule(players, { courts: 2, durationMin: 90, gameMin: 15, minGames: 2, maxConsecutive: 3 }, null, 40);
    const r = best.report;
    expect(r.score).toBeGreaterThanOrEqual(0);
    expect(r.score).toBeLessThanOrEqual(100);
    expect(r).toHaveProperty('spread');
    expect(r).toHaveProperty('repeatedPartners');
    expect(r).toHaveProperty('repeatedOpponents');
    expect(r).toHaveProperty('repeatedGroups');
    expect(r).toHaveProperty('avgDuprDiff');
  });
  it('penalizes an obviously unfair schedule below a balanced one', () => {
    const players = mkPlayers(8);
    const fair = [
      { round: 1, court: 1, team1: ['p0', 'p1'], team2: ['p2', 'p3'], avg1: '3.0', avg2: '3.0' },
      { round: 2, court: 1, team1: ['p4', 'p5'], team2: ['p6', 'p7'], avg1: '3.0', avg2: '3.0' },
    ];
    const unfair = [
      { round: 1, court: 1, team1: ['p0', 'p1'], team2: ['p2', 'p3'], avg1: '3.0', avg2: '3.0' },
      { round: 2, court: 1, team1: ['p0', 'p1'], team2: ['p2', 'p3'], avg1: '3.0', avg2: '3.0' },
      { round: 3, court: 1, team1: ['p0', 'p1'], team2: ['p2', 'p3'], avg1: '3.0', avg2: '3.0' },
    ];
    const cfg = { maxConsecutive: 5 };
    expect(fairnessReport(unfair, players, cfg).score).toBeLessThan(fairnessReport(fair, players, cfg).score);
  });
});
