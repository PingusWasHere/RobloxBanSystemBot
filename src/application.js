import { Client, GatewayIntentBits } from 'discord.js';

import { commandsByName } from './commands/index.js';
import { createDatabase } from './database/createDatabase.js';
import { CasesRepository } from './database/repositories/casesRepository.js';
import { CommandLogsRepository } from './database/repositories/commandLogsRepository.js';
import { UsersRepository } from './database/repositories/usersRepository.js';
import { registerClientReady } from './events/clientReady.js';
import { registerInteractionCreate } from './events/interactionCreate.js';
import { AuditService } from './services/auditService.js';
import { CooldownService } from './services/cooldownService.js';
import { MessagingService } from './services/messagingService.js';
import { ModerationService } from './services/moderationService.js';
import { PendingActionService } from './services/pendingActionService.js';
import { PermissionService } from './services/permissionService.js';
import { RestrictionService } from './services/restrictionService.js';
import { RobloxApiService } from './services/robloxApiService.js';
import { RobloxUserService } from './services/robloxUserService.js';
import { SchedulerService } from './services/schedulerService.js';
import { ViewStateService } from './services/viewStateService.js';
import { createLogger } from './utils/logger.js';

export async function createApplication(config, { databasePath, fetchImpl } = {}) {
  const logger = createLogger(config.logLevel);
  const database = await createDatabase(config.database, { localPath: databasePath });
  const repositories = {
    cases: new CasesRepository(database),
    users: new UsersRepository(database),
    commandLogs: new CommandLogsRepository(database),
  };
  const robloxApi = new RobloxApiService({
    apiKey: config.roblox.apiKey,
    timeoutMs: config.roblox.timeoutMs,
    maxRetries: config.roblox.maxRetries,
    fetchImpl,
    logger,
  });
  const robloxUsers = new RobloxUserService({
    api: robloxApi,
    usersRepository: repositories.users,
  });
  const restrictionService = new RestrictionService({
    api: robloxApi,
    universeId: config.roblox.universeId,
  });
  const messagingService = new MessagingService({
    api: robloxApi,
    universeId: config.roblox.universeId,
    topic: config.roblox.messagingTopic,
    commandSecret: config.roblox.commandSecret,
  });
  const moderation = new ModerationService({
    casesRepository: repositories.cases,
    commandLogsRepository: repositories.commandLogs,
    restrictionService,
    messagingService,
    logger,
  });
  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  const context = {
    client,
    commands: commandsByName,
    config,
    database,
    logger,
    repositories,
    robloxApi,
    robloxUsers,
    restrictions: restrictionService,
    messaging: messagingService,
    moderation,
    permissions: new PermissionService(config),
    cooldowns: new CooldownService({
      userCooldownMs: config.moderation.commandCooldownMs,
      globalSensitiveCooldownMs: config.moderation.globalSensitiveCooldownMs,
    }),
    pendingActions: new PendingActionService(config.moderation.confirmationTimeoutMs),
    viewStates: new ViewStateService(),
  };
  context.scheduler = new SchedulerService({
    casesRepository: repositories.cases,
    restrictionService,
    intervalMs: config.moderation.schedulerIntervalMs,
    logger,
  });
  context.audit = new AuditService({
    client,
    config,
    commandLogsRepository: repositories.commandLogs,
    logger,
  });
  registerClientReady(client, context);
  registerInteractionCreate(client, context);

  return {
    context,
    async start() {
      await client.login(config.discord.token);
    },
    async stop() {
      context.scheduler.stop();
      client.destroy();
      await database.close();
    },
  };
}
