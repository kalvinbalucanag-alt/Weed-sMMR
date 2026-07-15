// Round-based doubles scheduler.
// Selects ALL players for a round first, then forms matches, then balances teams.
// A player can never appear on two courts in the same round.
import { uuid } from '../utils/ids.js';
import { balanceFour, recordMatchHistory, emptyHistory, pairKey, groupKey } from './teamBalancer.js';
import { fairnessReport } from './fairness.js';

export function plannedRounds(config) {
  const dur = Number(config.durationMin) || 0;
  const game = Number(config.gameMin) || 15;
  return Math.max(0, Math.floor(dur / game));
}

export function capacityMatches(config, playerCount) {
  const rounds = plannedRounds(config);
  const perRound = Math.min(Number(config.courts) || 1, Math.floor(playerCount / 4));
  return rounds * perRound;
}

export function requiredMatches(playerCount, minGames) {
  return Math.ceil((playerCount * minGames) / 4);
}

export function emptyPriorStats(playerIds) {
  const games = {}, consecutive = {}, lastRound = {}, courtCounts = {};
  for (const id of playerIds) { games[id] = 0; consecutive[id] = 0; lastRound[id] = 0; courtCounts[id] = {}; }
  return { games, consecutive, lastRound, courtCounts, history: emptyHistory() };
}

function shuffled(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// availability(playerId, round) -> boolean; defaults to always available
export function generateCandidate(players, config, prior = null, rng = Math.random, startRound = 1) {
  const rounds = plannedRounds(config);
  const courts = Number(config.courts) || 1;
  const maxConsec = Number(config.maxConsecutive) || rounds;
  const avail = config.availability || (() => true);
  const stats = prior ? deepCloneStats(prior) : emptyPriorStats(players.map(p => p.id));
  for (const p of players) if (stats.games[p.id] === undefined) { stats.games[p.id] = 0; stats.consecutive[p.id] = 0; stats.lastRound[p.id] = 0; stats.courtCounts[p.id] = {}; }
  const matches = [];
  const byId = Object.fromEntries(players.map(p => [p.id, p]));

  for (let r = startRound; r < startRound + rounds; r++) {
    const present = players.filter(p => avail(p.id, r));
    const nMatches = Math.min(courts, Math.floor(present.length / 4));
    if (nMatches === 0) { for (const p of present) stats.consecutive[p.id] = 0; continue; }
    const need = nMatches * 4;

    // Priority: fewest games -> longest rest -> not at consecutive limit -> random
    const pool = shuffled(present, rng).sort((a, b) => {
      const atLimA = stats.consecutive[a.id] >= maxConsec ? 1 : 0;
      const atLimB = stats.consecutive[b.id] >= maxConsec ? 1 : 0;
      if (atLimA !== atLimB) return atLimA - atLimB;
      if (stats.games[a.id] !== stats.games[b.id]) return stats.games[a.id] - stats.games[b.id];
      return stats.lastRound[a.id] - stats.lastRound[b.id]; // longer rest first
    });
    const chosen = pool.slice(0, need);
    const chosenIds = new Set(chosen.map(p => p.id));
    if (chosenIds.size !== need) continue; // safety: uniqueness guaranteed by construction

    // Group formation: try several groupings, keep lowest pair/group history + skill spread
    let bestGroups = null, bestGroupCost = Infinity;
    const tries = 8;
    for (let t = 0; t < tries; t++) {
      const order = t === 0
        ? [...chosen].sort((a, b) => b.dupr - a.dupr) // similar-skill chunks
        : shuffled(chosen, rng);
      const groups = [];
      for (let i = 0; i < nMatches; i++) groups.push(order.slice(i * 4, i * 4 + 4));
      let cost = 0;
      for (const g of groups) {
        cost += (stats.history.groups[groupKey(g.map(p => p.id))] || 0) * 3;
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++)
          cost += (stats.history.partners[pairKey(g[i].id, g[j].id)] || 0) * 0.5;
        const ds = g.map(p => p.dupr);
        cost += (Math.max(...ds) - Math.min(...ds)) * 0.4;
      }
      if (cost < bestGroupCost) { bestGroupCost = cost; bestGroups = groups; }
    }

    bestGroups.forEach((g, i) => {
      const bal = balanceFour(g, stats.history);
      const t1 = bal.team1.map(p => p.id), t2 = bal.team2.map(p => p.id);
      matches.push({
        id: uuid(),
        round: r,
        court: i + 1,
        team1: t1, team2: t2,
        team1Names: bal.team1.map(p => p.name), team2Names: bal.team2.map(p => p.name),
        avg1: bal.avg1.toFixed(2), avg2: bal.avg2.toFixed(2),
        duprDiff: bal.diff, balanceReason: bal.reason,
        status: 'scheduled', result: null, notes: '', audit: [],
      });
      recordMatchHistory(stats.history, t1, t2);
      for (const id of [...t1, ...t2]) {
        stats.games[id] += 1;
        stats.consecutive[id] = stats.lastRound[id] === r - 1 || stats.lastRound[id] === 0 && r === startRound ? stats.consecutive[id] + 1 : 1;
        stats.lastRound[id] = r;
        stats.courtCounts[id][i + 1] = (stats.courtCounts[id][i + 1] || 0) + 1;
      }
    });
    for (const p of present) if (!chosenIds.has(p.id)) stats.consecutive[p.id] = 0;
  }
  return { matches, stats };
}

