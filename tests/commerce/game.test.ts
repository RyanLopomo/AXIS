import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawPrize } from '../../src/server/game';

const prizes = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }];

test('every ticket maps to a prize: every play wins', () => {
  const seen = new Map<string, number>();
  // Total = 3 + 1. Each ticket from 0 to 3 is drawn once.
  for (let ticket = 0; ticket < 4; ticket += 1) {
    const prize = drawPrize(prizes, () => ticket);
    assert.ok(prize, `ticket ${ticket}`);
    seen.set(prize.id, (seen.get(prize.id) ?? 0) + 1);
  }
  assert.deepEqual(Object.fromEntries(seen), { a: 3, b: 1 });
});

test('draw requests a ticket within the total weight', () => {
  let bound = 0;
  drawPrize(prizes, (max) => { bound = max; return 0; });
  assert.equal(bound, 4);
});

test('zero-weight prizes are never drawn', () => {
  for (let ticket = 0; ticket < 2; ticket += 1) {
    assert.equal(drawPrize([{ id: 'zero', weight: 0 }, { id: 'one', weight: 2 }], () => ticket)?.id, 'one');
  }
});

test('no prizes with weight means no draw (game stays unavailable)', () => {
  assert.equal(drawPrize([], () => 0), null);
  assert.equal(drawPrize([{ id: 'zero', weight: 0 }], () => 0), null);
});
