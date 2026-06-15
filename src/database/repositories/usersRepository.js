function normalizeUser(row) {
  if (!row) return null;
  return {
    ...row,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
    last_checked_at:
      row.last_checked_at instanceof Date ? row.last_checked_at.toISOString() : row.last_checked_at,
  };
}

export class UsersRepository {
  constructor(database) {
    this.database = database;
  }

  async upsert(user) {
    const values = {
      roblox_user_id: String(user.id),
      username: user.username,
      display_name: user.displayName,
      avatar_url: user.avatarUrl ?? null,
      created_at: user.createdAt ?? null,
      last_checked_at: new Date().toISOString(),
    };

    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const current = data.robloxUsers[values.roblox_user_id];
        data.robloxUsers[values.roblox_user_id] = {
          ...current,
          ...values,
          created_at: values.created_at ?? current?.created_at ?? null,
        };
        return normalizeUser(data.robloxUsers[values.roblox_user_id]);
      });
    }

    const result = await this.database.pool.query(
      `INSERT INTO roblox_users (
        roblox_user_id, username, display_name, avatar_url, created_at, last_checked_at
      ) VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (roblox_user_id) DO UPDATE SET
        username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        avatar_url = EXCLUDED.avatar_url,
        created_at = COALESCE(EXCLUDED.created_at, roblox_users.created_at),
        last_checked_at = EXCLUDED.last_checked_at
      RETURNING *`,
      [
        values.roblox_user_id,
        values.username,
        values.display_name,
        values.avatar_url,
        values.created_at,
        values.last_checked_at,
      ],
    );
    return normalizeUser(result.rows[0]);
  }

  async findById(userId) {
    const normalizedUserId = String(userId);
    if (this.database.provider === 'json') {
      return this.database.read((data) => normalizeUser(data.robloxUsers[normalizedUserId]));
    }
    const result = await this.database.pool.query(
      'SELECT * FROM roblox_users WHERE roblox_user_id = $1',
      [normalizedUserId],
    );
    return normalizeUser(result.rows[0]);
  }
}
