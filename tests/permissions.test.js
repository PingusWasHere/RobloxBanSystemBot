import assert from 'node:assert/strict';
import test from 'node:test';

import { PermissionService } from '../src/services/permissionService.js';

function member(roleIds, administrator = false) {
  return {
    roles: { cache: new Map(roleIds.map((id) => [id, {}])) },
    permissions: { has: () => administrator },
  };
}

const config = {
  discord: {
    guildId: 'guild',
    allowAdministrators: true,
    roles: {
      admin: ['admin'],
      moderator: ['mod'],
      ban: ['ban'],
      kick: ['kick'],
      unban: ['unban'],
      view: ['view'],
    },
  },
};

test('hasCommandPermission enforces command roles and guild scope', () => {
  const service = new PermissionService(config);
  assert.equal(service.hasCommandPermission(member(['ban']), 'ban', 'guild'), true);
  assert.equal(service.hasCommandPermission(member(['ban']), 'unban', 'guild'), false);
  assert.equal(service.hasCommandPermission(member(['ban']), 'ban', 'other'), false);
  assert.equal(service.hasCommandPermission(member([], true), 'unban', 'guild'), true);
});
