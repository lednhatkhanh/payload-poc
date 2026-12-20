import { PostgreSqlContainer } from '@testcontainers/postgresql';
import type { TestProject } from 'vitest/node';
import { ensureTestDatabase } from './tests/helpers/db.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

export async function setup(project: TestProject): Promise<() => Promise<void>> {
  const externalUrl = process.env.TEST_DATABASE_URL;
  if (externalUrl) {
    await ensureTestDatabase();
    project.provide('testDatabaseUrl', externalUrl);
    return async () => {};
  }

  const container = await new PostgreSqlContainer('postgres:18-alpine')
    .withDatabase('payload_test')
    .withUsername('postgres')
    .withPassword('postgres')
    .start();

  const connectionUri = container.getConnectionUri();
  process.env.DATABASE_URL = connectionUri;
  project.provide('testDatabaseUrl', connectionUri);

  return async () => {
    await container.stop();
  };
}
