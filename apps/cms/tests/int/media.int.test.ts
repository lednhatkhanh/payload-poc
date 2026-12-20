import type { Payload } from 'payload';
import { getPayload } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type GcsStubServer, startGcsStubServer } from '../helpers/gcsStub.ts';

async function createSamplePngBuffer(width = 1800, height = 1000): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 189, g: 15, b: 114 },
    },
  })
    .png()
    .toBuffer();
}

describe('CMS public GCS media management (Sharp, crop, focal point, localization & tenant isolation)', () => {
  let payload: Payload;
  let gcsStub: GcsStubServer;
  const runId = Date.now().toString(36);
  const bucketName = `one-poc-test-${runId}`;

  let vnTenantId: number;
  let jpTenantId: number;
  let globalAdminId: number;
  let vnEditorId: number;
  let jpEditorId: number;

  const createdMediaIds: number[] = [];
  const createdSettingsIds: number[] = [];

  const prevGcsBucket = process.env.GCS_BUCKET;
  const prevGcsApiEndpoint = process.env.GCS_API_ENDPOINT;

  beforeAll(async () => {
    gcsStub = await startGcsStubServer();
    process.env.GCS_BUCKET = bucketName;
    process.env.GCS_API_ENDPOINT = gcsStub.endpoint;

    const { default: config } = await import('../../src/payload.config.ts');
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam Media ${runId}`,
        slug: `vn-media-${runId}`,
        countryCode: 'VN',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi'],
      },
    });
    vnTenantId = vnTenant.id;

    const jpTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Japan Media ${runId}`,
        slug: `jp-media-${runId}`,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;

    const globalAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `media-admin-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Media Global Admin',
        globalRoles: ['global-admin'],
      },
    });
    globalAdminId = globalAdmin.id;

    const vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `media-vn-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Vietnam Media Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const jpEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `media-jp-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Japan Media Editor',
        tenants: [{ tenant: jpTenantId, roles: ['editor'] }],
      },
    });
    jpEditorId = jpEditor.id;
  });

  afterAll(async () => {
    for (const id of createdSettingsIds) {
      await payload
        .delete({ collection: 'site-settings', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdMediaIds) {
      await payload
        .delete({ collection: 'media', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of [globalAdminId, vnEditorId, jpEditorId]) {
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

    if (prevGcsBucket === undefined) {
      delete process.env.GCS_BUCKET;
    } else {
      process.env.GCS_BUCKET = prevGcsBucket;
    }
    if (prevGcsApiEndpoint === undefined) {
      delete process.env.GCS_API_ENDPOINT;
    } else {
      process.env.GCS_API_ENDPOINT = prevGcsApiEndpoint;
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
    await gcsStub.close();
  });

  it('uploads Sharp-resized and cropped images to GCS with public URLs, focal point, and localized alt/caption fallback', async () => {
    const pngBuffer = await createSamplePngBuffer(2000, 1200);
    const adminUser = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });

    const created = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: false,
      user: adminUser,
      req: {
        query: {
          uploadEdits: {
            crop: {
              unit: '%',
              x: 10,
              y: 10,
              width: 80,
              height: 80,
            },
            heightInPixels: 960,
            widthInPixels: 1600,
            focalPoint: {
              x: 25,
              y: 75,
            },
          },
        },
      },
      data: {
        tenant: vnTenantId,
        alt: 'Container vessel arriving at Cat Lai terminal',
        caption: 'Ho Chi Minh City port call',
      },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `vessel-${runId}.png`,
        size: pngBuffer.length,
      },
    });
    createdMediaIds.push(created.id);

    // Add Japanese alt only; leave Vietnamese untranslated and Japanese caption untranslated
    await payload.update({
      collection: 'media',
      id: created.id,
      locale: 'ja',
      overrideAccess: false,
      user: adminUser,
      data: {
        alt: 'カットライ港に到着するコンテナ船',
      },
    });

    // Cropped original dimensions (80% of 2000x1200 = 1600x960)
    expect(created.width).toBe(1600);
    expect(created.height).toBe(960);

    // Public GCS delivery URLs (disablePayloadAccessControl: true -> direct GCS endpoint, not CMS proxy)
    expect(created.url).toBeDefined();
    expect(created.url).toContain(gcsStub.endpoint);
    expect(created.url).toContain(bucketName);
    expect(created.url).not.toContain('/api/media/file');

    // Direct fetch against public GCS URL serves uploaded bytes without CMS proxy
    const publicFetch = await fetch(created.url ?? '');
    expect(publicFetch.status).toBe(200);
    expect(publicFetch.headers.get('content-type')).toBe('image/png');

    // Sharp responsive image sizes generated & uploaded to GCS stub
    expect(created.sizes?.thumbnail?.width).toBe(400);
    expect(created.sizes?.thumbnail?.height).toBe(300);
    expect(created.sizes?.thumbnail?.url).toContain(gcsStub.endpoint);
    expect(created.sizes?.card?.width).toBe(768);
    expect(created.sizes?.card?.height).toBe(512);
    expect(created.sizes?.card?.url).toContain(gcsStub.endpoint);
    expect(created.sizes?.hero?.width).toBe(1600);
    expect(created.sizes?.hero?.height).toBe(900);
    expect(created.sizes?.hero?.url).toContain(gcsStub.endpoint);

    // Original + 3 responsive sizes uploaded to external GCS transport
    expect(gcsStub.objects.size).toBeGreaterThanOrEqual(4);

    // Focal point persisted
    expect(created.focalX).toBe(25);
    expect(created.focalY).toBe(75);

    // Public anonymous read resolves localized alt & English fallback without auth
    const jaMedia = await payload.findByID({
      collection: 'media',
      id: created.id,
      locale: 'ja',
      overrideAccess: false,
    });
    expect(jaMedia.alt).toBe('カットライ港に到着するコンテナ船');
    expect(jaMedia.caption).toBe('Ho Chi Minh City port call');
    expect(jaMedia.url).toContain(gcsStub.endpoint);

    const viMedia = await payload.findByID({
      collection: 'media',
      id: created.id,
      locale: 'vi',
      overrideAccess: false,
    });
    expect(viMedia.alt).toBe('Container vessel arriving at Cat Lai terminal');
    expect(viMedia.caption).toBe('Ho Chi Minh City port call');

    // Deleting media removes objects from external GCS transport
    await payload.delete({
      collection: 'media',
      id: created.id,
      overrideAccess: false,
      user: adminUser,
    });
    createdMediaIds.pop();
    expect(gcsStub.deletedKeys.length).toBeGreaterThanOrEqual(1);
  });

  it('scopes media uploads, reads, updates, and deletes by tenant for Country Editors while allowing Global Admins cross-tenant management', async () => {
    const pngBuffer = await createSamplePngBuffer(800, 600);
    const adminUser = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });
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

    const vnMedia = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        alt: 'Vietnam terminal crane',
      },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `vn-crane-${runId}.png`,
        size: pngBuffer.length,
      },
    });
    createdMediaIds.push(vnMedia.id);

    const jpMedia = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: false,
      user: jpEditor,
      data: {
        tenant: jpTenantId,
        alt: 'Yokohama berth',
      },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `jp-berth-${runId}.png`,
        size: pngBuffer.length,
      },
    });
    createdMediaIds.push(jpMedia.id);

    // Vietnam Editor only sees Vietnam media when authenticated
    const vnVisible = await payload.find({
      collection: 'media',
      overrideAccess: false,
      user: vnEditor,
      where: { id: { in: [vnMedia.id, jpMedia.id] } },
    });
    expect(vnVisible.docs).toHaveLength(1);
    expect(vnVisible.docs[0]?.id).toBe(vnMedia.id);

    // Global Admin sees both Vietnam and Japan media
    const adminVisible = await payload.find({
      collection: 'media',
      overrideAccess: false,
      user: adminUser,
      where: { id: { in: [vnMedia.id, jpMedia.id] } },
    });
    expect(adminVisible.docs).toHaveLength(2);

    // Vietnam Editor cannot upload into Japan tenant
    await expect(
      payload.create({
        collection: 'media',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: jpTenantId,
          alt: 'Unauthorized Japan upload',
        },
        file: {
          data: pngBuffer,
          mimetype: 'image/png',
          name: `unauth-jp-${runId}.png`,
          size: pngBuffer.length,
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Vietnam Editor cannot update or delete Japan media
    await expect(
      payload.update({
        collection: 'media',
        id: jpMedia.id,
        overrideAccess: false,
        user: vnEditor,
        data: { alt: 'Tampered' },
      }),
    ).rejects.toThrow(/not allowed/i);

    await expect(
      payload.delete({
        collection: 'media',
        id: jpMedia.id,
        overrideAccess: false,
        user: vnEditor,
      }),
    ).rejects.toThrow(/not allowed/i);

    // Unauthenticated users cannot upload
    await expect(
      payload.create({
        collection: 'media',
        overrideAccess: false,
        data: {
          tenant: vnTenantId,
          alt: 'Anonymous upload attempt',
        },
        file: {
          data: pngBuffer,
          mimetype: 'image/png',
          name: `anon-${runId}.png`,
          size: pngBuffer.length,
        },
      }),
    ).rejects.toThrow(/not allowed/i);

    // Vietnam Editor can update and delete their own tenant's media
    const updatedVn = await payload.update({
      collection: 'media',
      id: vnMedia.id,
      overrideAccess: false,
      user: vnEditor,
      data: { alt: 'Updated Vietnam terminal crane' },
    });
    expect(updatedVn.alt).toBe('Updated Vietnam terminal crane');

    await payload.delete({
      collection: 'media',
      id: vnMedia.id,
      overrideAccess: false,
      user: vnEditor,
    });
    createdMediaIds.splice(createdMediaIds.indexOf(vnMedia.id), 1);
  });

  it('links tenant branding media (logo & heroImage) on site-settings with public GCS URLs', async () => {
    const pngBuffer = await createSamplePngBuffer(1600, 900);
    const adminUser = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });

    const brandHero = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: false,
      user: adminUser,
      data: {
        tenant: jpTenantId,
        alt: 'Tokyo Bay container terminal',
        focalX: 40,
        focalY: 30,
      },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `jp-hero-${runId}.png`,
        size: pngBuffer.length,
      },
    });
    createdMediaIds.push(brandHero.id);

    const settings = await payload.create({
      collection: 'site-settings',
      overrideAccess: false,
      user: adminUser,
      data: {
        tenant: jpTenantId,
        siteTitle: 'ONE Japan Media Portal',
        heroImage: brandHero.id,
      },
    });
    createdSettingsIds.push(settings.id);

    const fetched = await payload.findByID({
      collection: 'site-settings',
      id: settings.id,
      depth: 1,
      overrideAccess: false,
    });

    expect(typeof fetched.heroImage).toBe('object');
    const heroMedia = fetched.heroImage as { alt?: string; focalX?: number; url?: string };
    expect(heroMedia.alt).toBe('Tokyo Bay container terminal');
    expect(heroMedia.focalX).toBe(40);
    expect(heroMedia.url).toContain(gcsStub.endpoint);
  });
});
