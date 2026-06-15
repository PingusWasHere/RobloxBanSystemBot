import { CASE_STATUSES } from '../config/constants.js';
import { createRequestId } from '../utils/security.js';

export class SchedulerService {
  constructor({ casesRepository, restrictionService, intervalMs, logger }) {
    this.cases = casesRepository;
    this.restrictions = restrictionService;
    this.intervalMs = intervalMs;
    this.logger = logger;
    this.timer = null;
    this.running = false;
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
    this.timer.unref?.();
    void this.tick();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      const expired = await this.cases.listExpiredActive(new Date().toISOString());
      for (const moderationCase of expired) {
        try {
          const current = await this.restrictions.get(moderationCase.roblox_user_id);
          if (current?.gameJoinRestriction?.active) {
            await this.restrictions.remove(moderationCase.roblox_user_id, {
              idempotencyKey: createRequestId(),
            });
          }
          await this.cases.updateStatus(moderationCase.case_number, CASE_STATUSES.EXPIRED, {
            restriction: 'inactive_after_expiry',
          });
        } catch (error) {
          await this.cases.updateStatus(moderationCase.case_number, CASE_STATUSES.ACTIVE, {
            expiryReconciliation: 'failed',
            expiryErrorCode: error.code ?? 'UNKNOWN',
          });
          this.logger?.error(
            { error, caseNumber: moderationCase.case_number },
            'Failed to reconcile an expired sanction',
          );
        }
      }
    } finally {
      this.running = false;
    }
  }
}
