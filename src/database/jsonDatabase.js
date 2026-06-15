import fs from 'node:fs/promises';
import path from 'node:path';

const INITIAL_DATA = Object.freeze({
  schemaVersion: 1,
  sequences: {
    moderationCase: 0,
    caseId: 0,
    commandLogId: 0,
  },
  cases: [],
  commandLogs: [],
  robloxUsers: {},
});

function createInitialData() {
  return structuredClone(INITIAL_DATA);
}

function validateData(data) {
  if (
    !data ||
    data.schemaVersion !== 1 ||
    !data.sequences ||
    !Array.isArray(data.cases) ||
    !Array.isArray(data.commandLogs) ||
    !data.robloxUsers ||
    typeof data.robloxUsers !== 'object'
  ) {
    throw new Error('The local JSON database has an invalid or unsupported structure.');
  }
}

export class JsonDatabase {
  constructor(filename) {
    this.provider = 'json';
    this.filename = filename;
    this.inMemory = filename === ':memory:';
    this.data = null;
    this.writeQueue = Promise.resolve();
  }

  async initialize() {
    if (this.inMemory) {
      this.data = createInitialData();
      return this;
    }
    await fs.mkdir(path.dirname(this.filename), { recursive: true });
    try {
      const contents = await fs.readFile(this.filename, 'utf8');
      this.data = JSON.parse(contents);
      validateData(this.data);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.data = createInitialData();
      await this.persist();
    }
    return this;
  }

  async read(callback) {
    await this.writeQueue;
    return callback(this.data);
  }

  async write(callback) {
    const operation = this.writeQueue.then(async () => {
      const nextData = structuredClone(this.data);
      const result = callback(nextData);
      await this.persist(nextData);
      this.data = nextData;
      return result;
    });
    this.writeQueue = operation.catch(() => undefined);
    return operation;
  }

  async persist(data = this.data) {
    if (this.inMemory) return;
    const temporaryPath = `${this.filename}.tmp`;
    const serialized = `${JSON.stringify(data, null, 2)}\n`;
    await fs.writeFile(temporaryPath, serialized, { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temporaryPath, this.filename);
  }

  async healthCheck() {
    await this.writeQueue;
    validateData(this.data);
    return true;
  }

  async close() {
    await this.writeQueue;
  }
}
