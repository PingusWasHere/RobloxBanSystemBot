import { REST, Routes } from 'discord.js';

import { commands } from './commands/index.js';
import { loadConfig } from './config/env.js';

const config = loadConfig();
const rest = new REST({ version: '10' }).setToken(config.discord.token);
const body = commands.map((command) => command.data.toJSON());

await rest.put(Routes.applicationGuildCommands(config.discord.clientId, config.discord.guildId), {
  body,
});
console.log(`${body.length} commands deployed to guild ${config.discord.guildId}.`);
