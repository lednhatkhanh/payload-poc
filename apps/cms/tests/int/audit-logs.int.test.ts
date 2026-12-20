import type { Payload } from 'payload';
import { getPayload } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { User } from '../../../../packages/payload-types/src/payload-types.ts';
import { sanitizeAuditMetadata } from '../../src/hooks/auditLog.ts';
import config from '../../src/payload.config.ts';

async function createSamplePngBuffer(width = 64, height = 64): Promise<Buffer> {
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

function richTextMessage(text: string) {
  return {
    root: {
      type: 'root',
      version: 1,
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      children: [
        {
          type: 'paragraph',
          version: 1,
          direction: 'ltr' as const,
          format: '' as const,
          indent: 0,
          textFormat: 0,
          textStyle: '',
          children: [
            {
              type: 'text',
              version: 1,
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
            },
          ],
        },
      ],
    },
  };
}

describe('CMS append-only audit logs (mutations, logins, redaction & isolation)', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);
  const testPassword = 'SuperSecretTestPassword123!';

  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdmin: User;
  let globalReviewer: User;
  let vnReviewer: User;
  let jpReviewer: User;
  let vnEditor: User;

  let existingLogId: number;

  const createdMediaIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam Audit ${runId}`,
        slug: `vn-audit-${runId}`,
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
        name: `Japan Audit ${runId}`,
        slug: `jp-audit-${runId}`,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;

    globalAdmin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `audit-global-admin-${runId}@example.com`,
        password: testPassword,
        name: 'Audit Global Admin',
        globalRoles: ['global-admin'],
      },
    });

    globalReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `audit-global-reviewer-${runId}@example.com`,
        password: testPassword,
        name: 'Audit Global Reviewer',
        globalRoles: ['global-reviewer'],
      },
    });

    vnReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `audit-vn-reviewer-${runId}@example.com`,
        password: testPassword,
        name: 'Audit Vietnam Reviewer',
        tenants: [{ tenant: vnTenantId, roles: ['reviewer'] }],
      },
    });

    jpReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `audit-jp-reviewer-${runId}@example.com`,
        password: testPassword,
        name: 'Audit Japan Reviewer',
        tenants: [{ tenant: jpTenantId, roles: ['reviewer'] }],
      },
    });

    vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `audit-vn-editor-${runId}@example.com`,
        password: testPassword,
        name: 'Audit Vietnam Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });

    const initialLogs = await payload.find({
      collection: 'audit-logs',
      overrideAccess: true,
      limit: 1,
      sort: '-createdAt',
    });
    existingLogId = initialLogs.docs[0]!.id;
  });

  afterAll(async () => {
    for (const id of createdMediaIds) {
      await payload
        .delete({
          collection: 'media',
          id,
          overrideAccess: true,
        })
        .catch(() => {});
    }

    await payload.destroy();
    await payload.db.pool?.end?.();
  });

  describe('append-only immutability', () => {
    it('denies external create, update, and delete on audit-logs for all roles including Global Admin', async () => {
      const actors: Array<{ label: string; user: User | undefined }> = [
        { label: 'global-admin', user: globalAdmin },
        { label: 'country-reviewer', user: vnReviewer },
        { label: 'country-editor', user: vnEditor },
        { label: 'global-reviewer', user: globalReviewer },
        { label: 'anonymous', user: undefined },
      ];

      for (const { label, user } of actors) {
        await expect(
          payload.create({
            collection: 'audit-logs',
            overrideAccess: false,
            user,
            data: {
              action: 'create',
              targetCollection: 'pages',
              documentId: `forged-${label}-${runId}`,
              tenant: vnTenantId,
              timestamp: new Date().toISOString(),
            },
          }),
          `expected create to be denied for ${label}`,
        ).rejects.toThrow(/not allowed|forbidden/i);

        await expect(
          payload.update({
            collection: 'audit-logs',
            overrideAccess: false,
            user,
            id: existingLogId,
            data: {
              targetCollection: 'tampered',
            },
          }),
          `expected update to be denied for ${label}`,
        ).rejects.toThrow(/not allowed|forbidden/i);

        await expect(
          payload.delete({
            collection: 'audit-logs',
            overrideAccess: false,
            user,
            id: existingLogId,
          }),
          `expected delete to be denied for ${label}`,
        ).rejects.toThrow(/not allowed|forbidden/i);
      }
    });
  });

  describe('mutation and login audit recording across all audited collections', () => {
    it('records create, update, and delete on tenants without failing foreign key checks on delete', async () => {
      const tempTenant = await payload.create({
        collection: 'tenants',
        overrideAccess: false,
        user: globalAdmin,
        data: {
          name: `Temp Tenant ${runId}`,
          slug: `temp-audit-${runId}`,
          countryCode: 'SG',
          region: 'asia',
          isGlobal: false,
          defaultLocale: 'en',
          enabledLocales: ['en'],
        },
      });

      await payload.update({
        collection: 'tenants',
        overrideAccess: false,
        user: globalAdmin,
        id: tempTenant.id,
        data: {
          name: `Temp Tenant Updated ${runId}`,
        },
      });

      await payload.delete({
        collection: 'tenants',
        overrideAccess: false,
        user: globalAdmin,
        id: tempTenant.id,
      });

      const logs = await payload.find({
        collection: 'audit-logs',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: {
          and: [
            { targetCollection: { equals: 'tenants' } },
            { documentId: { equals: String(tempTenant.id) } },
          ],
        },
      });

      const actions = logs.docs.map((log) => log.action).toSorted();
      expect(actions).toEqual(['create', 'delete', 'update']);

      const createLog = logs.docs.find((log) => log.action === 'create')!;
      expect(createLog.actor).toBe(globalAdmin.id);
      expect(createLog.actorEmail).toBe(globalAdmin.email);
      // On delete, Postgres clears/nulls the tenant FK because the row is gone.
      const deleteLog = logs.docs.find((log) => log.action === 'delete')!;
      expect(deleteLog.actor).toBe(globalAdmin.id);
      expect(deleteLog.actorEmail).toBe(globalAdmin.email);
      expect(deleteLog.tenant).toBeNull();
    });

    it('records create, update, delete, and login on users with secrets stripped', async () => {
      const tempUser = await payload.create({
        collection: 'users',
        overrideAccess: false,
        user: globalAdmin,
        data: {
          email: `temp-user-${runId}@example.com`,
          password: testPassword,
          name: 'Temp Audit User',
          tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
        },
      });

      const updatedPassword = 'UpdatedSuperSecretPassword456!';
      await payload.update({
        collection: 'users',
        overrideAccess: false,
        user: globalAdmin,
        id: tempUser.id,
        data: {
          name: 'Temp Audit User Updated',
          password: updatedPassword,
        },
      });

      const loginResult = await payload.login({
        collection: 'users',
        data: {
          email: tempUser.email,
          password: updatedPassword,
        },
      });

      const beforeDeleteLogs = await payload.find({
        collection: 'audit-logs',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: {
          and: [
            { targetCollection: { equals: 'users' } },
            { documentId: { equals: String(tempUser.id) } },
          ],
        },
      });

      const loginLogBeforeDelete = beforeDeleteLogs.docs.find((log) => log.action === 'login')!;
      expect(loginLogBeforeDelete.actor).toBe(tempUser.id);
      expect(loginLogBeforeDelete.actorEmail).toBe(tempUser.email);
      expect(loginLogBeforeDelete.tenant).toBe(vnTenantId);

      await payload.delete({
        collection: 'users',
        overrideAccess: false,
        user: globalAdmin,
        id: tempUser.id,
      });

      const logs = await payload.find({
        collection: 'audit-logs',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: {
          and: [
            { targetCollection: { equals: 'users' } },
            { documentId: { equals: String(tempUser.id) } },
          ],
        },
      });

      expect(logs.docs.map((log) => log.action).toSorted()).toEqual([
        'create',
        'delete',
        'login',
        'update',
      ]);

      const loginLog = logs.docs.find((log) => log.action === 'login')!;
      // Once the user row is deleted, Postgres ON DELETE SET NULL clears `actor` while preserving `actorEmail`.
      expect(loginLog.actor).toBeNull();
      expect(loginLog.actorEmail).toBe(tempUser.email);
      expect(loginLog.tenant).toBe(vnTenantId);

      const createLog = logs.docs.find((log) => log.action === 'create')!;
      expect(createLog.actor).toBe(globalAdmin.id);
      expect(createLog.actorEmail).toBe(globalAdmin.email);
      expect(createLog.tenant).toBe(vnTenantId);

      expect(typeof loginResult.token).toBe('string');

      for (const log of logs.docs) {
        const serialized = JSON.stringify(log.metadata ?? {});
        expect(serialized).not.toContain(testPassword);
        expect(serialized).not.toContain(updatedPassword);
        expect(serialized).not.toContain(loginResult.token as string);
        expect(serialized).not.toMatch(
          /"(password|salt|hash|resetPasswordToken|resetPasswordExpiration|apiKey|apiKeyIndex|sessions|loginAttempts|lockUntil)"/i,
        );
      }
    });

    it('records create, update, and delete on pages, news, and media with tenant attribution', async () => {
      const page = await payload.create({
        collection: 'pages',
        overrideAccess: false,
        user: vnEditor,
        data: {
          title: `VN Audit Page ${runId}`,
          slug: `vn-audit-page-${runId}`,
          tenant: vnTenantId,
          reviewStatus: 'draft',
          _status: 'draft',
          published: false,
        },
      });

      await payload.update({
        collection: 'pages',
        overrideAccess: false,
        user: vnEditor,
        id: page.id,
        data: {
          title: `VN Audit Page Updated ${runId}`,
        },
      });

      await payload.delete({
        collection: 'pages',
        overrideAccess: false,
        user: vnEditor,
        id: page.id,
      });

      const news = await payload.create({
        collection: 'news',
        overrideAccess: false,
        user: vnEditor,
        data: {
          title: `VN Audit News ${runId}`,
          slug: `vn-audit-news-${runId}`,
          category: 'advisory',
          tenant: vnTenantId,
          reviewStatus: 'draft',
          _status: 'draft',
          published: false,
        },
      });

      await payload.update({
        collection: 'news',
        overrideAccess: false,
        user: vnEditor,
        id: news.id,
        data: {
          title: `VN Audit News Updated ${runId}`,
        },
      });

      await payload.delete({
        collection: 'news',
        overrideAccess: false,
        user: vnEditor,
        id: news.id,
      });

      const pngBuffer = await createSamplePngBuffer();
      const media = await payload.create({
        collection: 'media',
        overrideAccess: false,
        user: vnEditor,
        data: {
          alt: `VN Audit Media ${runId}`,
          tenant: vnTenantId,
        },
        file: {
          data: pngBuffer,
          mimetype: 'image/png',
          name: `audit-sample-${runId}.png`,
          size: pngBuffer.byteLength,
        },
      });
      createdMediaIds.push(media.id);

      await payload.update({
        collection: 'media',
        overrideAccess: false,
        user: vnEditor,
        id: media.id,
        data: {
          alt: `VN Audit Media Updated ${runId}`,
        },
      });

      await payload.delete({
        collection: 'media',
        overrideAccess: false,
        user: vnEditor,
        id: media.id,
      });

      for (const [slug, docId] of [
        ['pages', page.id],
        ['news', news.id],
        ['media', media.id],
      ] as const) {
        const logs = await payload.find({
          collection: 'audit-logs',
          overrideAccess: true,
          depth: 0,
          limit: 20,
          where: {
            and: [
              { targetCollection: { equals: slug } },
              { documentId: { equals: String(docId) } },
            ],
          },
        });

        expect(
          logs.docs.map((log) => log.action).toSorted(),
          `expected create/update/delete audit logs for ${slug}`,
        ).toEqual(['create', 'delete', 'update']);

        for (const log of logs.docs) {
          expect(log.actor).toBe(vnEditor.id);
          expect(log.actorEmail).toBe(vnEditor.email);
          expect(log.tenant).toBe(vnTenantId);
        }
      }
    });

    it('records forms and form-submissions mutations while redacting submitted PII values', async () => {
      const form = await payload.create({
        collection: 'forms',
        overrideAccess: false,
        user: vnEditor,
        data: {
          title: `VN Audit Form ${runId}`,
          slug: `vn-audit-form-${runId}`,
          tenant: vnTenantId,
          published: false,
          confirmationMessage: richTextMessage('Thank you for your submission.'),
          fields: [
            { blockType: 'text', name: 'fullName', label: 'Full Name', required: true },
            { blockType: 'email', name: 'email', label: 'Email', required: true },
            { blockType: 'text', name: 'phone', label: 'Phone', required: false },
          ],
        },
      });

      await payload.update({
        collection: 'forms',
        overrideAccess: false,
        user: vnEditor,
        id: form.id,
        data: {
          title: `VN Audit Form Updated ${runId}`,
        },
      });

      await payload.update({
        collection: 'forms',
        overrideAccess: false,
        user: vnReviewer,
        id: form.id,
        data: {
          published: true,
        },
      });

      const piiName = 'Nguyen Van Sensitive';
      const piiEmail = 'sensitive-shipper@example.com';
      const piiPhone = '+84-909-555-0199';

      const submission = await payload.create({
        collection: 'form-submissions',
        overrideAccess: false,
        data: {
          form: form.id,
          submissionData: [
            { field: 'fullName', value: piiName },
            { field: 'email', value: piiEmail },
            { field: 'phone', value: piiPhone },
          ],
        },
      });

      await payload.delete({
        collection: 'form-submissions',
        overrideAccess: false,
        user: globalAdmin,
        id: submission.id,
      });

      await payload.update({
        collection: 'forms',
        overrideAccess: false,
        user: vnReviewer,
        id: form.id,
        data: {
          published: false,
        },
      });

      await payload.delete({
        collection: 'forms',
        overrideAccess: false,
        user: vnEditor,
        id: form.id,
      });

      const formLogs = await payload.find({
        collection: 'audit-logs',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: {
          and: [
            { targetCollection: { equals: 'forms' } },
            { documentId: { equals: String(form.id) } },
          ],
        },
      });

      expect(new Set(formLogs.docs.map((log) => log.action))).toEqual(
        new Set(['create', 'delete', 'update']),
      );
      expect(formLogs.docs.every((log) => log.tenant === vnTenantId)).toBe(true);
      expect(formLogs.docs.find((log) => log.action === 'create')?.actor).toBe(vnEditor.id);
      expect(formLogs.docs.find((log) => log.action === 'delete')?.actor).toBe(vnEditor.id);

      const submissionLogs = await payload.find({
        collection: 'audit-logs',
        overrideAccess: true,
        depth: 0,
        limit: 20,
        where: {
          and: [
            { targetCollection: { equals: 'form-submissions' } },
            { documentId: { equals: String(submission.id) } },
          ],
        },
      });

      expect(submissionLogs.docs.map((log) => log.action).toSorted()).toEqual(['create', 'delete']);

      const createSubLog = submissionLogs.docs.find((log) => log.action === 'create')!;
      expect(createSubLog.actor).toBeNull();
      expect(createSubLog.actorEmail).toBeNull();
      expect(createSubLog.tenant).toBe(vnTenantId);

      const deleteSubLog = submissionLogs.docs.find((log) => log.action === 'delete')!;
      expect(deleteSubLog.actor).toBe(globalAdmin.id);
      expect(deleteSubLog.actorEmail).toBe(globalAdmin.email);
      expect(deleteSubLog.tenant).toBe(vnTenantId);

      for (const log of submissionLogs.docs) {
        const serialized = JSON.stringify(log.metadata ?? {});
        expect(serialized).not.toContain(piiName);
        expect(serialized).not.toContain(piiEmail);
        expect(serialized).not.toContain(piiPhone);
        const metadataData = (
          log.metadata as { data?: { submissionData?: Array<{ field: string; value: string }> } }
        )?.data;
        expect(metadataData?.submissionData).toEqual([
          { field: 'fullName', value: '[REDACTED]' },
          { field: 'email', value: '[REDACTED]' },
          { field: 'phone', value: '[REDACTED]' },
        ]);
      }
    });
  });

  describe('public read silence and secret sanitizer edge cases', () => {
    it('writes zero audit log records on public read queries', async () => {
      const before = await payload.count({
        collection: 'audit-logs',
        overrideAccess: true,
      });

      await payload.find({ collection: 'pages', overrideAccess: false });
      await payload.find({ collection: 'news', overrideAccess: false });
      await payload.find({ collection: 'forms', overrideAccess: false });
      await payload.find({ collection: 'media', overrideAccess: false });
      await payload.find({ collection: 'tenants', overrideAccess: false });

      const after = await payload.count({
        collection: 'audit-logs',
        overrideAccess: true,
      });

      expect(after.totalDocs).toBe(before.totalDocs);
    });

    it('strips nested secrets and safely handles circular references and deep objects', () => {
      const payloadWithCycle: Record<string, unknown> = {
        safe: 'ok',
        password: 'raw-password',
        salt: 'raw-salt',
        hash: 'raw-hash',
        token: 'raw-token',
        apiKey: 'raw-api-key',
        apiKeyIndex: 'raw-api-key-index',
        nested: {
          clientSecret: 'raw-secret',
          authorization: 'Bearer xyz',
          cookie: 'session=abc',
          label: 'visible',
        },
        deep: {
          l1: { l2: { l3: { l4: { l5: { l6: { l7: 'too-deep' } } } } } },
        },
      };
      payloadWithCycle.self = payloadWithCycle;

      const sanitized = sanitizeAuditMetadata(payloadWithCycle) as Record<string, unknown>;
      const serialized = JSON.stringify(sanitized);

      expect(sanitized.safe).toBe('ok');
      expect((sanitized.nested as Record<string, unknown>).label).toBe('visible');
      expect(sanitized.self).toBe('[CIRCULAR]');
      expect(serialized).toContain('[TRUNCATED]');

      for (const secretValue of [
        'raw-password',
        'raw-salt',
        'raw-hash',
        'raw-token',
        'raw-api-key',
        'raw-api-key-index',
        'raw-secret',
        'Bearer xyz',
        'session=abc',
        'too-deep',
      ]) {
        expect(serialized).not.toContain(secretValue);
      }
    });
  });

  describe('read access isolation', () => {
    it('allows Global Admin and Global Reviewer to read all logs, Country Reviewers only their tenant, and denies Editors/anonymous', async () => {
      const vnPage = await payload.create({
        collection: 'pages',
        overrideAccess: true,
        data: {
          title: `VN Iso Page ${runId}`,
          slug: `vn-iso-page-${runId}`,
          tenant: vnTenantId,
          reviewStatus: 'approved',
          _status: 'published',
          published: true,
        },
      });

      const jpPage = await payload.create({
        collection: 'pages',
        overrideAccess: true,
        data: {
          title: `JP Iso Page ${runId}`,
          slug: `jp-iso-page-${runId}`,
          tenant: jpTenantId,
          reviewStatus: 'approved',
          _status: 'published',
          published: true,
        },
      });

      const globalVisible = await payload.find({
        collection: 'audit-logs',
        overrideAccess: false,
        user: globalAdmin,
        depth: 0,
        limit: 200,
      });

      const globalPageDocIds = globalVisible.docs
        .filter((log) => log.targetCollection === 'pages')
        .map((log) => log.documentId);
      expect(globalPageDocIds).toContain(String(vnPage.id));
      expect(globalPageDocIds).toContain(String(jpPage.id));
      expect(globalVisible.docs.some((log) => log.tenant === null)).toBe(true);

      const globalReviewerVisible = await payload.find({
        collection: 'audit-logs',
        overrideAccess: false,
        user: globalReviewer,
        depth: 0,
        limit: 200,
      });
      const globalReviewerPageDocIds = globalReviewerVisible.docs
        .filter((log) => log.targetCollection === 'pages')
        .map((log) => log.documentId);
      expect(globalReviewerPageDocIds).toContain(String(vnPage.id));
      expect(globalReviewerPageDocIds).toContain(String(jpPage.id));

      const vnVisible = await payload.find({
        collection: 'audit-logs',
        overrideAccess: false,
        user: vnReviewer,
        depth: 0,
        limit: 200,
      });

      expect(vnVisible.docs.length).toBeGreaterThan(0);
      expect(vnVisible.docs.every((log) => log.tenant === vnTenantId)).toBe(true);
      const vnPageDocIds = vnVisible.docs
        .filter((log) => log.targetCollection === 'pages')
        .map((log) => log.documentId);
      expect(vnPageDocIds).toContain(String(vnPage.id));
      expect(vnPageDocIds).not.toContain(String(jpPage.id));

      const jpVisible = await payload.find({
        collection: 'audit-logs',
        overrideAccess: false,
        user: jpReviewer,
        depth: 0,
        limit: 200,
      });

      expect(jpVisible.docs.length).toBeGreaterThan(0);
      expect(jpVisible.docs.every((log) => log.tenant === jpTenantId)).toBe(true);
      const jpPageDocIds = jpVisible.docs
        .filter((log) => log.targetCollection === 'pages')
        .map((log) => log.documentId);
      expect(jpPageDocIds).toContain(String(jpPage.id));
      expect(jpPageDocIds).not.toContain(String(vnPage.id));

      await expect(
        payload.find({
          collection: 'audit-logs',
          overrideAccess: false,
          user: vnEditor,
        }),
      ).rejects.toThrow(/not allowed|forbidden/i);

      await expect(
        payload.find({
          collection: 'audit-logs',
          overrideAccess: false,
        }),
      ).rejects.toThrow(/not allowed|forbidden/i);
    });
  });
});
