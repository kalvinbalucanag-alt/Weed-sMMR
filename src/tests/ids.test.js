import { describe, it, expect } from 'vitest';
import { uuid } from '../utils/ids.js';

describe('id generation', () => {
  it('produces unique ids across 5000 rapid calls (no Date.now collisions)', () => {
    const set = new Set();
    for (let i = 0; i < 5000; i++) set.add(uuid());
    expect(set.size).toBe(5000);
  });
});
