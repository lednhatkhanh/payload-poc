import type { Payload } from 'payload';
import { getPayload } from 'payload';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import config from '../../src/payload.config.ts';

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

describe('CMS tenant-scoped localized forms & submissions boundary', () => {
  let payload: Payload;
  const runId = Date.now().toString(36);

  let vnTenantId: number;
  let jpTenantId: number;
  let globalAdminId: number;
  let vnEditorId: number;
  let vnReviewerId: number;
  let jpEditorId: number;
  let jpReviewerId: number;

  const createdFormIds: number[] = [];
  const createdSubmissionIds: number[] = [];

  beforeAll(async () => {
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam Forms ${runId}`,
        slug: `vn-forms-${runId}`,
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
        name: `Japan Forms ${runId}`,
        slug: `jp-forms-${runId}`,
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
        email: `forms-global-admin-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Global Admin',
        globalRoles: ['global-admin'],
      },
    });
    globalAdminId = globalAdmin.id;

    const vnEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `forms-vn-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Vietnam Editor',
        tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
      },
    });
    vnEditorId = vnEditor.id;

    const vnReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `forms-vn-reviewer-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Vietnam Reviewer',
        tenants: [{ tenant: vnTenantId, roles: ['reviewer'] }],
      },
    });
    vnReviewerId = vnReviewer.id;

    const jpEditor = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `forms-jp-editor-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Japan Editor',
        tenants: [{ tenant: jpTenantId, roles: ['editor'] }],
      },
    });
    jpEditorId = jpEditor.id;

    const jpReviewer = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        email: `forms-jp-reviewer-${runId}@example.com`,
        password: 'TestPassword123!',
        name: 'Japan Reviewer',
        tenants: [{ tenant: jpTenantId, roles: ['reviewer'] }],
      },
    });
    jpReviewerId = jpReviewer.id;
  });

  afterAll(async () => {
    for (const id of createdSubmissionIds) {
      await payload
        .delete({ collection: 'form-submissions', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdFormIds) {
      await payload
        .delete({ collection: 'forms', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of [globalAdminId, vnEditorId, vnReviewerId, jpEditorId, jpReviewerId]) {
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

  it('stores localized en/vi/ja form labels, submit button labels, and confirmation messages with English fallback', async () => {
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });
    const vnReviewer = await payload.findByID({
      collection: 'users',
      id: vnReviewerId,
      overrideAccess: true,
    });

    const createdForm = await payload.create({
      collection: 'forms',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        title: 'Vietnam B/L Amendment Request',
        published: false,
        submitButtonLabel: 'Submit Request',
        confirmationType: 'message',
        confirmationMessage: richTextMessage('Thank you. Your Vietnam B/L request is received.'),
        fields: [
          {
            blockType: 'text',
            name: 'blNumber',
            label: 'Bill of Lading Number',
            required: true,
          },
          {
            blockType: 'email',
            name: 'contactEmail',
            label: 'Contact Email',
            required: true,
          },
        ],
      },
    });
    createdFormIds.push(createdForm.id);

    await payload.update({
      collection: 'forms',
      id: createdForm.id,
      overrideAccess: false,
      user: vnReviewer,
      data: { published: true },
    });

    const enBlFieldId = createdForm.fields?.[0]?.id;
    const enEmailFieldId = createdForm.fields?.[1]?.id;

    // Update Vietnamese translation for title, submit label, confirmation, and first field label
    await payload.update({
      collection: 'forms',
      id: createdForm.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnEditor,
      data: {
        title: 'Yêu cầu chỉnh sửa Vận đơn Việt Nam',
        submitButtonLabel: 'Gửi yêu cầu',
        confirmationMessage: richTextMessage('Cảm ơn quý khách. Yêu cầu đã được tiếp nhận.'),
        fields: [
          {
            id: enBlFieldId,
            blockType: 'text',
            name: 'blNumber',
            label: 'Số Vận Đơn (B/L)',
            required: true,
          },
          {
            id: enEmailFieldId,
            blockType: 'email',
            name: 'contactEmail',
            label: 'Email liên hệ',
            required: true,
          },
        ],
      },
    });

    // Update Japanese translation partially (leave submitButtonLabel untranslated to test English fallback)
    await payload.update({
      collection: 'forms',
      id: createdForm.id,
      locale: 'ja',
      overrideAccess: false,
      user: vnEditor,
      data: {
        title: 'ベトナムB/L訂正依頼',
        confirmationMessage: richTextMessage('ベトナム窓口にて受付いたしました。'),
        fields: [
          {
            id: enBlFieldId,
            blockType: 'text',
            name: 'blNumber',
            label: 'B/L番号',
            required: true,
          },
          {
            id: enEmailFieldId,
            blockType: 'email',
            name: 'contactEmail',
            label: '連絡先メールアドレス',
            required: true,
          },
        ],
      },
    });

    const viForm = await payload.findByID({
      collection: 'forms',
      id: createdForm.id,
      locale: 'vi',
      overrideAccess: false,
    });
    expect(viForm.title).toBe('Yêu cầu chỉnh sửa Vận đơn Việt Nam');
    expect(viForm.submitButtonLabel).toBe('Gửi yêu cầu');
    expect(viForm.fields?.[0]).toMatchObject({ name: 'blNumber', label: 'Số Vận Đơn (B/L)' });

    const jaForm = await payload.findByID({
      collection: 'forms',
      id: createdForm.id,
      locale: 'ja',
      overrideAccess: false,
    });
    expect(jaForm.title).toBe('ベトナムB/L訂正依頼');
    expect(jaForm.submitButtonLabel).toBe('Submit Request');
    expect(jaForm.fields?.[0]).toMatchObject({ name: 'blNumber', label: 'B/L番号' });
  });

  it('allows unauthenticated submission to published forms, stamps tenant server-side ignoring spoofed tenant, and rejects unpublished forms', async () => {
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });
    const vnReviewer = await payload.findByID({
      collection: 'users',
      id: vnReviewerId,
      overrideAccess: true,
    });

    // Editor cannot publish a form directly
    await expect(
      payload.create({
        collection: 'forms',
        locale: 'en',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: vnTenantId,
          title: 'Blocked Published Form',
          published: true,
          confirmationType: 'message',
          confirmationMessage: richTextMessage('Blocked.'),
          fields: [],
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    const publishedForm = await payload.create({
      collection: 'forms',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        title: 'Vietnam Customer Inquiry',
        published: false,
        submitButtonLabel: 'Send Inquiry',
        confirmationType: 'message',
        confirmationMessage: richTextMessage('Inquiry submitted.'),
        fields: [
          {
            blockType: 'text',
            name: 'company',
            label: 'Company Name',
            required: true,
          },
        ],
      },
    });
    createdFormIds.push(publishedForm.id);

    await payload.update({
      collection: 'forms',
      id: publishedForm.id,
      overrideAccess: false,
      user: vnReviewer,
      data: { published: true },
    });

    const draftForm = await payload.create({
      collection: 'forms',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        title: 'Unpublished Draft Form',
        published: false,
        submitButtonLabel: 'Send',
        confirmationType: 'message',
        confirmationMessage: richTextMessage('Draft confirmation.'),
        fields: [
          {
            blockType: 'text',
            name: 'note',
            label: 'Note',
            required: false,
          },
        ],
      },
    });
    createdFormIds.push(draftForm.id);

    // Anonymous submission attempting to spoof tenant = jpTenantId
    const spoofedSubmission = await payload.create({
      collection: 'form-submissions',
      overrideAccess: false,
      data: {
        form: publishedForm.id,
        tenant: jpTenantId,
        submissionData: [{ field: 'company', value: 'Saigon Logistics' }],
      },
    });
    createdSubmissionIds.push(spoofedSubmission.id);

    // Tenant must be stamped server-side from the parent form (Vietnam, NOT spoofed Japan)
    const stampedTenantId =
      typeof spoofedSubmission.tenant === 'object' && spoofedSubmission.tenant !== null
        ? spoofedSubmission.tenant.id
        : spoofedSubmission.tenant;
    expect(stampedTenantId).toBe(vnTenantId);

    // Also exercise the REST route handler boundary (`POST /api/form-submissions`) so
    // `req.payloadAPI === 'REST'` behavior is verified for anonymous visitors.
    const { REST_POST } = await import('@payloadcms/next/routes');
    const postHandler = REST_POST(Promise.resolve(config));
    const restRequest = new Request('http://127.0.0.1:3001/api/form-submissions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        form: publishedForm.id,
        tenant: jpTenantId,
        submissionData: [{ field: 'company', value: 'Hai Phong Freight' }],
      }),
    });

    const restResponse = await postHandler(restRequest, {
      params: Promise.resolve({ slug: ['form-submissions'] }),
    });
    expect(restResponse.status).toBe(201);
    const restJson = (await restResponse.json()) as {
      doc: { id: number; tenant: number | { id: number } };
    };
    createdSubmissionIds.push(restJson.doc.id);
    const restTenantId =
      typeof restJson.doc.tenant === 'object' && restJson.doc.tenant !== null
        ? restJson.doc.tenant.id
        : restJson.doc.tenant;
    expect(restTenantId).toBe(vnTenantId);

    // Anonymous visitors cannot read form submissions
    await expect(
      payload.find({
        collection: 'form-submissions',
        overrideAccess: false,
      }),
    ).rejects.toThrow(/not allowed/i);

    // Anonymous visitors cannot read or submit unpublished forms
    const anonForms = await payload.find({
      collection: 'forms',
      overrideAccess: false,
      where: {
        id: {
          in: [publishedForm.id, draftForm.id],
        },
      },
    });
    expect(anonForms.docs.map((doc) => doc.id)).toEqual([publishedForm.id]);

    await expect(
      payload.create({
        collection: 'form-submissions',
        overrideAccess: false,
        data: {
          form: draftForm.id,
          submissionData: [{ field: 'note', value: 'Should fail' }],
        },
      }),
    ).rejects.toThrow(/invalid/i);
  });

  it('isolates forms and form-submissions to assigned country tenant while Global Admin views all tenants', async () => {
    const globalAdmin = await payload.findByID({
      collection: 'users',
      id: globalAdminId,
      overrideAccess: true,
    });
    const vnEditor = await payload.findByID({
      collection: 'users',
      id: vnEditorId,
      overrideAccess: true,
    });
    const vnReviewer = await payload.findByID({
      collection: 'users',
      id: vnReviewerId,
      overrideAccess: true,
    });
    const jpEditor = await payload.findByID({
      collection: 'users',
      id: jpEditorId,
      overrideAccess: true,
    });
    const jpReviewer = await payload.findByID({
      collection: 'users',
      id: jpReviewerId,
      overrideAccess: true,
    });

    const vnForm = await payload.create({
      collection: 'forms',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        title: `VN Isolated Form ${runId}`,
        published: false,
        submitButtonLabel: 'Submit',
        confirmationType: 'message',
        confirmationMessage: richTextMessage('VN received.'),
        fields: [{ blockType: 'text', name: 'subject', label: 'Subject', required: true }],
      },
    });
    createdFormIds.push(vnForm.id);

    await payload.update({
      collection: 'forms',
      id: vnForm.id,
      overrideAccess: false,
      user: vnReviewer,
      data: { published: true },
    });

    const jpForm = await payload.create({
      collection: 'forms',
      overrideAccess: false,
      user: jpEditor,
      data: {
        tenant: jpTenantId,
        title: `JP Isolated Form ${runId}`,
        published: false,
        submitButtonLabel: 'Submit',
        confirmationType: 'message',
        confirmationMessage: richTextMessage('JP received.'),
        fields: [{ blockType: 'text', name: 'subject', label: 'Subject', required: true }],
      },
    });
    createdFormIds.push(jpForm.id);

    await payload.update({
      collection: 'forms',
      id: jpForm.id,
      overrideAccess: false,
      user: jpReviewer,
      data: { published: true },
    });

    const vnSub = await payload.create({
      collection: 'form-submissions',
      overrideAccess: false,
      data: {
        form: vnForm.id,
        submissionData: [{ field: 'subject', value: 'VN inquiry' }],
      },
    });
    createdSubmissionIds.push(vnSub.id);

    const jpSub = await payload.create({
      collection: 'form-submissions',
      overrideAccess: false,
      data: {
        form: jpForm.id,
        submissionData: [{ field: 'subject', value: 'JP inquiry' }],
      },
    });
    createdSubmissionIds.push(jpSub.id);

    // Vietnam Editor only sees Vietnam form and is denied form-submissions
    const vnForms = await payload.find({
      collection: 'forms',
      overrideAccess: false,
      user: vnEditor,
      where: { id: { in: [vnForm.id, jpForm.id] } },
    });
    expect(vnForms.docs.map((doc) => doc.id)).toEqual([vnForm.id]);

    await expect(
      payload.find({
        collection: 'form-submissions',
        overrideAccess: false,
        user: vnEditor,
        where: { id: { in: [vnSub.id, jpSub.id] } },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Vietnam Reviewer only sees Vietnam submission; Japan Reviewer only sees Japan submission
    const vnSubs = await payload.find({
      collection: 'form-submissions',
      overrideAccess: false,
      user: vnReviewer,
      where: { id: { in: [vnSub.id, jpSub.id] } },
    });
    expect(vnSubs.docs.map((doc) => doc.id)).toEqual([vnSub.id]);

    const jpSubs = await payload.find({
      collection: 'form-submissions',
      overrideAccess: false,
      user: jpReviewer,
      where: { id: { in: [vnSub.id, jpSub.id] } },
    });
    expect(jpSubs.docs.map((doc) => doc.id)).toEqual([jpSub.id]);

    // Vietnam Editor cannot update or delete Japan form or delete Japan submission
    await expect(
      payload.update({
        collection: 'forms',
        id: jpForm.id,
        overrideAccess: false,
        user: vnEditor,
        data: { title: 'Hijacked' },
      }),
    ).rejects.toThrow(/not allowed/i);

    await expect(
      payload.delete({
        collection: 'form-submissions',
        id: jpSub.id,
        overrideAccess: false,
        user: vnEditor,
      }),
    ).rejects.toThrow(/not allowed/i);

    // Vietnam Editor cannot create a form for Japan
    await expect(
      payload.create({
        collection: 'forms',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: jpTenantId,
          title: 'Rogue JP Form',
          published: true,
          confirmationType: 'message',
          confirmationMessage: richTextMessage('Nope.'),
          fields: [],
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Global Admin sees both Vietnam and Japan forms and submissions
    const adminForms = await payload.find({
      collection: 'forms',
      overrideAccess: false,
      user: globalAdmin,
      where: { id: { in: [vnForm.id, jpForm.id] } },
    });
    expect(adminForms.docs).toHaveLength(2);

    const adminSubs = await payload.find({
      collection: 'form-submissions',
      overrideAccess: false,
      user: globalAdmin,
      where: { id: { in: [vnSub.id, jpSub.id] } },
    });
    expect(adminSubs.docs).toHaveLength(2);
  });
});
