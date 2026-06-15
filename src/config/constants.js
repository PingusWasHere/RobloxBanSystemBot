export const ACTION_TYPES = Object.freeze({
  BAN: 'ban',
  KICK: 'kick',
  UNBAN: 'unban',
});

export const CASE_STATUSES = Object.freeze({
  PENDING: 'pending',
  ACTIVE: 'active',
  EXPIRED: 'expired',
  REVOKED: 'revoked',
  FAILED: 'failed',
  COMPLETED: 'completed',
});

export const MESSAGE_ACTIONS = Object.freeze(['kick', 'ban-notification', 'unban-notification']);

export const PERMISSIONS_BY_COMMAND = Object.freeze({
  ban: ['admin', 'ban'],
  unban: ['admin', 'unban'],
  kick: ['admin', 'moderator', 'kick'],
  case: ['admin', 'moderator', 'view'],
  history: ['admin', 'moderator', 'view'],
  sanctions: ['admin', 'moderator', 'view'],
  'roblox-user': ['admin', 'moderator', 'view'],
  status: ['admin', 'moderator', 'view'],
  ping: ['admin', 'moderator', 'view'],
  'sanction-edit': ['admin', 'ban'],
  'sanction-cancel': ['admin', 'unban'],
});

export const COLORS = Object.freeze({
  success: 0x2ecc71,
  error: 0xe74c3c,
  warning: 0xf39c12,
  info: 0x3498db,
  neutral: 0x5865f2,
});

export const ROBLOX_LIMITS = Object.freeze({
  displayReason: 400,
  privateReason: 1000,
  messagingTopic: 80,
  messagingPayload: 1024,
});
