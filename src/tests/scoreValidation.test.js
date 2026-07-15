import { describe, it, expect } from 'vitest';
import { isValidResult, winnerOf, losingScoreOptions } from '../logic/scoreValidation.js';

describe('score validation', () => {
  it('accepts every valid score 11-0 through 11-10, both directions', () => {
    for (let lose = 0; lose <= 10; lose++) {
      expect(isValidResult(11, lose)).toBe(true);
      expect(isValidResult(lose, 11)).toBe(true);
    }
  });
  it('rejects ties, sub-11 winners, and over-11 scores', () => {
    for (const [a, b] of [[10, 10], [10, 9], [9, 8], [8, 6], [12, 10], [11, 11], [0, 0], [13, 11], [11, 12]]) {
      expect(isValidResult(a, b)).toBe(false);
    }
  });
  it('rejects non-integers', () => {
    expect(isValidResult(11, 5.5)).toBe(false);
    expect(isValidResult('11', 5)).toBe(false);
  });
  it('winnerOf identifies the right team or null', () => {
    expect(winnerOf(11, 7)).toBe('team1');
    expect(winnerOf(3, 11)).toBe('team2');
    expect(winnerOf(10, 10)).toBe(null);
  });
  it('losing score options are exactly 0..10', () => {
    expect(losingScoreOptions()).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
