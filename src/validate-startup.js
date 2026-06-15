import { createApplication } from './application.js';
import { loadConfig } from './config/env.js';

const fakeConfig = loadConfig(
  {
    NODE_ENV: 'test',
    DISCORD_TOKEN: 'fake.discord.token',
    DISCORD_CLIENT_ID: '100000000000000001',
    DISCORD_GUILD_ID: '100000000000000002',
    DISCORD_LOG_CHANNEL_ID: '100000000000000003',
    DISCORD_ERROR_CHANNEL_ID: '100000000000000004',
    ROBLOX_OPEN_CLOUD_API_KEY: 'fake-open-cloud-key',
    ROBLOX_UNIVERSE_ID: '123456',
    ROBLOX_PLACE_ID: '654321',
    ROBLOX_COMMAND_SECRET: '0123456789abcdef0123456789abcdef',
    DATABASE_PATH: ':memory:',
  },
  { loadDotEnv: false },
);

const application = await createApplication(fakeConfig, { databasePath: ':memory:' });
if (!(await application.context.database.healthCheck())) {
  throw new Error('The local JSON database is unavailable.');
}
for (const command of application.context.commands.values()) command.data.toJSON();
await application.stop();
console.log('Configuration, database, services, and commands loaded without external connections.');
