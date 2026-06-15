import { ValidationError } from './errors.js';

export function normalizeRobloxUserId(value) {
  const text = String(value).trim();
  if (!/^\d+$/.test(text) || text === '0') {
    throw new ValidationError('Invalid Roblox user ID.');
  }
  return text;
}

export function userRestrictionPath(universeId, userId) {
  return `universes/${universeId}/user-restrictions/${userId}`;
}

export function discordTimestamp(value, style = 'F') {
  if (!value) return 'Never';
  const seconds = Math.floor(new Date(value).getTime() / 1000);
  return `<t:${seconds}:${style}>`;
}

export function truncate(value, maxLength) {
  const text = String(value ?? '');
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}
