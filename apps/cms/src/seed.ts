import { getPayload } from 'payload';
import config from './payload.config.ts';

async function seed(): Promise<void> {
  const payload = await getPayload({ config });

  try {
    const existing = await payload.find({
      collection: 'pages',
      limit: 1,
      overrideAccess: true,
      where: {
        slug: {
          equals: 'home',
        },
      },
    });

    if (existing.docs.length === 0) {
      await payload.create({
        collection: 'pages',
        overrideAccess: true,
        data: {
          title: 'ONE Global Container Shipping',
          slug: 'home',
          summary:
            'Consolidating 1 Global corporate portal and 26 Country Local Information portals onto a single self-hosted Payload CMS.',
          published: true,
        },
      });
      console.log('Seeded starter "home" page.');
    } else {
      console.log('Starter "home" page already exists; skipping.');
    }
  } finally {
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  }
}

await seed();
