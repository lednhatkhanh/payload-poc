// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import {
  authHeaders,
  cmsCreate,
  cmsDelete,
  cmsFind,
  getTenantIdBySlug,
  loginCmsApi,
} from '../../helpers/cms-api.ts';

type AuditLogDoc = {
  action: string;
  id: number;
  metadata?: Record<string, unknown> | null;
  targetCollection: string;
  tenant?: number | { id: number } | null;
};

test.describe('CMS Admin, 7-Role RBAC & Audit Logs', () => {
  test('audit-logs-immutability-and-redaction', async ({
    cmsUrl,
    loginToCmsAdmin,
    page,
    request,
  }) => {
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnReviewer = await loginCmsApi(request, DEMO_USERS.vnReviewer);
    const vnEditor = await loginCmsApi(request, DEMO_USERS.vnEditor);
    const vnTenantId = await getTenantIdBySlug(request, 'vn', admin.token);

    let createdSubmissionId: number | null = null;

    try {
      // 1. Open /admin/collections/audit-logs as global-admin and verify read-only UI
      await loginToCmsAdmin(page, DEMO_USERS.globalAdmin);
      await page.goto(`${cmsUrl}/admin/collections/audit-logs`);
      await expect(page.getByRole('heading', { level: 1, name: /Audit Logs/i })).toBeVisible();
      await expect(page.getByRole('link', { name: /Create New/i })).toHaveCount(0);

      // 2. Verify POST/PATCH/DELETE on /api/audit-logs are rejected (403)
      const existingLogs = await cmsFind<AuditLogDoc>(request, 'audit-logs', {
        params: { limit: 20, sort: '-timestamp' },
        token: admin.token,
      });
      expect(existingLogs.totalDocs).toBeGreaterThan(0);
      const firstLogId = existingLogs.docs[0]?.id;
      expect(firstLogId).toBeTruthy();

      const createRes = await cmsCreate(
        request,
        'audit-logs',
        {
          action: 'create',
          documentId: 'tampered',
          targetCollection: 'pages',
          timestamp: new Date().toISOString(),
        },
        { token: admin.token },
      );
      expect(createRes.status()).toBe(403);

      const patchRes = await request.patch(`${cmsUrl}/api/audit-logs/${firstLogId}`, {
        data: { action: 'delete' },
        headers: authHeaders(admin.token),
      });
      expect(patchRes.status()).toBe(403);

      const deleteRes = await cmsDelete(request, 'audit-logs', firstLogId!, admin.token);
      expect(deleteRes.status()).toBe(403);

      // 3. Verify sensitive auth keys are stripped on users login audit entries
      const loginLogs = await cmsFind<AuditLogDoc>(request, 'audit-logs', {
        params: {
          limit: 5,
          sort: '-timestamp',
          'where[action][equals]': 'login',
          'where[targetCollection][equals]': 'users',
        },
        token: admin.token,
      });
      expect(loginLogs.docs.length).toBeGreaterThan(0);
      const loginMeta = JSON.stringify(loginLogs.docs[0]?.metadata ?? {});
      for (const forbiddenKey of ['"password"', '"salt"', '"hash"', '"token"', '"apiKey"']) {
        expect(loginMeta).not.toContain(forbiddenKey);
      }

      // Create a form submission and verify PII values are redacted to '[REDACTED]' in audit logs
      const vnForms = await cmsFind<{ id: number }>(request, 'forms', {
        params: { limit: 1, 'where[slug][equals]': 'vn-bl-amendment' },
        token: admin.token,
      });
      const subRes = await cmsCreate(request, 'form-submissions', {
        form: vnForms.docs[0]!.id,
        submissionData: [
          { field: 'blNumber', value: `AUDITBL${Date.now()}` },
          { field: 'contactEmail', value: 'secret-pii@example.com' },
          { field: 'amendmentNotes', value: 'Confidential note' },
        ],
      });
      expect(subRes.status()).toBe(201);
      createdSubmissionId = ((await subRes.json()) as { doc: { id: number } }).doc.id;

      const subLogs = await cmsFind<AuditLogDoc>(request, 'audit-logs', {
        params: {
          limit: 5,
          sort: '-timestamp',
          'where[documentId][equals]': String(createdSubmissionId),
          'where[targetCollection][equals]': 'form-submissions',
        },
        token: admin.token,
      });
      expect(subLogs.docs.length).toBeGreaterThan(0);
      const subMeta = JSON.stringify(subLogs.docs[0]?.metadata ?? {});
      expect(subMeta).toContain('[REDACTED]');
      expect(subMeta).not.toContain('secret-pii@example.com');

      // 4. Verify vn-reviewer sees only vn-scoped logs, and vn-editor receives 403
      const vnLogs = await cmsFind<AuditLogDoc>(request, 'audit-logs', {
        params: { limit: 50, sort: '-timestamp' },
        token: vnReviewer.token,
      });
      expect(vnLogs.docs.length).toBeGreaterThan(0);
      for (const doc of vnLogs.docs) {
        const tenantId = typeof doc.tenant === 'object' && doc.tenant ? doc.tenant.id : doc.tenant;
        expect(tenantId).toBe(vnTenantId);
      }

      const editorLogsRes = await request.get(`${cmsUrl}/api/audit-logs`, {
        headers: authHeaders(vnEditor.token),
      });
      expect(editorLogsRes.status()).toBe(403);
    } finally {
      if (createdSubmissionId !== null) {
        await cmsDelete(request, 'form-submissions', createdSubmissionId, admin.token);
      }
    }
  });
});
