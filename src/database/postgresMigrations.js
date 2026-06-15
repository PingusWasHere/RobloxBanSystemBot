export const postgresMigrations = [
  {
    version: 1,
    name: 'initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL
      );

      CREATE TABLE IF NOT EXISTS case_sequences (
        name TEXT PRIMARY KEY,
        value BIGINT NOT NULL CHECK (value >= 0)
      );

      INSERT INTO case_sequences (name, value)
      VALUES ('moderation_case', 0)
      ON CONFLICT (name) DO NOTHING;

      CREATE TABLE IF NOT EXISTS cases (
        id BIGSERIAL PRIMARY KEY,
        case_number TEXT NOT NULL UNIQUE,
        request_id TEXT NOT NULL UNIQUE,
        action_type TEXT NOT NULL CHECK (action_type IN ('ban', 'kick', 'unban')),
        status TEXT NOT NULL CHECK (
          status IN ('pending', 'active', 'expired', 'revoked', 'failed', 'completed')
        ),
        roblox_user_id TEXT NOT NULL,
        roblox_username TEXT NOT NULL,
        roblox_display_name TEXT NOT NULL,
        moderator_discord_id TEXT NOT NULL,
        moderator_tag TEXT NOT NULL,
        reason TEXT NOT NULL,
        internal_note TEXT,
        duration_seconds BIGINT,
        is_permanent BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL,
        starts_at TIMESTAMPTZ NOT NULL,
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        revoked_by TEXT,
        revoke_reason TEXT,
        roblox_restriction_id TEXT,
        metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb
      );

      CREATE TABLE IF NOT EXISTS command_logs (
        id BIGSERIAL PRIMARY KEY,
        request_id TEXT NOT NULL UNIQUE,
        command_name TEXT NOT NULL,
        executor_discord_id TEXT NOT NULL,
        roblox_user_id TEXT,
        payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        result_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        success BOOLEAN NOT NULL DEFAULT FALSE,
        error_code TEXT,
        created_at TIMESTAMPTZ NOT NULL
      );

      CREATE TABLE IF NOT EXISTS roblox_users (
        roblox_user_id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        display_name TEXT NOT NULL,
        avatar_url TEXT,
        created_at TIMESTAMPTZ,
        last_checked_at TIMESTAMPTZ NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_cases_user_created
        ON cases (roblox_user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_cases_status_expiry
        ON cases (status, expires_at);
      CREATE INDEX IF NOT EXISTS idx_cases_moderator
        ON cases (moderator_discord_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_command_logs_user
        ON command_logs (roblox_user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_command_logs_created
        ON command_logs (created_at DESC);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_ban_per_user
        ON cases (roblox_user_id)
        WHERE action_type = 'ban' AND status IN ('pending', 'active');
    `,
  },
];
