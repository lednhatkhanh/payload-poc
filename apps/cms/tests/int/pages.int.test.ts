import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

describe('CMS starter pages boundary', () => {
  let payload: Payload;

  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  afterAll(async () => {
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('creates and retrieves a published starter page in PostgreSQL via Local API', async () => {
    const slug = `tracer-home-${Date.now()}`;
    const created = await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        title: 'ONE Global Container Shipping',
        slug,
        summary: 'Reliable ocean freight across global trade lanes.',
        published: true,
      },
    });

    expect(created.id).toBeDefined();
    expect(created.slug).toBe(slug);

    const found = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      where: {
        slug: {
          equals: slug,
        },
      },
    });

    expect(found.docs).toHaveLength(1);
    expect(found.docs[0]?.title).toBe('ONE Global Container Shipping');
    expect(found.docs[0]?.summary).toBe('Reliable ocean freight across global trade lanes.');

    await payload.delete({
      collection: 'pages',
      id: created.id,
      overrideAccess: true,
    });
  });
});
