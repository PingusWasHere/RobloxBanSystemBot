import pino from 'pino';

import { redactSecrets } from './security.js';

export function createLogger(level = 'info') {
  const base = pino({
    level,
    redact: {
      paths: [
        'discord.token',
        'roblox.apiKey',
        'roblox.commandSecret',
        '*.authorization',
        '*.x-api-key',
      ],
      censor: '[REDACTED]',
    },
  });

  return {
    fatal: (data, message) => base.fatal(redactSecrets(data), message),
    error: (data, message) => base.error(redactSecrets(data), message),
    warn: (data, message) => base.warn(redactSecrets(data), message),
    info: (data, message) => base.info(redactSecrets(data), message),
    debug: (data, message) => base.debug(redactSecrets(data), message),
    trace: (data, message) => base.trace(redactSecrets(data), message),
    child: (bindings) => createChildLogger(base.child(redactSecrets(bindings))),
  };
}

function createChildLogger(base) {
  return {
    fatal: (data, message) => base.fatal(redactSecrets(data), message),
    error: (data, message) => base.error(redactSecrets(data), message),
    warn: (data, message) => base.warn(redactSecrets(data), message),
    info: (data, message) => base.info(redactSecrets(data), message),
    debug: (data, message) => base.debug(redactSecrets(data), message),
    trace: (data, message) => base.trace(redactSecrets(data), message),
    child: (bindings) => createChildLogger(base.child(redactSecrets(bindings))),
  };
}
