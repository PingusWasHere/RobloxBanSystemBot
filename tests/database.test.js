import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { JsonDatabase } from '../src/database/jsonDatabase.js';
import { CasesRepository } from '../src/database/repositories/casesRepository.js';
import { createTestRepositories } from './helpers.js';

test('case numbers are sequential and readable', async () => {
  const repositories = await createTestRepositories();
  assert.equal(await repositories.cases.nextCaseNumber(), 'RBX-000001');
  assert.equal(await repositories.cases.nextCaseNumber(), 'RBX-000002');
  await repositories.database.close();
});

test('concurrent JSON writes keep case numbers unique', async () => {
  const repositories = await createTestRepositories();
  const numbers = await Promise.all(
    Array.from({ length: 25 }, () => repositories.cases.nextCaseNumber()),
  );

  assert.equal(new Set(numbers).size, 25);
  assert.equal(numbers[0], 'RBX-000001');
  assert.equal(numbers.at(-1), 'RBX-000025');
  await repositories.database.close();
});

test('the local JSON database persists data across restarts', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'roblox-admin-json-'));
  const filename = path.join(directory, 'database.json');
  const firstDatabase = await new JsonDatabase(filename).initialize();
  const firstCases = new CasesRepository(firstDatabase);
  assert.equal(await firstCases.nextCaseNumber(), 'RBX-000001');
  await firstDatabase.close();

  const secondDatabase = await new JsonDatabase(filename).initialize();
  const secondCases = new CasesRepository(secondDatabase);
  assert.equal(await secondCases.nextCaseNumber(), 'RBX-000002');
  await secondDatabase.close();
  await fs.rm(directory, { recursive: true, force: true });
});
