import { ConflictError, RobloxApiError } from '../utils/errors.js';
import { userRestrictionPath } from '../utils/roblox.js';

export class RestrictionService {
  constructor({ api, universeId }) {
    this.api = api;
    this.universeId = universeId;
  }

  get endpointBase() {
    return `https://apis.roblox.com/cloud/v2/universes/${this.universeId}/user-restrictions`;
  }

  async get(userId) {
    try {
      return await this.api.request(`${this.endpointBase}/${userId}`, { authenticated: true });
    } catch (error) {
      if (error instanceof RobloxApiError && error.status === 404) return null;
      throw error;
    }
  }

  async apply(
    { userId, duration, displayReason, privateReason, excludeAltAccounts = false },
    { idempotencyKey, firstSent = new Date().toISOString() },
  ) {
    const path = userRestrictionPath(this.universeId, userId);
    const gameJoinRestriction = {
      active: true,
      displayReason,
      privateReason,
      excludeAltAccounts,
      ...(duration ? { duration } : {}),
    };
    const result = await this.update(
      userId,
      { path, gameJoinRestriction },
      { idempotencyKey, firstSent },
    );
    if (!result?.gameJoinRestriction?.active) {
      throw new ConflictError(
        'Roblox accepted the request, but the active restriction could not be verified.',
      );
    }
    return result;
  }

  async remove(userId, { idempotencyKey, firstSent = new Date().toISOString() }) {
    const path = userRestrictionPath(this.universeId, userId);
    await this.update(
      userId,
      {
        path,
        gameJoinRestriction: {
          active: false,
          privateReason: 'Restriction removed through the Discord administration system.',
          displayReason: 'This restriction has been removed.',
          excludeAltAccounts: false,
        },
      },
      { idempotencyKey, firstSent },
    );
    const verified = await this.get(userId);
    if (verified?.gameJoinRestriction?.active) {
      throw new ConflictError('The Roblox restriction is still active after the unban request.');
    }
    return verified;
  }

  async update(userId, body, { idempotencyKey, firstSent }) {
    const url = new URL(`${this.endpointBase}/${userId}`);
    url.searchParams.set('updateMask', 'game_join_restriction');
    url.searchParams.set('idempotencyKey.key', idempotencyKey);
    url.searchParams.set('idempotencyKey.firstSent', firstSent);
    await this.api.request(url, {
      method: 'PATCH',
      authenticated: true,
      retrySafe: true,
      body,
    });
    return this.get(userId);
  }
}
