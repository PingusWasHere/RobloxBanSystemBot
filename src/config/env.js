import path from 'node:path';
import { fileURLToPath } from 'node:url';

import dotenv from 'dotenv';
import ms from 'ms';
import { z } from 'zod';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  return String(value).trim().toLowerCase() === 'true';
}

export function parseIdList(value) {
  if (!value) return [];
  return [
    ...new Set(
      String(value)
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    ),
  ];
}

function positiveInteger(defaultValue, min = 1, max = Number.MAX_SAFE_INTEGER) {
  return z.coerce.number().int().min(min).max(max).default(defaultValue);
}

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DISCORD_TOKEN: z.string().trim().min(1),
  DISCORD_CLIENT_ID: z.string().trim().regex(/^\d+$/),
  DISCORD_GUILD_ID: z.string().trim().regex(/^\d+$/),
  DISCORD_ADMIN_ROLE_IDS: z.string().optional().default(''),
  DISCORD_MODERATOR_ROLE_IDS: z.string().optional().default(''),
  DISCORD_BAN_ROLE_IDS: z.string().optional().default(''),
  DISCORD_KICK_ROLE_IDS: z.string().optional().default(''),
  DISCORD_UNBAN_ROLE_IDS: z.string().optional().default(''),
  DISCORD_VIEW_CASES_ROLE_IDS: z.string().optional().default(''),
  DISCORD_LOG_CHANNEL_ID: z.string().trim().regex(/^\d+$/),
  DISCORD_ERROR_CHANNEL_ID: z.string().trim().regex(/^\d+$/),
  ALLOW_DISCORD_ADMINISTRATORS: z.preprocess(parseBoolean, z.boolean()).default(true),
  ROBLOX_OPEN_CLOUD_API_KEY: z.string().trim().min(1),
  ROBLOX_UNIVERSE_ID: z.string().trim().regex(/^\d+$/),
  ROBLOX_PLACE_ID: z.string().trim().regex(/^\d+$/),
  ROBLOX_MESSAGING_TOPIC: z.string().trim().min(1).max(80).default('discord_admin_commands'),
  ROBLOX_COMMAND_SECRET: z.string().min(32),
  DATABASE_PROVIDER: z.enum(['json', 'postgres']).default('json'),
  DATABASE_PATH: z.string().trim().min(1).default('./data/database.json'),
  DATABASE_URL: z.string().trim().optional().default(''),
  DATABASE_SCHEMA: z
    .string()
    .trim()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .default('roblox_discord_admin'),
  DATABASE_SSL_MODE: z.enum(['disable', 'require']).default('require'),
  DATABASE_POOL_MAX: positiveInteger(10, 1, 50),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DEFAULT_BAN_REASON: z.string().trim().min(1).max(400).default('No reason provided'),
  DEFAULT_KICK_REASON: z.string().trim().min(1).max(400).default('No reason provided'),
  MAX_TEMP_BAN_DURATION: z.string().trim().default('365d'),
  COMMAND_COOLDOWN_SECONDS: positiveInteger(3, 0, 3600),
  GLOBAL_SENSITIVE_COOLDOWN_MS: positiveInteger(750, 0, 60_000),
  CONFIRM_DANGEROUS_ACTIONS: z.preprocess(parseBoolean, z.boolean()).default(true),
  CONFIRMATION_TIMEOUT_SECONDS: positiveInteger(60, 10, 900),
  SCHEDULER_INTERVAL_SECONDS: positiveInteger(60, 10, 3600),
  ROBLOX_HTTP_TIMEOUT_MS: positiveInteger(10_000, 1000, 60_000),
  ROBLOX_HTTP_MAX_RETRIES: positiveInteger(3, 0, 5),
  PROTECTED_ROBLOX_USER_IDS: z.string().optional().default(''),
});

