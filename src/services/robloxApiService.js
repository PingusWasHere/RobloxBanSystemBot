import { RobloxApiError } from '../utils/errors.js';

function parseRetryAfter(headers) {
  const raw = headers.get('retry-after');
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const dateMs = Date.parse(raw);
  return Number.isFinite(dateMs) ? Math.max(0, dateMs - Date.now()) : null;
}

function defaultSleep(delayMs) {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

export class RobloxApiService {
  constructor({
    apiKey,
    timeoutMs = 10_000,
    maxRetries = 3,
    fetchImpl = fetch,
    sleep = defaultSleep,
    logger,
  }) {
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
    this.maxRetries = maxRetries;
    this.fetch = fetchImpl;
    this.sleep = sleep;
    this.logger = logger;
    this.lastSuccessAt = null;
  }

  async request(
    url,
    {
      method = 'GET',
      body,
      authenticated = false,
      retrySafe = method === 'GET',
      headers = {},
    } = {},
  ) {
    let lastError;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetch(url, {
          method,
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
            ...(authenticated ? { 'x-api-key': this.apiKey } : {}),
            ...headers,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        clearTimeout(timeout);

        const text = await response.text();
        let data = null;
        if (text) {
          try {
            data = JSON.parse(text);
          } catch {
            data = { raw: text.slice(0, 1000) };
          }
        }

        if (response.ok) {
          this.lastSuccessAt = new Date().toISOString();
          return data;
        }

        const retryAfterMs = parseRetryAfter(response.headers);
        const retryableStatus = response.status === 429 || response.status >= 500;
        const error = new RobloxApiError(this.describeStatus(response.status), {
          status: response.status,
          code: `ROBLOX_HTTP_${response.status}`,
          details: data,
          retryAfterMs,
        });
        lastError = error;

        if (!retrySafe || !retryableStatus || attempt === this.maxRetries) throw error;
        const delayMs = retryAfterMs ?? Math.min(1000 * 2 ** attempt + Math.random() * 250, 10_000);
        this.logger?.warn(
          { status: response.status, attempt: attempt + 1, delayMs, url: new URL(url).pathname },
          'Retrying Roblox request',
        );
        await this.sleep(delayMs);
      } catch (error) {
        clearTimeout(timeout);
        if (error instanceof RobloxApiError) throw error;
        lastError = new RobloxApiError(
          error.name === 'AbortError'
            ? 'The Roblox request timed out.'
            : 'The Roblox request failed.',
          {
            code: error.name === 'AbortError' ? 'ROBLOX_TIMEOUT' : 'ROBLOX_NETWORK_ERROR',
            cause: error,
          },
        );
        if (!retrySafe || attempt === this.maxRetries) throw lastError;
        await this.sleep(Math.min(1000 * 2 ** attempt + Math.random() * 250, 10_000));
      }
    }
    throw lastError;
  }

  describeStatus(status) {
    const messages = {
      400: 'Roblox rejected the submitted data.',
      401: 'The Roblox Open Cloud API key is missing or invalid.',
      403: 'The Roblox API key does not have the required permission.',
      404: 'The requested Roblox resource was not found.',
      409: 'Roblox detected a conflict with the current resource state.',
      429: 'The Roblox request rate limit has been reached.',
    };
    return messages[status] ?? `Roblox returned HTTP error ${status}.`;
  }
}
