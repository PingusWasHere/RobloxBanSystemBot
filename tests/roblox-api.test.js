import assert from 'node:assert/strict';
import test from 'node:test';

import { RobloxApiService } from '../src/services/robloxApiService.js';

test('a 429 response honors Retry-After before retrying', async () => {
  let calls = 0;
  const delays = [];
  const service = new RobloxApiService({
    apiKey: 'key',
    maxRetries: 2,
    fetchImpl: async () => {
      calls += 1;
      if (calls === 1) {
        return new Response(JSON.stringify({ error: 'rate limit' }), {
          status: 429,
          headers: { 'retry-after': '2' },
        });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
    sleep: async (delay) => delays.push(delay),
  });
  const response = await service.request('https://example.test', { retrySafe: true });
  assert.deepEqual(response, { ok: true });
  assert.deepEqual(delays, [2000]);
  assert.equal(calls, 2);
});
