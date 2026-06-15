export class AppError extends Error {
  constructor(message, { code = 'APP_ERROR', status = 500, details, cause } = {}) {
    super(message, { cause });
    this.name = this.constructor.name;
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message, details) {
    super(message, { code: 'VALIDATION_ERROR', status: 400, details });
  }
}

export class PermissionError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message, { code: 'PERMISSION_DENIED', status: 403 });
  }
}

export class NotFoundError extends AppError {
  constructor(message) {
    super(message, { code: 'NOT_FOUND', status: 404 });
  }
}

export class ConflictError extends AppError {
  constructor(message, details) {
    super(message, { code: 'CONFLICT', status: 409, details });
  }
}

export class RobloxApiError extends AppError {
  constructor(message, { status, code = 'ROBLOX_API_ERROR', details, retryAfterMs, cause } = {}) {
    super(message, { code, status: status ?? 502, details, cause });
    this.retryAfterMs = retryAfterMs;
  }
}

export function publicErrorMessage(error) {
  if (error instanceof AppError && error.status < 500) return error.message;
  return 'A technical error occurred. The incident has been logged.';
}
