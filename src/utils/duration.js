import ms from 'ms';

import { ValidationError } from './errors.js';

const PERMANENT_VALUES = new Set(['permanent', 'perm']);
const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export function parseDuration(value, { maxMs = Number.MAX_SAFE_INTEGER } = {}) {
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();

  if (PERMANENT_VALUES.has(normalized)) {
    return {
      input: normalized,
      isPermanent: true,
      milliseconds: null,
      seconds: null,
      robloxDuration: undefined,
    };
  }

  const customMatch = normalized.match(/^(\d+)(mo|y)$/);
  let milliseconds;
  if (customMatch) {
    const amount = Number(customMatch[1]);
    milliseconds = amount * (customMatch[2] === 'mo' ? MONTH_MS : YEAR_MS);
  } else {
    milliseconds = ms(normalized);
  }

  if (!Number.isFinite(milliseconds) || milliseconds < 1000) {
    throw new ValidationError(
      'Invalid duration. Accepted formats: 30s, 10m, 2h, 7d, 2w, 1mo, 1y, permanent.',
    );
  }
  if (milliseconds > maxMs) {
    throw new ValidationError('The duration exceeds the configured limit.');
  }

  const seconds = Math.floor(milliseconds / 1000);
  return {
    input: normalized,
    isPermanent: false,
    milliseconds,
    seconds,
    robloxDuration: `${seconds}s`,
  };
}

export function formatDuration(seconds, isPermanent = false) {
  if (isPermanent) return 'Permanent';
  if (!Number.isFinite(seconds)) return 'Unknown';
  return ms(seconds * 1000, { long: true });
}
