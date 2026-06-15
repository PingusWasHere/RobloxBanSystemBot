import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ReplayGuard,
  signCommandPayload,
  validateCommandPayload,
  verifyCommandPayload,
} from '../src/utils/security.js';

const secret = '0123456789abcdef0123456789abcdef';

function payload(now = 1_780_000_000) {
  const value = {
    version: 1,
    requestId: '00000000-0000-4000-8000-000000000001',
    timestamp: now,
    expiresAt: now + 30,
    action: 'kick',
    targetUserId: 156,
    reason: 'Test',
    moderator: { discordId: '123', displayName: 'Moderator' },
    caseNumber: 'RBX-000001',
    nonce: 'abcdefghijklmnop',
  };
  value.signature = signCommandPayload(value, secret);
  return value;
}

test('the signature detects any payload modification', () => {
  const value = payload();
  assert.equal(verifyCommandPayload(value, secret), true);
  value.reason = 'Modifie';
  assert.equal(verifyCommandPayload(value, secret), false);
});

test('payload validation rejects expired messages', () => {
  const value = payload();
  assert.deepEqual(validateCommandPayload(value, secret, { nowSeconds: value.expiresAt + 1 }), {
    valid: false,
    reason: 'expired',
  });
});

test('ReplayGuard rejects an already-processed request ID', () => {
  const guard = new ReplayGuard();
  const value = payload();
  assert.deepEqual(
    validateCommandPayload(value, secret, {
      nowSeconds: value.timestamp,
      replayGuard: guard,
    }),
    { valid: true },
  );
  assert.deepEqual(
    validateCommandPayload(value, secret, {
      nowSeconds: value.timestamp,
      replayGuard: guard,
    }),
    { valid: false, reason: 'replay' },
  );
});
