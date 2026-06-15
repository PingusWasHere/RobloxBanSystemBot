import assert from 'node:assert/strict';
import test from 'node:test';

import { ModerationService } from '../src/services/moderationService.js';
import { parseDuration } from '../src/utils/duration.js';
import { createTestRepositories } from './helpers.js';

function createService(repositories, restrictionService) {
  return new ModerationService({
    casesRepository: repositories.cases,
    commandLogsRepository: repositories.commandLogs,
    restrictionService,
    messagingService: {
      publish: async ({ requestId }) => ({
        requestId,
        accepted: true,
        delivery: 'best-effort',
      }),
    },
  });
}

const user = {
  roblox_user_id: '156',
  username: 'builderman',
  display_name: 'Builderman',
};
const moderator = { discordId: '100', displayName: 'Moderator' };

test('a repeated ban returns the active case without a second Roblox request', async () => {
  const repositories = await createTestRepositories();
  let applyCalls = 0;
  const service = createService(repositories, {
    apply: async ({ userId }) => {
      applyCalls += 1;
      return {
        path: `universes/1/user-restrictions/${userId}`,
        gameJoinRestriction: { active: true },
      };
    },
  });
  const input = {
    user,
    moderator,
    reason: 'Test',
    duration: parseDuration('1h'),
  };
  const first = await service.ban(input);
  const second = await service.ban(input);
  assert.equal(first.case.status, 'active');
  assert.equal(second.idempotent, true);
  assert.equal(applyCalls, 1);
  await repositories.database.close();
});

test('an already-applied unban is idempotent', async () => {
  const repositories = await createTestRepositories();
  let removeCalls = 0;
  const service = createService(repositories, {
    get: async () => ({ gameJoinRestriction: { active: false } }),
    remove: async () => {
      removeCalls += 1;
    },
  });
  const result = await service.unban({ user, moderator, reason: 'Test' });
  assert.equal(result.idempotent, true);
  assert.equal(result.case.action_type, 'unban');
  assert.equal(result.case.status, 'completed');
  assert.equal(removeCalls, 0);
  await repositories.database.close();
});
