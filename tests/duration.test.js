import assert from 'node:assert/strict';
import test from 'node:test';

import { parseDuration } from '../src/utils/duration.js';

test('parseDuration accepts every supported format', () => {
  assert.equal(parseDuration('30s').seconds, 30);
  assert.equal(parseDuration('2w').seconds, 1_209_600);
  assert.equal(parseDuration('1mo').seconds, 2_592_000);
  assert.equal(parseDuration('1y').seconds, 31_536_000);
  assert.equal(parseDuration('perm').isPermanent, true);
  assert.equal(parseDuration('permanent').robloxDuration, undefined);
});

test('parseDuration enforces the configured limit', () => {
  assert.throws(() => parseDuration('8d', { maxMs: 7 * 86_400_000 }), /exceeds/);
});
