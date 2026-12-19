import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

describe('CMS localization (en, vi, ja) & English fallback boundary', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);
  let jpTenantId: number;
  let pageId: number;
  let settingsId: number;

  beforeAll(async () => {
    payload = await getPayload({ config });

    const jpTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Japan Localization ${runId}`,
        slug: `jp-loc-${runId}`,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;
  });

  afterAll(async () => {
    if (pageId) {
      await payload
        .delete({ collection: 'pages', id: pageId, overrideAccess: true })
        .catch(() => undefined);
    }
    if (settingsId) {
      await payload
        .delete({ collection: 'site-settings', id: settingsId, overrideAccess: true })
        .catch(() => undefined);
    }
    if (jpTenantId) {
      await payload
        .delete({ collection: 'tenants', id: jpTenantId, overrideAccess: true })
        .catch(() => undefined);
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('stores en/vi/ja translations on the same document and falls back untranslated fields to en', async () => {
    const createdPage = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: true,
      data: {
        tenant: jpTenantId,
        slug: `port-ops-${runId}`,
        title: 'Japan Port Operations',
        summary: 'English fallback summary for Japan.',
        reviewStatus: 'approved',
        _status: 'published',
        published: true,
      },
    });
    pageId = createdPage.id;

    // Add Japanese title only; leave summary untranslated
    await payload.update({
      collection: 'pages',
      id: pageId,
      locale: 'ja',
      overrideAccess: true,
      data: {
        title: '日本港湾案内',
      },
    });

    // Add Vietnamese title only; leave summary untranslated
    await payload.update({
      collection: 'pages',
      id: pageId,
      locale: 'vi',
      overrideAccess: true,
      data: {
        title: 'Hoạt động cảng Nhật Bản',
      },
    });

    const jaDoc = await payload.findByID({
      collection: 'pages',
      id: pageId,
      locale: 'ja',
      overrideAccess: false,
    });
    expect(jaDoc.title).toBe('日本港湾案内');
    expect(jaDoc.summary).toBe('English fallback summary for Japan.');

    const viDoc = await payload.findByID({
      collection: 'pages',
      id: pageId,
      locale: 'vi',
      overrideAccess: false,
    });
    expect(viDoc.title).toBe('Hoạt động cảng Nhật Bản');
    expect(viDoc.summary).toBe('English fallback summary for Japan.');

    const enDoc = await payload.findByID({
      collection: 'pages',
      id: pageId,
      locale: 'en',
      overrideAccess: false,
    });
    expect(enDoc.title).toBe('Japan Port Operations');
    expect(enDoc.summary).toBe('English fallback summary for Japan.');

    // Site settings localization + fallback
    const createdSettings = await payload.create({
      collection: 'site-settings',
      locale: 'en',
      overrideAccess: true,
      data: {
        tenant: jpTenantId,
        siteTitle: 'ONE Japan',
        tagline: 'Container Shipping in Japan',
      },
    });
    settingsId = createdSettings.id;

    await payload.update({
      collection: 'site-settings',
      id: settingsId,
      locale: 'ja',
      overrideAccess: true,
      data: {
        siteTitle: 'ONE ジャパン',
      },
    });

    const jaSettings = await payload.findByID({
      collection: 'site-settings',
      id: settingsId,
      locale: 'ja',
      overrideAccess: false,
    });
    expect(jaSettings.siteTitle).toBe('ONE ジャパン');
    expect(jaSettings.tagline).toBe('Container Shipping in Japan');
  });
});
