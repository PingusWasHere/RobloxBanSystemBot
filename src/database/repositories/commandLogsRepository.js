function normalizeDate(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function parseLog(row) {
  if (!row) return null;
  return {
    ...row,
    created_at: normalizeDate(row.created_at),
    success: Boolean(row.success),
    payload:
      typeof row.payload_json === 'string'
        ? JSON.parse(row.payload_json)
        : structuredClone(row.payload_json ?? {}),
    result:
      typeof row.result_json === 'string'
        ? JSON.parse(row.result_json)
        : structuredClone(row.result_json ?? {}),
  };
}

export class CommandLogsRepository {
  constructor(database) {
    this.database = database;
  }

  async upsert(log) {
    const values = {
      request_id: log.requestId,
      command_name: log.commandName,
      executor_discord_id: String(log.executorDiscordId),
      roblox_user_id: log.robloxUserId ? String(log.robloxUserId) : null,
      payload_json: structuredClone(log.payload ?? {}),
      result_json: structuredClone(log.result ?? {}),
      success: Boolean(log.success),
      error_code: log.errorCode ?? null,
      created_at: log.createdAt ?? new Date().toISOString(),
    };

    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const existing = data.commandLogs.find((row) => row.request_id === values.request_id);
        if (existing) {
          existing.result_json = values.result_json;
          existing.success = values.success;
          existing.error_code = values.error_code;
          return parseLog(existing);
        }
        data.sequences.commandLogId += 1;
        const row = { id: data.sequences.commandLogId, ...values };
        data.commandLogs.push(row);
        return parseLog(row);
      });
    }

    const result = await this.database.pool.query(
      `INSERT INTO command_logs (
        request_id, command_name, executor_discord_id, roblox_user_id,
        payload_json, result_json, success, error_code, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (request_id) DO UPDATE SET
        result_json = EXCLUDED.result_json,
        success = EXCLUDED.success,
        error_code = EXCLUDED.error_code
      RETURNING *`,
      [
        values.request_id,
        values.command_name,
        values.executor_discord_id,
        values.roblox_user_id,
        values.payload_json,
        values.result_json,
        values.success,
        values.error_code,
        values.created_at,
      ],
    );
    return parseLog(result.rows[0]);
  }

  async findByRequestId(requestId) {
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        parseLog(data.commandLogs.find((row) => row.request_id === requestId)),
      );
    }
    const result = await this.database.pool.query(
      'SELECT * FROM command_logs WHERE request_id = $1',
      [requestId],
    );
    return parseLog(result.rows[0]);
  }

  async listByUserId(userId, limit = 25) {
    const normalizedUserId = String(userId);
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        data.commandLogs
          .filter((row) => row.roblox_user_id === normalizedUserId)
          .sort((left, right) => right.created_at.localeCompare(left.created_at))
          .slice(0, limit)
          .map(parseLog),
      );
    }
    const result = await this.database.pool.query(
      `SELECT * FROM command_logs WHERE roblox_user_id = $1
       ORDER BY created_at DESC LIMIT $2`,
      [normalizedUserId, limit],
    );
    return result.rows.map(parseLog);
  }

  async countSince(isoDate) {
    if (this.database.provider === 'json') {
      return this.database.read(
        (data) => data.commandLogs.filter((row) => row.created_at >= isoDate).length,
      );
    }
    const result = await this.database.pool.query(
      'SELECT COUNT(*)::integer AS count FROM command_logs WHERE created_at >= $1',
      [isoDate],
    );
    return result.rows[0].count;
  }
}
