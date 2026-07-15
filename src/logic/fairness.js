// Fairness score 0-100 for a schedule (optionally on top of prior stats).
import { pairKey, groupKey } from './teamBalancer.js';

export function fairnessReport(matches, players, config, prior = null) {
  const games = {}, lastRound = {}, consec = {}, maxConsec = {}, rests = {}, courtUse = {};
  const partners = { ...(prior?.history?.partners || {}) };
  const opponents = { ...(prior?.history?.opponents || {}) };
  const groups = { ...(prior?.history?.groups || {}) };
  for (const p of players) {
    games[p.id] = prior?.games?.[p.id] || 0;
    lastRound[p.id] = 0; consec[p.id] = 0; maxConsec[p.id] = 0; rests[p.id] = 0; courtUse[p.id] = new Set();
  }
  const rounds = [...new Set(matches.map(m => m.round))].sort((a, b) => a - b);
  let duprDiffSum = 0;

  for (const r of rounds) {
    const inRound = new Set();
    for (const m of matches.filter(x => x.round === r)) {
      duprDiffSum += Math.abs(parseFloat(m.avg1) - parseFloat(m.avg2));
      for (const id of [...m.team1, ...m.team2]) {
        inRound.add(id);
        games[id] = (games[id] || 0) + 1;
        consec[id] = lastRound[id] === r - 1 ? (consec[id] || 0) + 1 : 1;
        maxConsec[id] = Math.max(maxConsec[id] || 0, consec[id]);
        lastRound[id] = r;
        courtUse[id]?.add(m.court);
      }
      partners[pairKey(m.team1[0], m.team1[1])] = (partners[pairKey(m.team1[0], m.team1[1])] || 0) + 1;
      partners[pairKey(m.team2[0], m.team2[1])] = (partners[pairKey(m.team2[0], m.team2[1])] || 0) + 1;
      for (const a of m.team1) for (const b of m.team2)
        opponents[pairKey(a, b)] = (opponents[pairKey(a, b)] || 0) + 1;
      const g = groupKey([...m.team1, ...m.team2]);
      groups[g] = (groups[g] || 0) + 1;
    }
    for (const p of players) if (!inRound.has(p.id)) { consec[p.id] = 0; rests[p.id] = (rests[p.id] || 0) + 1; }
  }

  const counts = players.map(p => games[p.id] || 0);
  const spread = counts.length ? Math.max(...counts) - Math.min(...counts) : 0;
  const repeatedPartners = Object.values(partners).filter(v => v > 1).reduce((s, v) => s + v - 1, 0);
  const repeatedOpponents = Object.values(opponents).filter(v => v > 2).reduce((s, v) => s + v - 2, 0);
  const repeatedGroups = Object.values(groups).filter(v => v > 1).reduce((s, v) => s + v - 1, 0);
  const worstConsec = Math.max(0, ...Object.values(maxConsec));
  const avgDuprDiff = matches.length ? duprDiffSum / matches.length : 0;
  const limit = Number(config.maxConsecutive) || Infinity;

  let score = 100;
  score -= spread * 12;
  score -= repeatedPartners * 4;
  score -= repeatedOpponents * 1.5;
  score -= repeatedGroups * 6;
  score -= Math.max(0, worstConsec - limit) * 10;
  score -= Math.min(20, avgDuprDiff * 25);
  score = Math.max(0, Math.round(score));

  return {
    score, spread, repeatedPartners, repeatedOpponents, repeatedGroups,
    maxConsecutive: worstConsec, avgDuprDiff: +avgDuprDiff.toFixed(2),
    gamesPerPlayer: games, restsPerPlayer: rests,
  };
}
