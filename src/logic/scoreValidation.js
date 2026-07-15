// Format: doubles, first to 11, sudden death at 10-10, NO win-by-two.
// Valid final scores: 11-0 .. 11-10 only.
export const WIN_SCORE = 11;

export function isValidResult(a, b) {
  if (!Number.isInteger(a) || !Number.isInteger(b)) return false;
  if (a === b) return false;
  const hi = Math.max(a, b), lo = Math.min(a, b);
  return hi === WIN_SCORE && lo >= 0 && lo <= WIN_SCORE - 1;
}

export function losingScoreOptions() {
  return Array.from({ length: WIN_SCORE }, (_, i) => i); // 0..10
}

export function winnerOf(t1, t2) {
  if (!isValidResult(t1, t2)) return null;
  return t1 > t2 ? 'team1' : 'team2';
}
