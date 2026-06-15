import { JsonDatabase } from '../src/database/jsonDatabase.js';
import { CasesRepository } from '../src/database/repositories/casesRepository.js';
import { CommandLogsRepository } from '../src/database/repositories/commandLogsRepository.js';
import { UsersRepository } from '../src/database/repositories/usersRepository.js';

export async function createTestRepositories(filename = ':memory:') {
  const database = await new JsonDatabase(filename).initialize();
  return {
    database,
    cases: new CasesRepository(database),
    commandLogs: new CommandLogsRepository(database),
    users: new UsersRepository(database),
  };
}

export function baseCase(overrides = {}) {
  const now = new Date().toISOString();
  return {
    caseNumber: 'RBX-000001',
    requestId: '00000000-0000-4000-8000-000000000001',
    actionType: 'ban',
    status: 'active',
    robloxUserId: '156',
    robloxUsername: 'builderman',
    robloxDisplayName: 'Builderman',
    moderatorDiscordId: '100',
    moderatorTag: 'Moderator',
    reason: 'Test',
    durationSeconds: 3600,
    isPermanent: false,
    createdAt: now,
    startsAt: now,
    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    metadata: {},
    ...overrides,
  };
}
