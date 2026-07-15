import { describe, it, expect } from 'vitest';
import { balanceFour, recordMatchHistory, emptyHistory, pairKey } from '../logic/teamBalancer.js';

const P = (id, dupr) => ({ id, name: id, dupr });

describe('team balancer', () => {
  it('evaluates all three combinations', () => {
    const r = balanceFour([P('a', 4.0), P('b', 3.0), P('c', 3.5), P('d', 3.5)]);
    expect(r.options).toHaveLength(3);
  });
  it('picks the most DUPR-balanced split with no history', () => {
    // best split pairs 4.0 with 2.0 (avg 3.0) vs 3.0+3.0 (avg 3.0)
    const r = balanceFour([P('a', 4.0), P('b', 2.0), P('c', 3.0), P('d', 3.0)]);
    const t1 = r.team1.map(p => p.id).sort().join('');
    expect(['ab', 'cd']).toContain(t1);
    expect(r.diff).toBeLessThan(0.01);
  });
  it('avoids repeated partners when history says so', () => {
    const h = emptyHistory();
    // a+b partnered 3 times already
    h.partners[pairKey('a', 'b')] = 3;
    const r = balanceFour([P('a', 3.5), P('b', 3.5), P('c', 3.5), P('d', 3.5)], h);
    const t1 = r.team1.map(p => p.id), t2 = r.team2.map(p => p.id);
    const together = (t1.includes('a') && t1.includes('b')) || (t2.includes('a') && t2.includes('b'));
    expect(together).toBe(false);
  });
  it('throws on wrong player count or duplicates', () => {
    expect(() => balanceFour([P('a', 3), P('b', 3), P('c', 3)])).toThrow();
    expect(() => balanceFour([P('a', 3), P('a', 3), P('c', 3), P('d', 3)])).toThrow();
  });
  it('recordMatchHistory tracks partners, opponents, and groups', () => {
    const h = emptyHistory();
    recordMatchHistory(h, ['a', 'b'], ['c', 'd']);
    recordMatchHistory(h, ['a', 'b'], ['c', 'd']);
    expect(h.partners[pairKey('a', 'b')]).toBe(2);
    expect(h.opponents[pairKey('a', 'c')]).toBe(2);
    expect(h.groups['a|b|c|d']).toBe(2);
  });
});
