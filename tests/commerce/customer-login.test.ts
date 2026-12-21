import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeNext, verifyIdToken } from '../../src/server/customers';

process.env.GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const idToken = (claims: object) => `${encode({ alg: 'RS256' })}.${encode(claims)}.signature`;
const now = Date.now();
const valid = {
  iss: 'https://accounts.google.com', aud: process.env.GOOGLE_CLIENT_ID, sub: '1234567890',
  email: 'Pessoa@Example.com', email_verified: true, exp: Math.floor(now / 1000) + 300, nonce: 'nonce-1',
};

test('accepts a valid Google id_token and normalizes the email', () => {
  assert.deepEqual(verifyIdToken(idToken(valid), 'nonce-1', now), { sub: '1234567890', email: 'pessoa@example.com' });
});

test('rejects wrong issuer, audience, nonce, expiry and unverified email', () => {
  const cases: [object, RegExp][] = [
    [{ ...valid, iss: 'https://evil.example' }, /inválida/],
    [{ ...valid, aud: 'other-client' }, /inválida/],
    [{ ...valid, nonce: 'nonce-2' }, /inválida/],
    [{ ...valid, exp: Math.floor(now / 1000) - 1 }, /expirado/],
    [{ ...valid, email_verified: false }, /verificado/],
  ];
  for (const [claims, message] of cases) assert.throws(() => verifyIdToken(idToken(claims), 'nonce-1', now), message);
});

test('rejects malformed tokens', () => {
  assert.throws(() => verifyIdToken('not-a-token', 'nonce-1', now));
  assert.throws(() => verifyIdToken(idToken({ ...valid, sub: '' }), 'nonce-1', now));
});

test('return path only allows internal paths', () => {
  assert.equal(safeNext('/astock'), '/astock');
  assert.equal(safeNext('/loja/minigame'), '/loja/minigame');
  for (const bad of ['//evil.example', 'https://evil.example', '/\\evil', '/astock?x=1', 'javascript:alert(1)', '', null, undefined]) {
    assert.equal(safeNext(bad as string), '/', String(bad));
  }
});
