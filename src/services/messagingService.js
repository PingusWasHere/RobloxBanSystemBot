import { ROBLOX_LIMITS } from '../config/constants.js';
import { ValidationError } from '../utils/errors.js';
import { createNonce, createRequestId, signCommandPayload } from '../utils/security.js';

export class MessagingService {
  constructor({ api, universeId, topic, commandSecret, maximumAgeSeconds = 30 }) {
    this.api = api;
    this.universeId = universeId;
    this.topic = topic;
    this.commandSecret = commandSecret;
    this.maximumAgeSeconds = maximumAgeSeconds;
  }

  buildPayload({
    action,
    targetUserId,
    reason,
    moderator,
    caseNumber = '',
    requestId = createRequestId(),
    nowSeconds = Math.floor(Date.now() / 1000),
  }) {
    const payload = {
      version: 1,
      requestId,
      timestamp: nowSeconds,
      expiresAt: nowSeconds + this.maximumAgeSeconds,
      action,
      targetUserId: Number(targetUserId),
      reason,
      moderator: {
        discordId: String(moderator.discordId),
        displayName: String(moderator.displayName).slice(0, 80),
      },
      caseNumber,
      nonce: createNonce(),
    };
    payload.signature = signCommandPayload(payload, this.commandSecret);
    return payload;
  }

  async publish(input) {
    const payload = this.buildPayload(input);
    const message = JSON.stringify(payload);
    if (Buffer.byteLength(message, 'utf8') > ROBLOX_LIMITS.messagingPayload) {
      throw new ValidationError('The Roblox message exceeds the 1 KiB limit.');
    }
    await this.api.request(
      `https://apis.roblox.com/cloud/v2/universes/${this.universeId}:publishMessage`,
      {
        method: 'POST',
        authenticated: true,
        retrySafe: true,
        body: { topic: this.topic, message },
      },
    );
    return {
      requestId: payload.requestId,
      accepted: true,
      delivery: 'best-effort',
      expiresAt: payload.expiresAt,
    };
  }
}