function formatZodError(error) {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'configuration'}: ${issue.message}`)
    .join('\n');
}

export function loadConfig(source = process.env, { loadDotEnv = source === process.env } = {}) {
  if (loadDotEnv) dotenv.config({ path: path.join(projectRoot, '.env'), quiet: true });

  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${formatZodError(result.error)}`);
  }

  const raw = result.data;
  const maxTempBanMs = ms(raw.MAX_TEMP_BAN_DURATION);
  if (!Number.isFinite(maxTempBanMs) || maxTempBanMs < 1000) {
    throw new Error('Invalid configuration:\nMAX_TEMP_BAN_DURATION: invalid duration');
  }
  if (raw.DATABASE_PROVIDER === 'postgres' && !raw.DATABASE_URL) {
    throw new Error(
      'Invalid configuration:\nDATABASE_URL is required when DATABASE_PROVIDER=postgres',
    );
  }

  return Object.freeze({
    nodeEnv: raw.NODE_ENV,
    discord: Object.freeze({
      token: raw.DISCORD_TOKEN,
      clientId: raw.DISCORD_CLIENT_ID,
      guildId: raw.DISCORD_GUILD_ID,
      logChannelId: raw.DISCORD_LOG_CHANNEL_ID,
      errorChannelId: raw.DISCORD_ERROR_CHANNEL_ID,
      allowAdministrators: raw.ALLOW_DISCORD_ADMINISTRATORS,
      roles: Object.freeze({
        admin: parseIdList(raw.DISCORD_ADMIN_ROLE_IDS),
        moderator: parseIdList(raw.DISCORD_MODERATOR_ROLE_IDS),
        ban: parseIdList(raw.DISCORD_BAN_ROLE_IDS),
        kick: parseIdList(raw.DISCORD_KICK_ROLE_IDS),
        unban: parseIdList(raw.DISCORD_UNBAN_ROLE_IDS),
        view: parseIdList(raw.DISCORD_VIEW_CASES_ROLE_IDS),
      }),
    }),
    roblox: Object.freeze({
      apiKey: raw.ROBLOX_OPEN_CLOUD_API_KEY,
      universeId: raw.ROBLOX_UNIVERSE_ID,
      placeId: raw.ROBLOX_PLACE_ID,
      messagingTopic: raw.ROBLOX_MESSAGING_TOPIC,
      commandSecret: raw.ROBLOX_COMMAND_SECRET,
      timeoutMs: raw.ROBLOX_HTTP_TIMEOUT_MS,
      maxRetries: raw.ROBLOX_HTTP_MAX_RETRIES,
    }),
    database: Object.freeze({
      provider: raw.DATABASE_PROVIDER,
      localPath:
        raw.DATABASE_PATH === ':memory:'
          ? ':memory:'
          : path.resolve(projectRoot, raw.DATABASE_PATH),
      url: raw.DATABASE_URL,
      schema: raw.DATABASE_SCHEMA,
      sslMode: raw.DATABASE_SSL_MODE,
      poolMax: raw.DATABASE_POOL_MAX,
    }),
    logLevel: raw.LOG_LEVEL,
    defaults: Object.freeze({
      banReason: raw.DEFAULT_BAN_REASON,
      kickReason: raw.DEFAULT_KICK_REASON,
    }),
    moderation: Object.freeze({
      maxTempBanMs,
      commandCooldownMs: raw.COMMAND_COOLDOWN_SECONDS * 1000,
      globalSensitiveCooldownMs: raw.GLOBAL_SENSITIVE_COOLDOWN_MS,
      confirmDangerousActions: raw.CONFIRM_DANGEROUS_ACTIONS,
      confirmationTimeoutMs: raw.CONFIRMATION_TIMEOUT_SECONDS * 1000,
      schedulerIntervalMs: raw.SCHEDULER_INTERVAL_SECONDS * 1000,
      protectedRobloxUserIds: new Set(parseIdList(raw.PROTECTED_ROBLOX_USER_IDS)),
    }),
  });
}

export { projectRoot };
