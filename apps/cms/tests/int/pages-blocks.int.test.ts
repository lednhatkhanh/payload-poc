import type { Payload } from 'payload';
import { getPayload } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

function buildLexicalParagraph(text: string) {
  return {
    root: {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ],
          direction: 'ltr' as const,
          format: '' as const,
          indent: 0,
          textFormat: 0,
          textStyle: '',
          version: 1,
        },
      ],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    },
  };
}

function buildLexicalWithEmbeddedBlocks(introText: string) {
  return {
    root: {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text: introText,
              version: 1,
            },
          ],
          direction: 'ltr' as const,
          format: '' as const,
          indent: 0,
          textFormat: 0,
          textStyle: '',
          version: 1,
        },
        {
          type: 'block',
          version: 2,
          format: '',
          fields: {
            blockType: 'advisoryBanner',
            severity: 'warning',
            title: 'Embedded Customs Notice',
            message: 'Submit HS codes 48 hours before vessel arrival.',
            effectiveDate: '2026-12-20',
          },
        },
        {
          type: 'block',
          version: 2,
          format: '',
          fields: {
            blockType: 'localOffices',
            heading: 'Embedded Export Desk',
            offices: [
              {
                officeName: 'Saigon Export Counter',
                city: 'Ho Chi Minh City',
                address: '123 Nguyen Hue Blvd, District 1',
                phone: '+84 28 3800 1111',
                email: 'vn.export@one-poc.example',
                hours: 'Mon-Fri 08:00-17:00',
              },
            ],
          },
        },
        {
          type: 'block',
          version: 2,
          format: '',
          fields: {
            blockType: 'schedulesCutoffs',
            heading: 'Embedded Cut-off Notice',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'FP2',
                vesselName: 'ONE Commitment',
                terminal: 'Cat Lai Terminal',
                cyCutoff: '2026-12-22 17:00',
                siCutoff: '2026-12-21 15:00',
                etd: '2026-12-24 06:00',
              },
            ],
          },
        },
        {
          type: 'block',
          version: 2,
          format: '',
          fields: {
            blockType: 'localChargesTariffs',
            heading: 'Embedded Tariff Summary',
            currency: 'USD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                containerSize: '40HC',
                amount: '185',
                notes: 'Effective for export bookings.',
              },
            ],
          },
        },
      ],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    },
  };
}

