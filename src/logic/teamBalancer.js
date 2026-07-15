// Evaluate ALL THREE splits of 4 players; pick lowest cost.
// Cost = DUPR imbalance + partner repeats + opponent repeats.
export function pairKey(aId, bId) {
  return [aId, bId].sort().join('|');
}
export function groupKey(ids) {
  return [...ids].sort().join('|');
}

const SPLITS = [
  [[0, 1], [2, 3]],
  [[0, 2], [1, 3]],
  [[0, 3], [1, 2]],
];

export function emptyHistory() {
  return { partners: {}, opponents: {}, groups: {} };
}

export function balanceFour(four, history = emptyHistory(), weights = {}) {
  if (four.length !== 4) throw new Error('balanceFour requires exactly 4 players');
  const ids = four.map(p => p.id);
  if (new Set(ids).size !== 4) throw new Error('balanceFour requires 4 unique players');
  const { wDupr = 2.0, wPartner = 1.0, wOpp = 0.3 } = weights;

  let best = null;
  const options = SPLITS.map(([t1i, t2i]) => {
    const t1 = t1i.map(i => four[i]);
    const t2 = t2i.map(i => four[i]);
    const avg1 = (t1[0].dupr + t1[1].dupr) / 2;
    const avg2 = (t2[0].dupr + t2[1].dupr) / 2;
    const diff = Math.abs(avg1 - avg2);
    const pRep =
      (history.partners[pairKey(t1[0].id, t1[1].id)] || 0) +
      (history.partners[pairKey(t2[0].id, t2[1].id)] || 0);
    let oRep = 0;
    for (const a of t1) for (const b of t2) oRep += history.opponents[pairKey(a.id, b.id)] || 0;
    const cost = diff * wDupr + pRep * wPartner + oRep * wOpp;
    return { team1: t1, team2: t2, avg1, avg2, diff, partnerRepeats: pRep, opponentRepeats: oRep, cost };
  });

  for (const o of options) if (!best || o.cost < best.cost) best = o;

  best.groupRepeats = history.groups[groupKey(ids)] || 0;
  best.reason =
    best.partnerRepeats === 0 && best.opponentRepeats === 0
      ? `Closest DUPR balance (Δ ${best.diff.toFixed(2)}) with fresh pairings`
      : `Lowest combined cost: Δ ${best.diff.toFixed(2)} DUPR, ${best.partnerRepeats} repeat partner(s), ${best.opponentRepeats} repeat opponent pairing(s)`;
  best.options = options;
  return best;
}

export function recordMatchHistory(history, team1Ids, team2Ids) {
  const h = history;
  h.partners[pairKey(team1Ids[0], team1Ids[1])] = (h.partners[pairKey(team1Ids[0], team1Ids[1])] || 0) + 1;
  h.partners[pairKey(team2Ids[0], team2Ids[1])] = (h.partners[pairKey(team2Ids[0], team2Ids[1])] || 0) + 1;
  for (const a of team1Ids) for (const b of team2Ids)
    h.opponents[pairKey(a, b)] = (h.opponents[pairKey(a, b)] || 0) + 1;
  const g = groupKey([...team1Ids, ...team2Ids]);
  h.groups[g] = (h.groups[g] || 0) + 1;
  return h;
}
