import assert from 'node:assert/strict';
import test from 'node:test';

import { SchedulerService } from '../src/services/schedulerService.js';
import { baseCase, createTestRepositories } from './helpers.js';

test('an expired temporary sanction is reconciled after startup', async () => {
  const repositories = await createTestRepositories();
  await repositories.cases.create(
    baseCase({
      expiresAt: new Date(Date.now() - 1000).toISOString(),
    }),
  );
  const scheduler = new SchedulerService({
    casesRepository: repositories.cases,
    restrictionService: { get: async () => ({ gameJoinRestriction: { active: false } }) },
    intervalMs: 60_000,
  });
  await scheduler.tick();
  assert.equal((await repositories.cases.findByCaseNumber('RBX-000001')).status, 'expired');
  await repositories.database.close();
});