describe('CMS modular pages, shipping blocks & localized block fallback', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);

  let vnTenantId: number;
  let jpTenantId: number;
  let vnEditorId: number;
  let jpEditorId: number;
  let vnHeroMediaId: number;

  const createdPageIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam Blocks ${runId}`,
        slug: `vn-blocks-${runId}`,
        countryCode: 'VN',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi', 'ja'],
      },
    });
    vnTenantId = vnTenant.id;

    const jpTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Japan Blocks ${runId}`,
        slug: `jp-blocks-${runId}`,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;

    const vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `vn-blocks-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'VN Blocks Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const jpEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `jp-blocks-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'JP Blocks Editor',
        tenants: [{ tenant: jpTenantId, roles: ['editor'] }],
      },
    });
    jpEditorId = jpEditor.id;

    const pngBuffer = await sharp({
      create: {
        width: 800,
        height: 450,
        channels: 3,
        background: { r: 189, g: 15, b: 114 },
      },
    })
      .png()
      .toBuffer();

    const media = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: true,
      data: {
        tenant: vnTenantId,
        alt: 'Vietnam container port crane',
        caption: 'Cat Lai port operations',
      },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `vn-port-hero-${runId}.png`,
        size: pngBuffer.byteLength,
      },
    });
    vnHeroMediaId = media.id;
  });

  afterAll(async () => {
    for (const id of createdPageIds) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined);
    }
    if (vnHeroMediaId) {
      await payload
        .delete({ collection: 'media', id: vnHeroMediaId, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of [vnEditorId, jpEditorId]) {
      if (id) {
        await payload
          .delete({ collection: 'users', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }
    for (const id of [vnTenantId, jpTenantId]) {
      if (id) {
        await payload
          .delete({ collection: 'tenants', id, overrideAccess: true })
          .catch(() => undefined);
      }
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('stores all 7 shipping blocks and embedded Lexical blocks isolated per tenant and populates block media at depth 2', async () => {
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });
    const jpEditor = await payload.findByID({
      collection: 'users',
      id: jpEditorId,
      overrideAccess: true,
    });

    const slug = `local-ops-${runId}`;

    const vnPage = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        slug,
        title: 'Vietnam Local Operations',
        summary: 'Vietnam offices, schedules, tariffs, and advisories.',
        _status: 'draft',
        published: false,
        content: buildLexicalWithEmbeddedBlocks('Vietnam shipping guide overview.') as never,
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Vietnam Hub',
            heading: 'Ho Chi Minh & Hai Phong Maritime Network',
            subheading: 'Reliable container services connecting Vietnam to global trade lanes.',
            media: vnHeroMediaId,
            ctaLabel: 'View Cut-offs',
            ctaHref: '#schedules',
          },
          {
            blockType: 'serviceGrid',
            heading: 'Core Trade Lanes',
            description: 'Weekly ocean services from Vietnam.',
            services: [
              {
                code: 'FP2',
                title: 'Far East - Europe Express',
                description: 'Direct service via Cai Mep.',
                href: '/en/services/fp2',
              },
            ],
          },
          {
            blockType: 'localOffices',
            heading: 'Vietnam Offices',
            offices: [
              {
                officeName: 'ONE Vietnam HQ',
                city: 'Ho Chi Minh City',
                address: 'Sunwah Tower, 115 Nguyen Hue',
                phone: '+84 28 3910 0000',
                email: 'vn.cs@one-poc.example',
                hours: 'Mon-Fri 08:30-17:30 ICT',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Export Cut-offs',
            effectiveDate: '2026-12-19',
            schedules: [
              {
                serviceLane: 'EC1',
                vesselName: 'ONE Innovator',
                terminal: 'TCIT Cai Mep',
                cyCutoff: '2026-12-23 12:00',
                siCutoff: '2026-12-22 10:00',
                etd: '2026-12-25 04:00',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Vietnam Local Charges',
            currency: 'USD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'DOC',
                description: 'Documentation Fee',
                containerSize: 'Per B/L',
                amount: '45',
                notes: 'Electronic B/L discount applies.',
              },
            ],
          },
          {
            blockType: 'advisoryBanner',
            severity: 'urgent',
            title: 'Cat Lai Gate Maintenance',
            message: 'Extended gate wait times expected Sunday 02:00-06:00.',
            effectiveDate: '2026-12-20',
            linkLabel: 'Full Notice',
            linkHref: '/en/local-information/vn/advisories',
          },
          {
            blockType: 'richContent',
            heading: 'Additional Guidance',
            body: buildLexicalParagraph('Please verify VGM submission prior to gate-in.') as never,
          },
        ] as never,
      } as never,
    });
    createdPageIds.push(vnPage.id);

    const jpPage = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: false,
      user: jpEditor,
      data: {
        tenant: jpTenantId,
        slug,
        title: 'Japan Local Operations',
        summary: 'Japan-only offices and charges.',
        _status: 'draft',
        published: false,
        layout: [
          {
            blockType: 'localOffices',
            heading: 'Japan Offices',
            offices: [
              {
                officeName: 'ONE Japan Tokyo HQ',
                city: 'Tokyo',
                address: 'Shinagawa Intercity Tower',
                phone: '+81 3 5000 0000',
                email: 'jp.cs@one-poc.example',
                hours: 'Mon-Fri 09:00-17:30 JST',
              },
            ],
          },
        ] as never,
      } as never,
    });
    createdPageIds.push(jpPage.id);

    // Tenant isolation: VN editor sees only VN page blocks
    const vnRead = await payload.find({
      collection: 'pages',
      depth: 2,
      overrideAccess: false,
      user: vnEditor,
      where: { slug: { equals: slug } },
    });
    expect(vnRead.docs).toHaveLength(1);
    const vnDoc = vnRead.docs[0] as {
      content?: { root?: { children?: Array<{ type?: string; fields?: { blockType?: string } }> } };
      layout?: Array<Record<string, unknown>>;
    };
    expect(vnDoc.layout).toHaveLength(7);
    expect(vnDoc.layout?.map((b) => b.blockType)).toEqual([
      'hero',
      'serviceGrid',
      'localOffices',
      'schedulesCutoffs',
      'localChargesTariffs',
      'advisoryBanner',
      'richContent',
    ]);

    // Depth 2 populates hero.media relationship
    const heroBlock = vnDoc.layout?.[0] as { media?: { id?: number; alt?: string } };
    expect(heroBlock.media).toMatchObject({
      id: vnHeroMediaId,
      alt: 'Vietnam container port crane',
    });

    // Embedded Lexical blocks preserved inside content
    const embeddedBlockTypes = (vnDoc.content?.root?.children ?? [])
      .filter((node) => node.type === 'block')
      .map((node) => node.fields?.blockType);
    expect(embeddedBlockTypes).toEqual([
      'advisoryBanner',
      'localOffices',
      'schedulesCutoffs',
      'localChargesTariffs',
    ]);

    // JP editor sees only JP page blocks (no leakage from VN)
    const jpRead = await payload.find({
      collection: 'pages',
      depth: 2,
      overrideAccess: false,
      user: jpEditor,
      where: { slug: { equals: slug } },
    });
    expect(jpRead.docs).toHaveLength(1);
    const jpDoc = jpRead.docs[0] as { layout?: Array<{ blockType: string; heading?: string }> };
    expect(jpDoc.layout).toHaveLength(1);
    expect(jpDoc.layout?.[0]?.heading).toBe('Japan Offices');

    // VN editor cannot update JP page
    await expect(
      payload.update({
        collection: 'pages',
        id: jpPage.id,
        overrideAccess: false,
        user: vnEditor,
        data: { title: 'Unauthorized Edit' },
      }),
    ).rejects.toThrow(/not allowed/i);
  });

  it('falls back untranslated layout blocks from vi and ja to en while keeping locale-specific overrides isolated', async () => {
    const slug = `loc-blocks-${runId}`;

    const created = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: true,
      data: {
        tenant: vnTenantId,
        slug,
        title: 'Tariff Guide',
        _status: 'published',
        published: true,
        layout: [
          {
            blockType: 'hero',
            heading: 'English Tariff Hero',
            subheading: 'Standard rates in USD.',
          },
          {
            blockType: 'advisoryBanner',
            severity: 'info',
            title: 'English Rate Notice',
            message: 'Rates effective Jan 1.',
          },
        ] as never,
      } as never,
    });
    createdPageIds.push(created.id);

    // Before translating vi/ja, both fall back to English layout blocks
    const viFallback = (await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'vi',
      overrideAccess: false,
    })) as { layout?: Array<{ heading?: string; title?: string }> };
    expect(viFallback.layout).toHaveLength(2);
    expect(viFallback.layout?.[0]?.heading).toBe('English Tariff Hero');
    expect(viFallback.layout?.[1]?.title).toBe('English Rate Notice');

    const jaFallback = (await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'ja',
      overrideAccess: false,
    })) as { layout?: Array<{ heading?: string; title?: string }> };
    expect(jaFallback.layout).toHaveLength(2);
    expect(jaFallback.layout?.[0]?.heading).toBe('English Tariff Hero');

    // Update Japanese locale layout only
    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'ja',
      overrideAccess: true,
      data: {
        title: '料金ガイド',
        layout: [
          {
            blockType: 'hero',
            heading: '日本語の料金案内',
            subheading: '標準料金（USD建て）のご案内です。',
          },
        ] as never,
      } as never,
    });

    const jaLocalized = (await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'ja',
      overrideAccess: false,
    })) as { title: string; layout?: Array<{ heading?: string }> };
    expect(jaLocalized.title).toBe('料金ガイド');
    expect(jaLocalized.layout).toHaveLength(1);
    expect(jaLocalized.layout?.[0]?.heading).toBe('日本語の料金案内');

    // Vietnamese still falls back to English; English remains unchanged
    const viStillFallback = (await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'vi',
      overrideAccess: false,
    })) as { layout?: Array<{ heading?: string }> };
    expect(viStillFallback.layout).toHaveLength(2);
    expect(viStillFallback.layout?.[0]?.heading).toBe('English Tariff Hero');

    const enUnchanged = (await payload.findByID({
      collection: 'pages',
      id: created.id,
      locale: 'en',
      overrideAccess: false,
    })) as { layout?: Array<{ heading?: string }> };
    expect(enUnchanged.layout).toHaveLength(2);
    expect(enUnchanged.layout?.[0]?.heading).toBe('English Tariff Hero');
  });
});
