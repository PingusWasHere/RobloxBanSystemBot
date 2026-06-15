import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const SECRET_KEYS = /token|secret|api[-_]?key|authorization|cookie/i;

function byteLengthPrefix(value) {
  const text = String(value ?? '');
  return `${Buffer.byteLength(text, 'utf8')}:${text}`;
}

export function canonicalCommandPayload(payload) {
  const moderator = payload.moderator ?? {};
  return [
    payload.version,
    payload.requestId,
    payload.timestamp,
    payload.expiresAt,
    payload.action,
    payload.targetUserId,
    payload.reason,
    moderator.discordId,
    moderator.displayName,
    payload.caseNumber ?? '',
    payload.nonce,
  ]
    .map(byteLengthPrefix)
    .join('|');
}

export function signCommandPayload(payload, secret) {
  return createHmac('sha256', secret).update(canonicalCommandPayload(payload)).digest('hex');
}

export function verifyCommandPayload(payload, secret) {
  if (typeof payload.signature !== 'string' || payload.signature.length !== 64) return false;
  const expected = Buffer.from(signCommandPayload(payload, secret), 'hex');
  const actual = Buffer.from(payload.signature, 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export class ReplayGuard {
  constructor() {
    this.entries = new Map();
  }

  has(requestId, nowSeconds = Math.floor(Date.now() / 1000)) {
    this.cleanup(nowSeconds);
    return this.entries.has(requestId);
  }

  add(requestId, expiresAt) {
    this.entries.set(requestId, expiresAt);
  }

  cleanup(nowSeconds = Math.floor(Date.now() / 1000)) {
    for (const [requestId, expiresAt] of this.entries) {
      if (expiresAt < nowSeconds) this.entries.delete(requestId);
    }
  }
}

export function validateCommandPayload(
  payload,
  secret,
  { nowSeconds = Math.floor(Date.now() / 1000), maximumAgeSeconds = 30, replayGuard } = {},
) {
  if (!payload || payload.version !== 1) return { valid: false, reason: 'version' };
  if (
    typeof payload.requestId !== 'string' ||
    typeof payload.nonce !== 'string' ||
    typeof payload.reason !== 'string' ||
    !Number.isSafeInteger(payload.targetUserId) ||
    payload.targetUserId <= 0
  ) {
    return { valid: false, reason: 'shape' };
  }
  if (!Number.isInteger(payload.timestamp) || !Number.isInteger(payload.expiresAt)) {
    return { valid: false, reason: 'timestamps' };
  }
  if (
    payload.expiresAt < nowSeconds ||
    payload.timestamp > nowSeconds + 5 ||
    nowSeconds - payload.timestamp > maximumAgeSeconds ||
    payload.expiresAt - payload.timestamp > maximumAgeSeconds
  ) {
    return { valid: false, reason: 'expired' };
  }
  if (replayGuard?.has(payload.requestId, nowSeconds)) {
    return { valid: false, reason: 'replay' };
  }
  if (!verifyCommandPayload(payload, secret)) {
    return { valid: false, reason: 'signature' };
  }
  replayGuard?.add(payload.requestId, payload.expiresAt);
  return { valid: true };
}

export function createRequestId() {
  return randomUUID();
}

export function createNonce(size = 18) {
  return randomBytes(size).toString('base64url');
}

export function hashForLog(value) {
  return createHash('sha256').update(String(value)).digest('hex').slice(0, 12);
}

export function redactSecrets(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value !== 'object') return value;
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) return value.map((entry) => redactSecrets(entry, seen));

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SECRET_KEYS.test(key) ? '[REDACTED]' : redactSecrets(entry, seen),
    ]),
  );
}
