import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discountedAmount } from '../../src/server/discounts';

test('discount works in integer cents with half-up rounding', () => {
  assert.deepEqual(discountedAmount(1999, 10), { amount: 1799, off: 200 }); // 199,9 -> 200
  assert.deepEqual(discountedAmount(1000, 15), { amount: 850, off: 150 });
  assert.deepEqual(discountedAmount(5, 10), { amount: 4, off: 1 }); // 0,5 -> 1
});

test('final price never drops below one cent', () => {
  assert.deepEqual(discountedAmount(1, 90), { amount: 1, off: 0 });
  assert.deepEqual(discountedAmount(2, 90), { amount: 1, off: 1 });
});

test('invalid prices and percentages are rejected', () => {
  for (const [base, percent] of [[0, 10], [-100, 10], [10.5, 10], [1000, 0], [1000, 91], [1000, 12.5], [Number.MAX_SAFE_INTEGER + 1, 10]]) {
    assert.throws(() => discountedAmount(base, percent), /inválido/, `${base} ${percent}`);
  }
});
