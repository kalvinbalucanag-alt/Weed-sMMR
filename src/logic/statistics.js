// COMPLETED MATCH RECORDS ARE THE SOURCE OF TRUTH.
// All stats are derived; nothing is manually incremented/decremented.
import { pairKey } from './teamBalancer.js';

export function completedMatches(matches) {
  return matches.filter(m => m.result && m.status !== 'abandoned');
}

export function deriveStats(matches, players) {
  const stats = {};
  for (const p of players) {
    stats[p.id] = {
      id: p.id, name: p.name, dupr: p.dupr,
      wins: 0, losses: 0, games: 0, pf: 0, pa: 0, diff: 0,
      winPct: 0, avgFor: 0, avgAgainst: 0, streak: 0,
      partners: {}, opponents: {},
    };
  }
  const done = completedMatches(matches).sort((a, b) => (a.result.enteredAt || 0) - (b.result.enteredAt || 0));
  for (const m of done) {
    const { t1Score, t2Score } = m.result;
    const winIsT1 = t1Score > t2Score;
    const sides = [
      { ids: m.team1, my: t1Score, their: t2Score, won: winIsT1, opp: m.team2 },
      { ids: m.team2, my: t2Score, their: t1Score, won: !winIsT1, opp: m.team1 },
    ];
    for (const side of sides) {
      for (const id of side.ids) {
        const s = stats[id]; if (!s) continue;
        s.games += 1;
        side.won ? (s.wins += 1) : (s.losses += 1);
        s.pf += side.my; s.pa += side.their;
        const partner = side.ids.find(x => x !== id);
        if (partner) {
          s.partners[partner] = s.partners[partner] || { wins: 0, losses: 0 };
          side.won ? s.partners[partner].wins++ : s.partners[partner].losses++;
        }
        for (const o of side.opp) {
          s.opponents[o] = s.opponents[o] || { wins: 0, losses: 0 };
          side.won ? s.opponents[o].wins++ : s.opponents[o].losses++;
        }
        // streak: positive = winning streak, negative = losing
        if (side.won) s.streak = s.streak >= 0 ? s.streak + 1 : 1;
        else s.streak = s.streak <= 0 ? s.streak - 1 : -1;
      }
    }
  }
  for (const s of Object.values(stats)) {
    s.diff = s.pf - s.pa;
    s.winPct = s.games ? s.wins / s.games : 0;
    s.avgFor = s.games ? +(s.pf / s.games).toFixed(1) : 0;
    s.avgAgainst = s.games ? +(s.pa / s.games).toFixed(1) : 0;
  }
  return stats;
}

export const RANK_METHODS = {
  wins: 'Wins first',
  winPct: 'Win % first',
  diff: 'Point differential first',
};

export function rankStandings(statsMap, method = 'wins') {
  const rows = Object.values(statsMap).filter(s => s.games > 0);
  const cmp = {
    wins: (a, b) => b.wins - a.wins || b.winPct - a.winPct || b.diff - a.diff || b.pf - a.pf,
    winPct: (a, b) => b.winPct - a.winPct || b.wins - a.wins || b.diff - a.diff || b.pf - a.pf,
    diff: (a, b) => b.diff - a.diff || b.wins - a.wins || b.winPct - a.winPct || b.pf - a.pf,
  }[method] || ((a, b) => b.wins - a.wins);
  return [...rows].sort(cmp);
}
