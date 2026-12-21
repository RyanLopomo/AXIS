import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPrize } from '../../src/server/game';

const prizes = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }];

test('weighted draw maps every ticket to exactly one prize or a miss', () => {
  const seen = new Map<string, number>();
  // Total = 3 + 1 + 2 (miss). Each ticket from 0 to 5 is drawn once.
  for (let ticket = 0; ticket < 6; ticket += 1) {
    const prize = drawPrize(prizes, 2, () => ticket);
    const key = prize?.id ?? 'miss';
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  assert.deepEqual(Object.fromEntries(seen), { a: 3, b: 1, miss: 2 });
});

test('draw requests a ticket within the total weight', () => {
  let bound = 0;
  drawPrize(prizes, 2, (max) => { bound = max; return 0; });
  assert.equal(bound, 6);
});

test('no prizes and no miss weight means no draw', () => {
  assert.equal(drawPrize([], 0, () => 0), null);
  assert.equal(drawPrize([{ id: 'zero', weight: 0 }], 0, () => 0), null);
});

test('a miss weight alone never returns a prize', () => {
  assert.equal(drawPrize([{ id: 'zero', weight: 0 }], 5, () => 4), null);
});
