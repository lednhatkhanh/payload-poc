import { getPayload } from 'payload';
import { DEMO_USER_EMAILS, seedDemoData } from './lib/seedDemoData.ts';
import config from './payload.config.ts';

async function seed(): Promise<void> {
  const payload = await getPayload({ config });

  try {
    const summary = await seedDemoData(payload);

    console.log(
      `Tenants ready: ${summary.tenants.total} total (${summary.tenants.created} created, ${summary.tenants.existing} existing).`,
    );
    console.log(
      `Site settings: ${summary.siteSettings.created} created, ${summary.siteSettings.existing} existing.`,
    );
    console.log(
      `Navigation: ${summary.navigation.created} created, ${summary.navigation.existing} existing.`,
    );
    console.log(`Media: ${summary.media.created} created, ${summary.media.existing} existing.`);
    console.log(`Pages: ${summary.pages.created} created, ${summary.pages.existing} existing.`);
    console.log(`News: ${summary.news.created} created, ${summary.news.existing} existing.`);
    console.log(`Forms: ${summary.forms.created} created, ${summary.forms.existing} existing.`);
    console.log(`Users: ${summary.users.created} created, ${summary.users.existing} existing.`);
    console.log(`Demo accounts ready: ${DEMO_USER_EMAILS.join(', ')}`);
    console.log(
      'See docs/stakeholder-demo-and-enterprise-pitch.md for local demo login instructions (override password via DEMO_USER_PASSWORD).',
    );
  } finally {
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  }
}

await seed();
