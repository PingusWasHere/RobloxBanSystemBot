import pg from 'pg';

import { postgresMigrations } from './postgresMigrations.js';

const { Pool } = pg;

function quoteIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

export class PostgresDatabase {
  constructor({ url, schema, sslMode = 'require', poolMax = 10 }) {
    this.provider = 'postgres';
    this.schema = schema;
    this.quotedSchema = quoteIdentifier(schema);
    this.pool = new Pool({
      connectionString: url,
      max: poolMax,
      ssl: sslMode === 'require' ? { rejectUnauthorized: false } : false,
      options: `-c search_path=${schema},public`,
    });
  }

  async initialize() {
    await this.pool.query(`CREATE SCHEMA IF NOT EXISTS ${this.quotedSchema}`);
    await this.pool.query(`SET search_path TO ${this.quotedSchema}, public`);
    await this.migrate();
    return this;
  }

  async migrate() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL
      )
    `);
    const applied = await this.pool.query('SELECT version FROM schema_migrations');
    const appliedVersions = new Set(applied.rows.map((row) => row.version));

    for (const migration of postgresMigrations) {
      if (appliedVersions.has(migration.version)) continue;
      await this.transaction(async (client) => {
        await client.query(migration.sql);
        await client.query(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES ($1, $2, $3)',
          [migration.version, migration.name, new Date()],
        );
      });
    }
  }

  async transaction(callback) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async healthCheck() {
    const result = await this.pool.query('SELECT 1 AS ok');
    return result.rows[0]?.ok === 1;
  }

  async close() {
    await this.pool.end();
  }
}
