import { JsonDatabase } from './jsonDatabase.js';
import { PostgresDatabase } from './postgresDatabase.js';

export async function createDatabase(config, { localPath } = {}) {
  if (config.provider === 'postgres') {
    return new PostgresDatabase({
      url: config.url,
      schema: config.schema,
      sslMode: config.sslMode,
      poolMax: config.poolMax,
    }).initialize();
  }

  return new JsonDatabase(localPath ?? config.localPath).initialize();
}
