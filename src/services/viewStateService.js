import { createNonce } from '../utils/security.js';

export class ViewStateService {
  constructor(timeoutMs = 15 * 60 * 1000) {
    this.timeoutMs = timeoutMs;
    this.states = new Map();
  }

  create(state) {
    const token = createNonce(9);
    this.states.set(token, {
      ...state,
      page: state.page ?? 0,
      expiresAt: Date.now() + this.timeoutMs,
    });
    return token;
  }

  get(token) {
    const state = this.states.get(token);
    if (!state || state.expiresAt < Date.now()) {
      this.states.delete(token);
      return null;
    }
    return state;
  }

  move(token, direction) {
    const state = this.get(token);
    if (!state) return null;
    const delta = direction === 'next' ? 1 : -1;
    state.page = Math.max(0, Math.min(state.totalPages - 1, state.page + delta));
    state.expiresAt = Date.now() + this.timeoutMs;
    return state;
  }
}
