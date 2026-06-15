import { CASE_STATUSES } from '../../config/constants.js';
import { ConflictError } from '../../utils/errors.js';

const DATE_FIELDS = ['created_at', 'starts_at', 'expires_at', 'revoked_at'];

function normalizeDate(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : value;
}

function parseCase(row) {
  if (!row) return null;
  const parsed = {
    ...row,
    is_permanent: Boolean(row.is_permanent),
    metadata:
      typeof row.metadata_json === 'string'
        ? JSON.parse(row.metadata_json || '{}')
        : structuredClone(row.metadata_json ?? {}),
  };
  for (const field of DATE_FIELDS) parsed[field] = normalizeDate(row[field]);
  return parsed;
}

function matchesFilters(row, filters) {
  if (filters.status && row.status !== filters.status) return false;
  if (filters.actionType && row.action_type !== filters.actionType) return false;
  if (
    filters.moderatorDiscordId &&
    row.moderator_discord_id !== String(filters.moderatorDiscordId)
  ) {
    return false;
  }
  if (filters.robloxUserId && row.roblox_user_id !== String(filters.robloxUserId)) return false;
  return true;
}

function sortNewestFirst(left, right) {
  return right.created_at.localeCompare(left.created_at);
}

export class CasesRepository {
  constructor(database) {
    this.database = database;
  }

