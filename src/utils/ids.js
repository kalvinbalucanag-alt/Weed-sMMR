// Collision-safe IDs. Uses crypto.randomUUID when available (Safari 15.4+),
// otherwise a random fallback — never Date.now() alone.
export function uuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + '-' + Math.random().toString(36).slice(2, 6);
}
