import { inject } from 'vitest';
import { getTestDatabaseUrl } from './tests/helpers/db.ts';

process.env.PAYLOAD_SECRET = process.env.PAYLOAD_SECRET ?? 'test-payload-secret-key-min-32-chars!!';
process.env.DATABASE_URL = inject('testDatabaseUrl') ?? getTestDatabaseUrl();