  async nextCaseNumber() {
    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        data.sequences.moderationCase += 1;
        return `RBX-${String(data.sequences.moderationCase).padStart(6, '0')}`;
      });
    }

    return this.database.transaction(async (client) => {
      const result = await client.query(
        `UPDATE case_sequences
         SET value = value + 1
         WHERE name = $1
         RETURNING value`,
        ['moderation_case'],
      );
      return `RBX-${String(result.rows[0].value).padStart(6, '0')}`;
    });
  }

  async create(input) {
    const values = {
      case_number: input.caseNumber,
      request_id: input.requestId,
      action_type: input.actionType,
      status: input.status,
      roblox_user_id: String(input.robloxUserId),
      roblox_username: input.robloxUsername,
      roblox_display_name: input.robloxDisplayName,
      moderator_discord_id: String(input.moderatorDiscordId),
      moderator_tag: input.moderatorTag,
      reason: input.reason,
      internal_note: input.internalNote ?? null,
      duration_seconds: input.durationSeconds ?? null,
      is_permanent: Boolean(input.isPermanent),
      created_at: input.createdAt,
      starts_at: input.startsAt,
      expires_at: input.expiresAt ?? null,
      revoked_at: null,
      revoked_by: null,
      revoke_reason: null,
      roblox_restriction_id: input.robloxRestrictionId ?? null,
      metadata_json: structuredClone(input.metadata ?? {}),
    };

    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const duplicate =
          data.cases.some(
            (row) => row.case_number === values.case_number || row.request_id === values.request_id,
          ) ||
          data.cases.some(
            (row) =>
              row.roblox_user_id === values.roblox_user_id &&
              row.action_type === 'ban' &&
              ['pending', 'active'].includes(row.status),
          );
        if (duplicate) {
          throw new ConflictError('An active sanction or an identical request already exists.');
        }
        data.sequences.caseId += 1;
        const row = { id: data.sequences.caseId, ...values };
        data.cases.push(row);
        return parseCase(row);
      });
    }

    try {
      const result = await this.database.pool.query(
        `INSERT INTO cases (
          case_number, request_id, action_type, status, roblox_user_id, roblox_username,
          roblox_display_name, moderator_discord_id, moderator_tag, reason, internal_note,
          duration_seconds, is_permanent, created_at, starts_at, expires_at,
          roblox_restriction_id, metadata_json
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
        ) RETURNING *`,
        [
          values.case_number,
          values.request_id,
          values.action_type,
          values.status,
          values.roblox_user_id,
          values.roblox_username,
          values.roblox_display_name,
          values.moderator_discord_id,
          values.moderator_tag,
          values.reason,
          values.internal_note,
          values.duration_seconds,
          values.is_permanent,
          values.created_at,
          values.starts_at,
          values.expires_at,
          values.roblox_restriction_id,
          values.metadata_json,
        ],
      );
      return parseCase(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') {
        throw new ConflictError('An active sanction or an identical request already exists.', {
          postgresConstraint: error.constraint,
        });
      }
      throw error;
    }
  }

  async findByCaseNumber(caseNumber) {
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        parseCase(data.cases.find((row) => row.case_number === caseNumber)),
      );
    }
    const result = await this.database.pool.query('SELECT * FROM cases WHERE case_number = $1', [
      caseNumber,
    ]);
    return parseCase(result.rows[0]);
  }

  async findByRequestId(requestId) {
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        parseCase(data.cases.find((row) => row.request_id === requestId)),
      );
    }
    const result = await this.database.pool.query('SELECT * FROM cases WHERE request_id = $1', [
      requestId,
    ]);
    return parseCase(result.rows[0]);
  }

  async findActiveBanByUserId(userId) {
    const normalizedUserId = String(userId);
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        parseCase(
          data.cases
            .filter(
              (row) =>
                row.roblox_user_id === normalizedUserId &&
                row.action_type === 'ban' &&
                ['pending', 'active'].includes(row.status),
            )
            .sort(sortNewestFirst)[0],
        ),
      );
    }
    const result = await this.database.pool.query(
      `SELECT * FROM cases
       WHERE roblox_user_id = $1 AND action_type = 'ban' AND status IN ('pending', 'active')
       ORDER BY created_at DESC LIMIT 1`,
      [normalizedUserId],
    );
    return parseCase(result.rows[0]);
  }

  async listByUserId(userId, { limit = 10, offset = 0 } = {}) {
    const normalizedUserId = String(userId);
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        data.cases
          .filter((row) => row.roblox_user_id === normalizedUserId)
          .sort(sortNewestFirst)
          .slice(offset, offset + limit)
          .map(parseCase),
      );
    }
    const result = await this.database.pool.query(
      `SELECT * FROM cases WHERE roblox_user_id = $1
       ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [normalizedUserId, limit, offset],
    );
    return result.rows.map(parseCase);
  }

  async list(filters = {}, { limit = 10, offset = 0 } = {}) {
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        data.cases
          .filter((row) => matchesFilters(row, filters))
          .sort(sortNewestFirst)
          .slice(offset, offset + limit)
          .map(parseCase),
      );
    }

    const clauses = [];
    const values = [];
    const add = (column, value) => {
      values.push(String(value));
      clauses.push(`${column} = $${values.length}`);
    };
    if (filters.status) add('status', filters.status);
    if (filters.actionType) add('action_type', filters.actionType);
    if (filters.moderatorDiscordId) add('moderator_discord_id', filters.moderatorDiscordId);
    if (filters.robloxUserId) add('roblox_user_id', filters.robloxUserId);
    values.push(limit, offset);
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await this.database.pool.query(
      `SELECT * FROM cases ${where}
       ORDER BY created_at DESC LIMIT $${values.length - 1} OFFSET $${values.length}`,
      values,
    );
    return result.rows.map(parseCase);
  }

  async count(filters = {}) {
    if (this.database.provider === 'json') {
      return this.database.read(
        (data) => data.cases.filter((row) => matchesFilters(row, filters)).length,
      );
    }
    const clauses = [];
    const values = [];
    const add = (column, value) => {
      values.push(String(value));
      clauses.push(`${column} = $${values.length}`);
    };
    if (filters.status) add('status', filters.status);
    if (filters.actionType) add('action_type', filters.actionType);
    if (filters.moderatorDiscordId) add('moderator_discord_id', filters.moderatorDiscordId);
    if (filters.robloxUserId) add('roblox_user_id', filters.robloxUserId);
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await this.database.pool.query(
      `SELECT COUNT(*)::integer AS count FROM cases ${where}`,
      values,
    );
    return result.rows[0].count;
  }

  async updateStatus(caseNumber, status, metadata = undefined) {
    const current = await this.findByCaseNumber(caseNumber);
    if (!current) return null;
    const nextMetadata = metadata ? { ...current.metadata, ...metadata } : current.metadata;

    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const row = data.cases.find((entry) => entry.case_number === caseNumber);
        if (!row) return null;
        row.status = status;
        row.metadata_json = structuredClone(nextMetadata);
        return parseCase(row);
      });
    }
    const result = await this.database.pool.query(
      `UPDATE cases SET status = $1, metadata_json = $2
       WHERE case_number = $3 RETURNING *`,
      [status, nextMetadata, caseNumber],
    );
    return parseCase(result.rows[0]);
  }

  async updateDetails(
    caseNumber,
    { reason, internalNote, expiresAt, durationSeconds, isPermanent },
  ) {
    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const row = data.cases.find((entry) => entry.case_number === caseNumber);
        if (!row) return null;
        if (reason !== undefined && reason !== null) row.reason = reason;
        if (internalNote !== undefined && internalNote !== null) row.internal_note = internalNote;
        row.expires_at = expiresAt ?? null;
        row.duration_seconds = durationSeconds ?? null;
        row.is_permanent = Boolean(isPermanent);
        return parseCase(row);
      });
    }
    const result = await this.database.pool.query(
      `UPDATE cases SET
        reason = COALESCE($1, reason),
        internal_note = COALESCE($2, internal_note),
        expires_at = $3,
        duration_seconds = $4,
        is_permanent = $5
       WHERE case_number = $6 RETURNING *`,
      [
        reason ?? null,
        internalNote ?? null,
        expiresAt ?? null,
        durationSeconds ?? null,
        isPermanent,
        caseNumber,
      ],
    );
    return parseCase(result.rows[0]);
  }

  async revoke(caseNumber, { revokedBy, revokeReason, status = CASE_STATUSES.REVOKED, metadata }) {
    const current = await this.findByCaseNumber(caseNumber);
    if (!current) return null;
    const revokedAt = new Date().toISOString();
    const nextMetadata = { ...current.metadata, ...metadata };

    if (this.database.provider === 'json') {
      return this.database.write((data) => {
        const row = data.cases.find((entry) => entry.case_number === caseNumber);
        if (!row) return null;
        row.status = status;
        row.revoked_at = revokedAt;
        row.revoked_by = String(revokedBy);
        row.revoke_reason = revokeReason;
        row.metadata_json = structuredClone(nextMetadata);
        return parseCase(row);
      });
    }
    const result = await this.database.pool.query(
      `UPDATE cases SET status = $1, revoked_at = $2, revoked_by = $3, revoke_reason = $4,
       metadata_json = $5 WHERE case_number = $6 RETURNING *`,
      [status, revokedAt, String(revokedBy), revokeReason, nextMetadata, caseNumber],
    );
    return parseCase(result.rows[0]);
  }

  async listExpiredActive(nowIso, limit = 50) {
    if (this.database.provider === 'json') {
      return this.database.read((data) =>
        data.cases
          .filter(
            (row) =>
              row.action_type === 'ban' &&
              row.status === 'active' &&
              !row.is_permanent &&
              row.expires_at &&
              row.expires_at <= nowIso,
          )
          .sort((left, right) => left.expires_at.localeCompare(right.expires_at))
          .slice(0, limit)
          .map(parseCase),
      );
    }
    const result = await this.database.pool.query(
      `SELECT * FROM cases
       WHERE action_type = 'ban' AND status = 'active'
         AND is_permanent = FALSE AND expires_at IS NOT NULL AND expires_at <= $1
       ORDER BY expires_at ASC LIMIT $2`,
      [nowIso, limit],
    );
    return result.rows.map(parseCase);
  }
}