export function deepCloneStats(s) {
  return JSON.parse(JSON.stringify(s));
}

export function validateSchedule(matches, players, config, priorGames = {}) {
  const errors = [], warnings = [];
  const courts = Number(config.courts) || 1;
  const perRound = {};
  const games = { ...priorGames };
  const ids = new Set(players.map(p => p.id));
  for (const p of players) games[p.id] = games[p.id] || 0;

  for (const m of matches) {
    const all = [...m.team1, ...m.team2];
    if (all.length !== 4) errors.push(`Match R${m.round}C${m.court}: does not have 4 players`);
    if (new Set(all).size !== all.length) errors.push(`Match R${m.round}C${m.court}: duplicate player inside match`);
    for (const id of all) {
      if (!ids.has(id)) errors.push(`Match R${m.round}C${m.court}: unknown player ${id}`);
      const k = `${m.round}:${id}`;
      if (perRound[k]) errors.push(`Round ${m.round}: player appears on two courts`);
      perRound[k] = true;
      games[id] = (games[id] || 0) + 1;
    }
    if (m.court > courts) errors.push(`Round ${m.round}: court ${m.court} exceeds ${courts} court(s)`);
  }

  const counts = players.map(p => games[p.id] || 0);
  if (counts.length) {
    const spread = Math.max(...counts) - Math.min(...counts);
    if (spread > 2) warnings.push(`Game counts differ by ${spread} between players`);
  }
  const minGames = Number(config.minGames) || 0;
  const short = players.filter(p => (games[p.id] || 0) < minGames);
  if (short.length) warnings.push(`${short.length} player(s) below the minimum of ${minGames} games: ${short.map(p => p.name).join(', ')}`);

  return { ok: errors.length === 0, minGuaranteed: short.length === 0, errors, warnings, games };
}

// Try many candidates, keep the best VALID one by fairness score.
export function generateBestSchedule(players, config, prior = null, tries = 100, startRound = 1, rng = Math.random) {
  let best = null;
  for (let t = 0; t < tries; t++) {
    const cand = generateCandidate(players, config, prior, rng, startRound);
    const val = validateSchedule(cand.matches, players, config, prior ? prior.games : {});
    if (!val.ok) continue;
    const report = fairnessReport(cand.matches, players, config, prior);
    const score = report.score + (val.minGuaranteed ? 8 : 0);
    if (!best || score > best.score) best = { ...cand, validation: val, report, score };
  }
  return best; // null if nothing valid (e.g. <4 players)
}
