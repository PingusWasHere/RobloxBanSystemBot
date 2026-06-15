import assert from 'node:assert/strict';
import test from 'node:test';

import { RobloxUserService } from '../src/services/robloxUserService.js';
import { createTestRepositories } from './helpers.js';

test('resolve handles a user ID and caches the profile locally', async () => {
  const repositories = await createTestRepositories();
  const calls = [];
  const api = {
    async request(url) {
      calls.push(String(url));
      if (String(url).includes('avatar-headshot')) {
        return { data: [{ imageUrl: 'https://example.test/avatar.png' }] };
      }
      return {
        id: 156,
        name: 'builderman',
        displayName: 'Builderman',
        created: '2006-02-27T00:00:00Z',
      };
    },
  };
  const service = new RobloxUserService({ api, usersRepository: repositories.users });
  const user = await service.resolve('156');
  assert.equal(user.roblox_user_id, '156');
  assert.equal(user.avatar_url, 'https://example.test/avatar.png');
  assert.equal(calls.length, 2);
  await repositories.database.close();
});

test('resolve uses the official username lookup before fetching the profile', async () => {
  const repositories = await createTestRepositories();
  const api = {
    async request(url) {
      const value = String(url);
      if (value.endsWith('/v1/usernames/users')) return { data: [{ id: 156 }] };
      if (value.includes('avatar-headshot')) return { data: [] };
      return { id: 156, name: 'builderman', displayName: 'Builderman' };
    },
  };
  const service = new RobloxUserService({ api, usersRepository: repositories.users });
  const user = await service.resolve('builderman');
  assert.equal(user.username, 'builderman');
  await repositories.database.close();
});
