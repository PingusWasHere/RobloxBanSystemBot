import { createNonce } from '../utils/security.js';

export class PendingActionService {
  constructor(timeoutMs) {
    this.timeoutMs = timeoutMs;
    this.actions = new Map();
  }

  create({ authorId, action, data }) {
    const token = createNonce(12);
    this.actions.set(token, {
      authorId: String(authorId),
      action,
      data,
      expiresAt: Date.now() + this.timeoutMs,
      consumed: false,
    });
    return token;
  }

  get(token) {
    const pending = this.actions.get(token);
    if (!pending) return null;
    if (pending.expiresAt < Date.now() || pending.consumed) {
      this.actions.delete(token);
      return null;
    }
    return pending;
  }

  consume(token) {
    const pending = this.get(token);
    if (!pending) return null;
    pending.consumed = true;
    this.actions.delete(token);
    return pending;
  }

  cancel(token) {
    return this.actions.delete(token);
  }
}
