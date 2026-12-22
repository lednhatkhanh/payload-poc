import { describe, expect, it } from 'vitest';
import { normalizeDatabaseUrl } from '../../src/lib/database.ts';

describe('normalizeDatabaseUrl', () => {
  it.for(['prefer', 'require', 'verify-ca', 'REQUIRE'])(
    'upgrades sslmode=%s to verify-full while preserving other parameters',
    (sslMode) => {
      const input = `postgresql://neondb_owner:secret@ep-demo-pooler.ap-southeast-1.aws.neon.tech/neondb?channel_binding=require&sslmode=${sslMode}`;
      const result = new URL(normalizeDatabaseUrl(input));

      expect(result.protocol).toBe('postgresql:');
      expect(result.username).toBe('neondb_owner');
      expect(result.password).toBe('secret');
      expect(result.hostname).toBe('ep-demo-pooler.ap-southeast-1.aws.neon.tech');
      expect(result.pathname).toBe('/neondb');
      expect(result.searchParams.get('channel_binding')).toBe('require');
      expect(result.searchParams.get('sslmode')).toBe('verify-full');
    },
  );

  it('preserves sslmode=require when uselibpqcompat=true is set', () => {
    const input =
      'postgresql://neondb_owner:secret@ep-demo.aws.neon.tech/neondb?uselibpqcompat=true&sslmode=require';
    expect(normalizeDatabaseUrl(input)).toBe(input);
  });

  it('leaves verify-full, disable, missing sslmode, and non-URL strings unchanged', () => {
    const cases = [
      'postgresql://neondb_owner:secret@ep-demo.aws.neon.tech/neondb?sslmode=verify-full',
      'postgresql://postgres:postgres@127.0.0.1:5432/payload_dev?sslmode=disable',
      'postgresql://postgres:postgres@127.0.0.1:5432/payload_dev',
      'not-a-valid-url',
    ];
    for (const input of cases) {
      expect(normalizeDatabaseUrl(input)).toBe(input);
    }
  });
});
