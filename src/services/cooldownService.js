import { AppError } from '../utils/errors.js';

export class CooldownService {
  constructor({ userCooldownMs, globalSensitiveCooldownMs }) {
    this.userCooldownMs = userCooldownMs;
    this.globalSensitiveCooldownMs = globalSensitiveCooldownMs;
    this.users = new Map();
    this.lastSensitiveAt = 0;
  }

  assertAllowed(userId, { sensitive = false, now = Date.now() } = {}) {
    const userReadyAt = this.users.get(String(userId)) ?? 0;
    if (now < userReadyAt) {
      throw new AppError('Please wait before using another command.', {
        code: 'USER_COOLDOWN',
        status: 429,
      });
    }
    if (sensitive && now < this.lastSensitiveAt + this.globalSensitiveCooldownMs) {
      throw new AppError('Another sensitive action was just submitted. Please try again.', {
        code: 'GLOBAL_COOLDOWN',
        status: 429,
      });
    }
    this.users.set(String(userId), now + this.userCooldownMs);
    if (sensitive) this.lastSensitiveAt = now;
  }
}
