import assert from 'node:assert/strict';
import test from 'node:test';

import { loadConfig, parseIdList } from '../src/config/env.js';

const required = {
  NODE_ENV: 'test',
  DISCORD_TOKEN: 'token',
  DISCORD_CLIENT_ID: '100',
  DISCORD_GUILD_ID: '101',
  DISCORD_LOG_CHANNEL_ID: '102',
  DISCORD_ERROR_CHANNEL_ID: '103',
  ROBLOX_OPEN_CLOUD_API_KEY: 'key',
  ROBLOX_UNIVERSE_ID: '104',
  ROBLOX_PLACE_ID: '105',
  ROBLOX_COMMAND_SECRET: '0123456789abcdef0123456789abcdef',
};

test('parseIdList trims, deduplicates, and ignores empty entries', () => {
  assert.deepEqual(parseIdList(' 1,2, 1, ,3 '), ['1', '2', '3']);
});

test('loadConfig converts role lists', () => {
  const config = loadConfig(
    { ...required, DISCORD_BAN_ROLE_IDS: ' 10, 11 ' },
    { loadDotEnv: false },
  );
  assert.deepEqual(config.discord.roles.ban, ['10', '11']);
});

test('loadConfig uses the local JSON database by default', () => {
  const config = loadConfig(required, { loadDotEnv: false });
  assert.equal(config.database.provider, 'json');
  assert.match(config.database.localPath, /data[\\/]database\.json$/);
});

test('loadConfig requires a URL for PostgreSQL storage', () => {
  assert.throws(
    () =>
      loadConfig(
        { ...required, DATABASE_PROVIDER: 'postgres', DATABASE_URL: '' },
        { loadDotEnv: false },
      ),
    /DATABASE_URL is required/,
  );
});

test('loadConfig exposes PostgreSQL connection settings', () => {
  const config = loadConfig(
    {
      ...required,
      DATABASE_PROVIDER: 'postgres',
      DATABASE_URL: 'postgresql://user:password@localhost:5432/moderation',
      DATABASE_SCHEMA: 'pingus_admin',
      DATABASE_SSL_MODE: 'disable',
      DATABASE_POOL_MAX: '5',
    },
    { loadDotEnv: false },
  );

  assert.deepEqual(config.database, {
    provider: 'postgres',
    localPath: config.database.localPath,
    url: 'postgresql://user:password@localhost:5432/moderation',
    schema: 'pingus_admin',
    sslMode: 'disable',
    poolMax: 5,
  });
});

test('loadConfig rejects a command secret that is too short', () => {
  assert.throws(
    () => loadConfig({ ...required, ROBLOX_COMMAND_SECRET: 'short' }, { loadDotEnv: false }),
    /ROBLOX_COMMAND_SECRET/,
  );
});
