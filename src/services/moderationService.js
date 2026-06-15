import { ACTION_TYPES, CASE_STATUSES } from '../config/constants.js';
import { NotFoundError } from '../utils/errors.js';
import { createRequestId } from '../utils/security.js';

export class ModerationService {
  constructor({
    casesRepository,
    commandLogsRepository,
    restrictionService,
    messagingService,
    logger,
  }) {
    this.cases = casesRepository;
    this.commandLogs = commandLogsRepository;
    this.restrictions = restrictionService;
    this.messaging = messagingService;
    this.logger = logger;
  }

  async ban({ user, moderator, reason, internalNote, duration, excludeAltAccounts = false }) {
    const existing = await this.cases.findActiveBanByUserId(user.roblox_user_id ?? user.id);
    if (existing) {
      const requestId = createRequestId();
      const result = { case: existing, requestId, idempotent: true, warning: null };
      await this.logCommand({
        requestId,
        commandName: 'ban',
        moderator,
        userId: existing.roblox_user_id,
        payload: { reason, duration: duration.input, excludeAltAccounts },
        result,
        success: true,
      });
      return result;
    }

    const now = new Date();
    const requestId = createRequestId();
    const caseNumber = await this.cases.nextCaseNumber();
    const userId = String(user.roblox_user_id ?? user.id);
    const expiresAt = duration.isPermanent
      ? null
      : new Date(now.getTime() + duration.milliseconds).toISOString();
    await this.cases.create({
      caseNumber,
      requestId,
      actionType: ACTION_TYPES.BAN,
      status: CASE_STATUSES.PENDING,
      robloxUserId: userId,
      robloxUsername: user.username,
      robloxDisplayName: user.display_name ?? user.displayName,
      moderatorDiscordId: moderator.discordId,
      moderatorTag: moderator.displayName,
      reason,
      internalNote,
      durationSeconds: duration.seconds,
      isPermanent: duration.isPermanent,
      createdAt: now.toISOString(),
      startsAt: now.toISOString(),
      expiresAt,
      metadata: { restriction: 'pending', messaging: 'pending' },
    });

    try {
      const restriction = await this.restrictions.apply(
        {
          userId,
          duration: duration.robloxDuration,
          displayReason: reason,
          privateReason: internalNote || reason,
          excludeAltAccounts,
        },
        { idempotencyKey: requestId, firstSent: now.toISOString() },
      );
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.ACTIVE, {
        restriction: 'applied',
        restrictionPath: restriction.path,
      });

      let messaging;
      let warning = null;
      try {
        messaging = await this.messaging.publish({
          action: 'ban-notification',
          targetUserId: userId,
          reason,
          moderator,
          caseNumber,
          requestId,
        });
        await this.cases.updateStatus(caseNumber, CASE_STATUSES.ACTIVE, {
          messaging: 'published',
        });
      } catch (error) {
        warning = 'The restriction is active, but the real-time server notification failed.';
        await this.cases.updateStatus(caseNumber, CASE_STATUSES.ACTIVE, {
          messaging: 'failed',
          messagingError: error.code ?? 'UNKNOWN',
        });
        this.logger?.warn({ error, caseNumber }, 'Ban notification was not published');
      }

      const result = {
        case: await this.cases.findByCaseNumber(caseNumber),
        requestId,
        restriction,
        messaging,
        warning,
      };
      await this.logCommand({
        requestId,
        commandName: 'ban',
        moderator,
        userId,
        payload: { reason, duration: duration.input, excludeAltAccounts },
        result,
        success: true,
      });
      return result;
    } catch (error) {
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.FAILED, {
        restriction: 'failed',
        errorCode: error.code ?? 'UNKNOWN',
      });
      await this.logCommand({
        requestId,
        commandName: 'ban',
        moderator,
        userId,
        payload: { reason, duration: duration.input, excludeAltAccounts },
        result: { caseNumber },
        success: false,
        errorCode: error.code,
      });
      throw error;
    }
  }

  async unban({ user, moderator, reason, sourceCaseNumber }) {
    const userId = String(user.roblox_user_id ?? user.id);
    const activeCase = sourceCaseNumber
      ? await this.cases.findByCaseNumber(sourceCaseNumber)
      : await this.cases.findActiveBanByUserId(userId);
    if (sourceCaseNumber && (!activeCase || activeCase.roblox_user_id !== userId)) {
      throw new NotFoundError('No active case was found for this user.');
    }

    const currentRestriction = await this.restrictions.get(userId);
    if (!currentRestriction?.gameJoinRestriction?.active) {
      if (activeCase) {
        await this.cases.revoke(activeCase.case_number, {
          revokedBy: moderator.discordId,
          revokeReason: reason,
          metadata: { restriction: 'already_inactive' },
        });
      }
      const now = new Date();
      const requestId = createRequestId();
      const caseNumber = await this.cases.nextCaseNumber();
      const idempotentCase = await this.cases.create({
        caseNumber,
        requestId,
        actionType: ACTION_TYPES.UNBAN,
        status: CASE_STATUSES.COMPLETED,
        robloxUserId: userId,
        robloxUsername: user.username,
        robloxDisplayName: user.display_name ?? user.displayName,
        moderatorDiscordId: moderator.discordId,
        moderatorTag: moderator.displayName,
        reason,
        durationSeconds: null,
        isPermanent: false,
        createdAt: now.toISOString(),
        startsAt: now.toISOString(),
        metadata: {
          restriction: 'already_inactive',
          sourceCaseNumber: activeCase?.case_number ?? sourceCaseNumber,
        },
      });
      const result = {
        case: idempotentCase,
        requestId,
        idempotent: true,
        warning: null,
      };
      await this.logCommand({
        requestId,
        commandName: 'unban',
        moderator,
        userId,
        payload: { reason, sourceCaseNumber },
        result,
        success: true,
      });
      return result;
    }

    const now = new Date();
    const requestId = createRequestId();
    const caseNumber = await this.cases.nextCaseNumber();
    await this.cases.create({
      caseNumber,
      requestId,
      actionType: ACTION_TYPES.UNBAN,
      status: CASE_STATUSES.PENDING,
      robloxUserId: userId,
      robloxUsername: user.username,
      robloxDisplayName: user.display_name ?? user.displayName,
      moderatorDiscordId: moderator.discordId,
      moderatorTag: moderator.displayName,
      reason,
      durationSeconds: null,
      isPermanent: false,
      createdAt: now.toISOString(),
      startsAt: now.toISOString(),
      metadata: { restriction: 'pending', messaging: 'pending', sourceCaseNumber },
    });

    try {
      const restriction = await this.restrictions.remove(userId, {
        idempotencyKey: requestId,
        firstSent: now.toISOString(),
      });
      if (activeCase) {
        await this.cases.revoke(activeCase.case_number, {
          revokedBy: moderator.discordId,
          revokeReason: reason,
          metadata: { unbanCaseNumber: caseNumber, restriction: 'removed' },
        });
      }
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.COMPLETED, {
        restriction: 'removed',
      });

      let messaging;
      let warning = null;
      try {
        messaging = await this.messaging.publish({
          action: 'unban-notification',
          targetUserId: userId,
          reason,
          moderator,
          caseNumber,
          requestId,
        });
        await this.cases.updateStatus(caseNumber, CASE_STATUSES.COMPLETED, {
          messaging: 'published',
        });
      } catch (error) {
        warning = 'The unban was confirmed, but its real-time notification failed.';
        await this.cases.updateStatus(caseNumber, CASE_STATUSES.COMPLETED, {
          messaging: 'failed',
          messagingError: error.code ?? 'UNKNOWN',
        });
      }

      const result = {
        case: await this.cases.findByCaseNumber(caseNumber),
        requestId,
        restriction,
        messaging,
        warning,
      };
      await this.logCommand({
        requestId,
        commandName: 'unban',
        moderator,
        userId,
        payload: { reason, sourceCaseNumber },
        result,
        success: true,
      });
      return result;
    } catch (error) {
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.FAILED, {
        restriction: 'still_active',
        errorCode: error.code ?? 'UNKNOWN',
      });
      await this.logCommand({
        requestId,
        commandName: 'unban',
        moderator,
        userId,
        payload: { reason, sourceCaseNumber },
        result: { caseNumber },
        success: false,
        errorCode: error.code,
      });
      throw error;
    }
  }

  async kick({ user, moderator, reason }) {
    const now = new Date();
    const requestId = createRequestId();
    const caseNumber = await this.cases.nextCaseNumber();
    const userId = String(user.roblox_user_id ?? user.id);
    await this.cases.create({
      caseNumber,
      requestId,
      actionType: ACTION_TYPES.KICK,
      status: CASE_STATUSES.PENDING,
      robloxUserId: userId,
      robloxUsername: user.username,
      robloxDisplayName: user.display_name ?? user.displayName,
      moderatorDiscordId: moderator.discordId,
      moderatorTag: moderator.displayName,
      reason,
      durationSeconds: null,
      isPermanent: false,
      createdAt: now.toISOString(),
      startsAt: now.toISOString(),
      metadata: { delivery: 'pending' },
    });

    try {
      const messaging = await this.messaging.publish({
        action: 'kick',
        targetUserId: userId,
        reason,
        moderator,
        caseNumber,
        requestId,
      });
      const moderationCase = await this.cases.updateStatus(caseNumber, CASE_STATUSES.COMPLETED, {
        delivery: 'accepted_best_effort',
      });
      const result = {
        case: moderationCase,
        requestId,
        messaging,
        warning: 'Roblox Messaging Service confirms publication, not delivery to a game server.',
      };
      await this.logCommand({
        requestId,
        commandName: 'kick',
        moderator,
        userId,
        payload: { reason },
        result,
        success: true,
      });
      return result;
    } catch (error) {
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.FAILED, {
        delivery: 'failed',
        errorCode: error.code ?? 'UNKNOWN',
      });
      await this.logCommand({
        requestId,
        commandName: 'kick',
        moderator,
        userId,
        payload: { reason },
        result: { caseNumber },
        success: false,
        errorCode: error.code,
      });
      throw error;
    }
  }

  async editBan({ caseNumber, moderator, reason, internalNote, duration, excludeAltAccounts }) {
    const moderationCase = await this.cases.findByCaseNumber(caseNumber);
    if (
      !moderationCase ||
      moderationCase.action_type !== ACTION_TYPES.BAN ||
      moderationCase.status !== CASE_STATUSES.ACTIVE
    ) {
      throw new NotFoundError('Active ban not found.');
    }

    const requestId = createRequestId();
    const now = new Date();
    const restriction = await this.restrictions.apply(
      {
        userId: moderationCase.roblox_user_id,
        duration: duration.robloxDuration,
        displayReason: reason,
        privateReason: internalNote || reason,
        excludeAltAccounts,
      },
      { idempotencyKey: requestId, firstSent: now.toISOString() },
    );
    const expiresAt = duration.isPermanent
      ? null
      : new Date(now.getTime() + duration.milliseconds).toISOString();
    const updated = await this.cases.updateDetails(caseNumber, {
      reason,
      internalNote,
      expiresAt,
      durationSeconds: duration.seconds,
      isPermanent: duration.isPermanent,
    });
    let messaging;
    let warning = null;
    try {
      messaging = await this.messaging.publish({
        action: 'ban-notification',
        targetUserId: moderationCase.roblox_user_id,
        reason,
        moderator,
        caseNumber,
        requestId,
      });
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.ACTIVE, {
        messaging: 'published_after_edit',
      });
    } catch (error) {
      warning = 'The restriction was updated, but the real-time notification failed.';
      await this.cases.updateStatus(caseNumber, CASE_STATUSES.ACTIVE, {
        messaging: 'failed_after_edit',
        messagingError: error.code ?? 'UNKNOWN',
      });
    }
    const finalCase = await this.cases.findByCaseNumber(caseNumber);
    await this.logCommand({
      requestId,
      commandName: 'sanction-edit',
      moderator,
      userId: moderationCase.roblox_user_id,
      payload: { caseNumber, reason, duration: duration.input, excludeAltAccounts },
      result: { case: finalCase, restriction, messaging, warning },
      success: true,
    });
    return {
      case: finalCase,
      requestId,
      restriction,
      messaging,
      warning,
      previousCase: updated,
    };
  }

  async logCommand({
    requestId,
    commandName,
    moderator,
    userId,
    payload,
    result,
    success,
    errorCode,
  }) {
    await this.commandLogs.upsert({
      requestId,
      commandName,
      executorDiscordId: moderator.discordId,
      robloxUserId: userId,
      payload,
      result: this.summarizeResult(result),
      success,
      errorCode,
    });
  }

  summarizeResult(result) {
    return {
      caseNumber: result?.case?.case_number ?? result?.caseNumber,
      status: result?.case?.status,
      warning: result?.warning,
      messagingAccepted: result?.messaging?.accepted,
      restrictionActive: result?.restriction?.gameJoinRestriction?.active,
    };
  }
}
