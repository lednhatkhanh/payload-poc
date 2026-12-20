import type { Payload } from 'payload';
import { getPayload } from 'payload';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { User } from '../../../../packages/payload-types/src/payload-types.ts';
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

describe('7-role RBAC model, strict four-eyes reviewer, and translator locale enforcement', () => {
  let payload: Payload;
  const runId = `rbac-${Date.now().toString(36)}`;

  let vnTenantId: number;
  let jpTenantId: number;

  let globalAdmin: User;
  let globalEditor: User;
  let globalReviewer: User;
  let globalTranslator: User;
  let vnEditor: User;
  let vnReviewer: User;
  let vnTranslator: User;
  let noLocaleTranslator: User;
  let dualEditorReviewer: User;
  let dualReviewerTranslator: User;

  const createdUserIds: number[] = [];
  const createdTenantIds: number[] = [];
  const createdPageIds: number[] = [];
  const createdNewsIds: number[] = [];
  const createdMediaIds: number[] = [];
  const createdFormIds: number[] = [];
  const createdSubmissionIds: number[] = [];
  const createdSettingsIds: number[] = [];
  const createdNavIds: number[] = [];

  async function createUser(data: {
    allowedLocales?: ('en' | 'vi' | 'ja')[];
    email: string;
    globalRoles?: ('global-admin' | 'global-editor' | 'global-reviewer' | 'global-translator')[];
    name: string;
    tenants?: Array<{ roles: ('editor' | 'reviewer' | 'translator')[]; tenant: number }>;
  }): Promise<User> {
    const user = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        ...data,
        password: 'TestPassword123!',
      },
    });
    createdUserIds.push(user.id);
    return { ...user, collection: 'users' as const } as User;
  }

  beforeAll(async () => {
    payload = await getPayload({ config });

    const vnTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Vietnam RBAC ${runId}`,
        slug: `vn-${runId}`,
        countryCode: 'VN',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'vi'],
      },
    });
    vnTenantId = vnTenant.id;
    createdTenantIds.push(vnTenantId);

    const jpTenant = await payload.create({
      collection: 'tenants',
      overrideAccess: true,
      data: {
        name: `Japan RBAC ${runId}`,
        slug: `jp-${runId}`,
        countryCode: 'JP',
        region: 'asia',
        isGlobal: false,
        defaultLocale: 'en',
        enabledLocales: ['en', 'ja'],
      },
    });
    jpTenantId = jpTenant.id;
    createdTenantIds.push(jpTenantId);

    globalAdmin = await createUser({
      email: `admin-${runId}@example.com`,
      name: 'Global Admin',
      globalRoles: ['global-admin'],
    });
    globalEditor = await createUser({
      email: `global-editor-${runId}@example.com`,
      name: 'Global Editor',
      globalRoles: ['global-editor'],
    });
    globalReviewer = await createUser({
      email: `global-reviewer-${runId}@example.com`,
      name: 'Global Reviewer',
      globalRoles: ['global-reviewer'],
    });
    globalTranslator = await createUser({
      email: `global-translator-${runId}@example.com`,
      name: 'Global Translator',
      globalRoles: ['global-translator'],
      allowedLocales: ['vi', 'ja'],
    });
    vnEditor = await createUser({
      email: `vn-editor-${runId}@example.com`,
      name: 'VN Editor',
      tenants: [{ tenant: vnTenantId, roles: ['editor'] }],
    });
    vnReviewer = await createUser({
      email: `vn-reviewer-${runId}@example.com`,
      name: 'VN Reviewer',
      tenants: [{ tenant: vnTenantId, roles: ['reviewer'] }],
    });
    vnTranslator = await createUser({
      email: `vn-translator-${runId}@example.com`,
      name: 'VN Translator',
      tenants: [{ tenant: vnTenantId, roles: ['translator'] }],
      allowedLocales: ['vi'],
    });
    noLocaleTranslator = await createUser({
      email: `no-locale-translator-${runId}@example.com`,
      name: 'No Locale Translator',
      tenants: [{ tenant: vnTenantId, roles: ['translator'] }],
    });
    dualEditorReviewer = await createUser({
      email: `dual-ed-rev-${runId}@example.com`,
      name: 'VN Editor + JP Reviewer',
      tenants: [
        { tenant: vnTenantId, roles: ['editor'] },
        { tenant: jpTenantId, roles: ['reviewer'] },
      ],
    });
    dualReviewerTranslator = await createUser({
      email: `dual-rev-tr-${runId}@example.com`,
      name: 'VN Reviewer + Translator',
      tenants: [{ tenant: vnTenantId, roles: ['reviewer', 'translator'] }],
      allowedLocales: ['vi'],
    });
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
    for (const id of createdPageIds) {
      await payload
        .delete({ collection: 'pages', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdNewsIds) {
      await payload.delete({ collection: 'news', id, overrideAccess: true }).catch(() => undefined);
    }
    for (const id of createdMediaIds) {
      await payload
        .delete({ collection: 'media', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdSettingsIds) {
      await payload
        .delete({ collection: 'site-settings', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdNavIds) {
      await payload
        .delete({ collection: 'navigation', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdUserIds) {
      await payload
        .delete({ collection: 'users', id, overrideAccess: true })
        .catch(() => undefined);
    }
    for (const id of createdTenantIds) {
      await payload
        .delete({ collection: 'tenants', id, overrideAccess: true })
        .catch(() => undefined);
    }

    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  });

  it('enforces Global Editor cross-tenant authoring, draft-only delete, and denies publish/audit/submissions', async () => {
    const vnDraft = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: globalEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `ge-vn-draft-${runId}`,
        title: 'Global Editor VN Draft',
      },
    });
    createdPageIds.push(vnDraft.id);

    const jpDraft = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: globalEditor,
      draft: true,
      data: {
        tenant: jpTenantId,
        slug: `ge-jp-draft-${runId}`,
        title: 'Global Editor JP Draft',
      },
    });
    createdPageIds.push(jpDraft.id);

    // Blocked from publishing
    await expect(
      payload.update({
        collection: 'pages',
        id: vnDraft.id,
        overrideAccess: false,
        user: globalEditor,
        data: { _status: 'published' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Can delete unpublished draft
    const deletedDraft = await payload.delete({
      collection: 'pages',
      id: jpDraft.id,
      overrideAccess: false,
      user: globalEditor,
    });
    expect(deletedDraft.id).toBe(jpDraft.id);

    // Reviewer publishes VN page -> Editor cannot edit live or delete published
    await payload.update({
      collection: 'pages',
      id: vnDraft.id,
      overrideAccess: false,
      user: globalReviewer,
      data: { reviewStatus: 'approved', _status: 'published' },
    });

    await expect(
      payload.update({
        collection: 'pages',
        id: vnDraft.id,
        overrideAccess: false,
        user: globalEditor,
        data: { title: 'Live Edit Attempt' },
      }),
    ).rejects.toThrow(/draft|forbidden|cannot|not allowed/i);

    await expect(
      payload.delete({
        collection: 'pages',
        id: vnDraft.id,
        overrideAccess: false,
        user: globalEditor,
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Global Editor cannot read audit-logs or form-submissions
    await expect(
      payload.find({ collection: 'audit-logs', overrideAccess: false, user: globalEditor }),
    ).rejects.toThrow(/not allowed|forbidden/i);
    await expect(
      payload.find({ collection: 'form-submissions', overrideAccess: false, user: globalEditor }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Global Editor can directly manage site-settings and navigation
    const vnSettings = await payload.create({
      collection: 'site-settings',
      overrideAccess: false,
      user: globalEditor,
      data: {
        tenant: vnTenantId,
        siteTitle: 'ONE Vietnam',
        supportEmail: 'vn@example.com',
      },
    });
    createdSettingsIds.push(vnSettings.id);

    const vnNav = await payload.create({
      collection: 'navigation',
      overrideAccess: false,
      user: globalEditor,
      data: {
        tenant: vnTenantId,
        items: [{ label: 'Schedules', href: '/local-information/vn#schedules' }],
      },
    });
    createdNavIds.push(vnNav.id);
  });

  it('enforces strict four-eyes Reviewer (cannot create or edit content, only review/publish/delete)', async () => {
    const pngBuffer = await createSamplePngBuffer();

    // Cannot create pages, news, media, site-settings, navigation, forms
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        user: globalReviewer,
        draft: true,
        data: { tenant: vnTenantId, slug: `rev-page-${runId}`, title: 'Nope' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    await expect(
      payload.create({
        collection: 'news',
        overrideAccess: false,
        user: vnReviewer,
        draft: true,
        data: {
          tenant: vnTenantId,
          slug: `rev-news-${runId}`,
          title: 'Nope',
          category: 'advisory',
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    await expect(
      payload.create({
        collection: 'media',
        overrideAccess: false,
        user: vnReviewer,
        data: { tenant: vnTenantId, alt: 'Nope' },
        file: {
          data: pngBuffer,
          mimetype: 'image/png',
          name: `rev-${runId}.png`,
          size: pngBuffer.byteLength,
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    await expect(
      payload.create({
        collection: 'forms',
        overrideAccess: false,
        user: vnReviewer,
        data: {
          tenant: vnTenantId,
          title: 'Reviewer Form',
          published: false,
          confirmationType: 'message',
          confirmationMessage: richTextMessage('ok'),
          fields: [],
        },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Editor creates page + form + submission
    const page = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `four-eyes-page-${runId}`,
        title: 'Four Eyes Title',
        reviewStatus: 'in_review',
      },
    });
    createdPageIds.push(page.id);

    // Reviewer CANNOT modify content/structural fields
    await expect(
      payload.update({
        collection: 'pages',
        id: page.id,
        overrideAccess: false,
        user: vnReviewer,
        draft: true,
        data: { title: 'Reviewer Rewrite' },
      }),
    ).rejects.toThrow(/cannot be modified|reviewers may only/i);

    await expect(
      payload.update({
        collection: 'pages',
        id: page.id,
        overrideAccess: false,
        user: vnReviewer,
        draft: true,
        data: { slug: `tampered-${runId}` },
      }),
    ).rejects.toThrow(/cannot be modified|reviewers may only/i);

    // Reviewer CAN approve and publish with reviewNotes
    const published = await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnReviewer,
      data: {
        reviewStatus: 'approved',
        reviewNotes: 'Approved strictly via four-eyes.',
        _status: 'published',
      },
    });
    expect(published._status).toBe('published');
    expect(published.published).toBe(true);

    const form = await payload.create({
      collection: 'forms',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        slug: `four-eyes-form-${runId}`,
        title: 'Four Eyes Form',
        published: false,
        confirmationType: 'message',
        confirmationMessage: richTextMessage('Received'),
        fields: [{ blockType: 'text', name: 'company', label: 'Company', required: true }],
      },
    });
    createdFormIds.push(form.id);

    // Reviewer CANNOT edit form title/fields, CAN toggle published
    await expect(
      payload.update({
        collection: 'forms',
        id: form.id,
        overrideAccess: false,
        user: vnReviewer,
        data: { title: 'Tampered Form' },
      }),
    ).rejects.toThrow(/cannot be modified|reviewers may only/i);

    const publishedForm = await payload.update({
      collection: 'forms',
      id: form.id,
      overrideAccess: false,
      user: vnReviewer,
      data: { published: true },
    });
    expect(publishedForm.published).toBe(true);

    const sub = await payload.create({
      collection: 'form-submissions',
      overrideAccess: false,
      data: {
        form: form.id,
        submissionData: [{ field: 'company', value: 'Acme Shipping' }],
      },
    });
    createdSubmissionIds.push(sub.id);

    // Reviewer can read submissions in scope but CANNOT delete them
    const visibleSubs = await payload.find({
      collection: 'form-submissions',
      overrideAccess: false,
      user: vnReviewer,
      where: { id: { equals: sub.id } },
    });
    expect(visibleSubs.docs).toHaveLength(1);

    await expect(
      payload.delete({
        collection: 'form-submissions',
        id: sub.id,
        overrideAccess: false,
        user: vnReviewer,
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Only Global Admin can delete form-submissions
    await payload.delete({
      collection: 'form-submissions',
      id: sub.id,
      overrideAccess: false,
      user: globalAdmin,
    });
    createdSubmissionIds.pop();

    // Reviewer CAN delete published page and form
    await payload.delete({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnReviewer,
    });
    createdPageIds.splice(createdPageIds.indexOf(page.id), 1);

    await payload.delete({
      collection: 'forms',
      id: form.id,
      overrideAccess: false,
      user: vnReviewer,
    });
    createdFormIds.splice(createdFormIds.indexOf(form.id), 1);
  });

  it('enforces Translator allowedLocales, localized-only diffs, and blocks create/delete/publish/PII', async () => {
    const pngBuffer = await createSamplePngBuffer();

    const vnPage = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `tr-page-${runId}`,
        title: 'Port Operations',
        summary: 'English summary',
      },
    });
    createdPageIds.push(vnPage.id);

    await payload.update({
      collection: 'pages',
      id: vnPage.id,
      overrideAccess: false,
      user: vnReviewer,
      data: { reviewStatus: 'approved', _status: 'published' },
    });

    const jpPage = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: false,
      user: globalEditor,
      draft: true,
      data: {
        tenant: jpTenantId,
        slug: `tr-jp-page-${runId}`,
        title: 'Japan Operations',
      },
    });
    createdPageIds.push(jpPage.id);

    const vnMedia = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: { tenant: vnTenantId, alt: 'Cat Lai crane', caption: 'Ho Chi Minh City' },
      file: {
        data: pngBuffer,
        mimetype: 'image/png',
        name: `tr-media-${runId}.png`,
        size: pngBuffer.byteLength,
      },
    });
    createdMediaIds.push(vnMedia.id);

    const existingNavs = await payload.find({
      collection: 'navigation',
      locale: 'en',
      overrideAccess: true,
      where: { tenant: { equals: vnTenantId } },
    });
    const vnNav =
      existingNavs.docs[0] ??
      (await payload.create({
        collection: 'navigation',
        locale: 'en',
        overrideAccess: false,
        user: vnEditor,
        data: {
          tenant: vnTenantId,
          items: [{ label: 'Schedules', href: '/local-information/vn#schedules' }],
        },
      }));
    if (!existingNavs.docs[0]) {
      createdNavIds.push(vnNav.id);
    }

    const vnForm = await payload.create({
      collection: 'forms',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      data: {
        tenant: vnTenantId,
        slug: `tr-form-${runId}`,
        title: 'Vietnam Inquiry',
        published: false,
        confirmationType: 'message',
        confirmationMessage: richTextMessage('Thank you'),
        fields: [{ blockType: 'text', name: 'subject', label: 'Subject', required: true }],
      },
    });
    createdFormIds.push(vnForm.id);

    // Global Translator (vi, ja) can translate across VN and JP
    const globalVi = await payload.update({
      collection: 'pages',
      id: vnPage.id,
      locale: 'vi',
      draft: true,
      overrideAccess: false,
      user: globalTranslator,
      data: {
        title: 'Hoạt động cảng',
        reviewStatus: 'in_review',
      },
    });
    expect(globalVi.title).toBe('Hoạt động cảng');

    const globalJa = await payload.update({
      collection: 'pages',
      id: jpPage.id,
      locale: 'ja',
      draft: true,
      overrideAccess: false,
      user: globalTranslator,
      data: { title: '港湾オペレーション' },
    });
    expect(globalJa.title).toBe('港湾オペレーション');

    // VN Translator (vi only) blocked on en, ja, all, and JP tenant
    for (const badLocale of ['en', 'ja', 'all'] as const) {
      await expect(
        payload.update({
          collection: 'pages',
          id: vnPage.id,
          locale: badLocale as 'en' | 'ja' | 'vi',
          draft: true,
          overrideAccess: false,
          user: vnTranslator,
          data: { title: `Blocked ${badLocale}` },
        }),
      ).rejects.toThrow(/not allowed|forbidden|locale/i);
    }

    await expect(
      payload.update({
        collection: 'pages',
        id: jpPage.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: vnTranslator,
        data: { title: 'Cross tenant blocked' },
      }),
    ).rejects.toThrow(/not allowed|forbidden/i);

    // Translator with no allowedLocales fails closed
    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: noLocaleTranslator,
        data: { title: 'No locale blocked' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|locale/i);

    // VN Translator blocked from non-localized fields & structural changes
    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: vnTranslator,
        data: { slug: `tampered-${runId}` },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: vnTranslator,
        data: { reviewNotes: 'Trying to spoof reviewer note' },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    await expect(
      payload.update({
        collection: 'media',
        id: vnMedia.id,
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        data: { alt: 'Cần cẩu Cát Lái', focalX: 10 },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    // Media localized alt/caption allowed
    const translatedMedia = await payload.update({
      collection: 'media',
      id: vnMedia.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnTranslator,
      data: { alt: 'Cần cẩu Cát Lái' },
    });
    expect(translatedMedia.alt).toBe('Cần cẩu Cát Lái');

    // Navigation: label translation allowed; href change and row add blocked
    const navItemId = vnNav.items?.[0]?.id;
    const translatedNav = await payload.update({
      collection: 'navigation',
      id: vnNav.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnTranslator,
      data: {
        items: [{ id: navItemId, label: 'Lịch trình', href: '/local-information/vn#schedules' }],
      },
    });
    expect(translatedNav.items?.[0]?.label).toBe('Lịch trình');

    await expect(
      payload.update({
        collection: 'navigation',
        id: vnNav.id,
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        data: {
          items: [{ id: navItemId, label: 'Lịch trình', href: '/evil' }],
        },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    await expect(
      payload.update({
        collection: 'navigation',
        id: vnNav.id,
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        data: {
          items: [
            { id: navItemId, label: 'Lịch trình', href: '/local-information/vn#schedules' },
            { label: 'Extra', href: '/extra' },
          ],
        },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    // Forms: label translation allowed; slug/published/field rename blocked
    const formFieldId = vnForm.fields?.[0]?.id;
    const translatedForm = await payload.update({
      collection: 'forms',
      id: vnForm.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnTranslator,
      data: {
        title: 'Yêu cầu Việt Nam',
        confirmationMessage: richTextMessage('Cảm ơn quý khách'),
        fields: [
          { id: formFieldId, blockType: 'text', name: 'subject', label: 'Chủ đề', required: true },
        ],
      },
    });
    expect(translatedForm.title).toBe('Yêu cầu Việt Nam');

    await expect(
      payload.update({
        collection: 'forms',
        id: vnForm.id,
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        data: { published: true },
      }),
    ).rejects.toThrow(/only reviewers|cannot|forbidden|not allowed/i);

    await expect(
      payload.update({
        collection: 'forms',
        id: vnForm.id,
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        data: {
          fields: [
            {
              id: formFieldId,
              blockType: 'text',
              name: 'renamedField',
              label: 'Chủ đề',
              required: true,
            },
          ],
        },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);

    // Translators cannot create or delete
    await expect(
      payload.create({
        collection: 'pages',
        locale: 'vi',
        overrideAccess: false,
        user: vnTranslator,
        draft: true,
        data: { tenant: vnTenantId, slug: `tr-create-${runId}`, title: 'Blocked' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    await expect(
      payload.delete({
        collection: 'pages',
        id: vnPage.id,
        overrideAccess: false,
        user: vnTranslator,
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);
  });

  it('composes multiple roles additively per tenant and per capability', async () => {
    // dualEditorReviewer: editor on VN, reviewer on JP
    const vnPage = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: dualEditorReviewer,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `dual-vn-${runId}`,
        title: 'Dual VN Draft',
      },
    });
    createdPageIds.push(vnPage.id);

    // Cannot publish VN (editor only on VN)
    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        overrideAccess: false,
        user: dualEditorReviewer,
        data: { _status: 'published' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Cannot create on JP (reviewer only on JP)
    await expect(
      payload.create({
        collection: 'pages',
        overrideAccess: false,
        user: dualEditorReviewer,
        draft: true,
        data: { tenant: jpTenantId, slug: `dual-jp-nope-${runId}`, title: 'Nope' },
      }),
    ).rejects.toThrow(/not allowed|forbidden|cannot/i);

    // Can approve/publish JP page created by Global Editor
    const jpPage = await payload.create({
      collection: 'pages',
      overrideAccess: false,
      user: globalEditor,
      draft: true,
      data: {
        tenant: jpTenantId,
        slug: `dual-jp-${runId}`,
        title: 'Dual JP Draft',
        reviewStatus: 'in_review',
      },
    });
    createdPageIds.push(jpPage.id);

    const jpPublished = await payload.update({
      collection: 'pages',
      id: jpPage.id,
      overrideAccess: false,
      user: dualEditorReviewer,
      data: { reviewStatus: 'approved', _status: 'published' },
    });
    expect(jpPublished._status).toBe('published');

    // dualReviewerTranslator: reviewer + translator (vi only) on VN
    // Can approve/publish in `en` without hitting allowedLocales
    const publishedEn = await payload.update({
      collection: 'pages',
      id: vnPage.id,
      locale: 'en',
      overrideAccess: false,
      user: dualReviewerTranslator,
      data: {
        reviewStatus: 'approved',
        reviewNotes: 'Approved in en',
        _status: 'published',
      },
    });
    expect(publishedEn._status).toBe('published');

    // Can translate `vi`
    const translatedVi = await payload.update({
      collection: 'pages',
      id: vnPage.id,
      locale: 'vi',
      draft: true,
      overrideAccess: false,
      user: dualReviewerTranslator,
      data: { title: 'Bản nháp VN' },
    });
    expect(translatedVi.title).toBe('Bản nháp VN');

    // Blocked from translating `ja` or modifying `slug`
    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        locale: 'ja',
        draft: true,
        overrideAccess: false,
        user: dualReviewerTranslator,
        data: { title: '日本語不可' },
      }),
    ).rejects.toThrow(/assigned locales|not allowed|forbidden/i);

    await expect(
      payload.update({
        collection: 'pages',
        id: vnPage.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: dualReviewerTranslator,
        data: { slug: `dual-tampered-${runId}` },
      }),
    ).rejects.toThrow(/cannot be modified|translators may only/i);
  });

  it('allows draft autosave payloads carrying unchanged changes_requested or approved status', async () => {
    const page = await payload.create({
      collection: 'pages',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        slug: `autosave-${runId}`,
        title: 'Initial Draft',
        reviewStatus: 'in_review',
      },
    });
    createdPageIds.push(page.id);

    // Reviewer requests changes
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnReviewer,
      draft: true,
      data: {
        reviewStatus: 'changes_requested',
        reviewNotes: 'Clarify cut-off time',
      },
    });

    // Editor saves draft edit while form still carries unchanged reviewStatus: 'changes_requested'
    const editorAutosave = await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        title: 'Updated Draft After Feedback',
        reviewStatus: 'changes_requested',
        _status: 'draft',
      },
    });
    expect(editorAutosave.title).toBe('Updated Draft After Feedback');
    expect(editorAutosave.reviewStatus).toBe('changes_requested');
    expect(editorAutosave._status).toBe('draft');

    // Reviewer approves & publishes
    await payload.update({
      collection: 'pages',
      id: page.id,
      overrideAccess: false,
      user: vnReviewer,
      data: {
        reviewStatus: 'approved',
        _status: 'published',
      },
    });

    // Translator saves vi draft while form still carries unchanged approved + published: true
    const translatorAutosave = await payload.update({
      collection: 'pages',
      id: page.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnTranslator,
      draft: true,
      data: {
        title: 'Bản dịch nháp',
        reviewStatus: 'approved',
        published: true,
        _status: 'draft',
      },
    });
    expect(translatorAutosave.title).toBe('Bản dịch nháp');
    expect(translatorAutosave._status).toBe('draft');
    expect(translatorAutosave.published).toBe(false);

    // Live published English document remains untouched
    const liveEn = await payload.findByID({
      collection: 'pages',
      id: page.id,
      locale: 'en',
      draft: false,
      overrideAccess: false,
    });
    expect(liveEn.title).toBe('Updated Draft After Feedback');
    expect(liveEn._status).toBe('published');
    expect(liveEn.published).toBe(true);
  });

  it('publishes only the active locale by default and falls back to English for unpublished vi drafts', async () => {
    const enTitle = `Cat Lai Notice ${runId}`;
    const viDraftTitle = `Thông báo Cát Lái nháp ${runId}`;

    const news = await payload.create({
      collection: 'news',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        title: enTitle,
        slug: `cat-lai-locale-publish-${runId}`,
        category: 'local-notice',
        reviewStatus: 'draft',
      },
    });
    createdNewsIds.push(news.id);

    // Translator drafts Vietnamese translation before any locale is published
    const viDraft = await payload.update({
      collection: 'news',
      id: news.id,
      locale: 'vi',
      overrideAccess: false,
      user: vnTranslator,
      draft: true,
      data: {
        title: viDraftTitle,
        _status: 'draft',
      },
    });
    expect(viDraft.title).toBe(viDraftTitle);

    // Reviewer publishes only English (`publishSpecificLocale: 'en'`)
    const publishedEn = await payload.update({
      collection: 'news',
      id: news.id,
      locale: 'en',
      publishSpecificLocale: 'en',
      overrideAccess: false,
      user: vnReviewer,
      data: {
        reviewStatus: 'approved',
        _status: 'published',
      },
    });
    expect(publishedEn._status).toBe('published');
    expect(publishedEn.published).toBe(true);

    // Public English read returns English title
    const publicEn = await payload.findByID({
      collection: 'news',
      id: news.id,
      locale: 'en',
      draft: false,
      overrideAccess: false,
    });
    expect(publicEn.title).toBe(enTitle);

    // Public Vietnamese read falls back to published English (never leaks unpublished vi draft)
    const publicViBefore = await payload.findByID({
      collection: 'news',
      id: news.id,
      locale: 'vi',
      draft: false,
      fallbackLocale: 'en',
      overrideAccess: false,
    });
    expect(publicViBefore.title).toBe(enTitle);

    // Explicitly publishing Vietnamese makes the Vietnamese translation live
    await payload.update({
      collection: 'news',
      id: news.id,
      locale: 'vi',
      publishSpecificLocale: 'vi',
      overrideAccess: false,
      user: vnReviewer,
      data: {
        _status: 'published',
      },
    });

    const publicViAfter = await payload.findByID({
      collection: 'news',
      id: news.id,
      locale: 'vi',
      draft: false,
      fallbackLocale: 'en',
      overrideAccess: false,
    });
    expect(publicViAfter.title).toBe(viDraftTitle);
  });

  it('locks non-editable fields via field-level access while preserving 403 on raw API tampering', async () => {
    const news = await payload.create({
      collection: 'news',
      locale: 'en',
      overrideAccess: false,
      user: vnEditor,
      draft: true,
      data: {
        tenant: vnTenantId,
        title: `Field Lock Notice ${runId}`,
        slug: `field-lock-${runId}`,
        category: 'local-notice',
        reviewStatus: 'draft',
      },
    });
    createdNewsIds.push(news.id);

    const newsConfig = payload.collections.news.config;
    const findField = (name: string) => {
      for (const f of newsConfig.fields) {
        if ('name' in f && f.name === name) return f;
        if (f.type === 'collapsible') {
          const nested = f.fields.find((nf) => 'name' in nf && nf.name === name);
          if (nested) return nested;
        }
      }
      return undefined;
    };

    const getFieldUpdateAccess = (name: string) => {
      const field = findField(name);
      return field && 'access' in field ? field.access?.update : undefined;
    };

    const titleAccess = getFieldUpdateAccess('title');
    const slugAccess = getFieldUpdateAccess('slug');
    const categoryAccess = getFieldUpdateAccess('category');
    const reviewNotesAccess = getFieldUpdateAccess('reviewNotes');

    expect(typeof titleAccess).toBe('function');
    expect(typeof slugAccess).toBe('function');
    expect(typeof categoryAccess).toBe('function');
    expect(typeof reviewNotesAccess).toBe('function');

    const makeArgs = (user: User, locale: 'en' | 'vi' | 'ja') =>
      ({
        req: { user, locale } as never,
        doc: { tenant: vnTenantId },
        data: { tenant: vnTenantId },
      }) as never;

    // vn-translator: slug & category locked; title locked in en, unlocked in vi; reviewNotes locked
    expect(await slugAccess!(makeArgs(vnTranslator, 'vi'))).toBe(false);
    expect(await categoryAccess!(makeArgs(vnTranslator, 'vi'))).toBe(false);
    expect(await titleAccess!(makeArgs(vnTranslator, 'en'))).toBe(false);
    expect(await titleAccess!(makeArgs(vnTranslator, 'vi'))).toBe(true);
    expect(await reviewNotesAccess!(makeArgs(vnTranslator, 'vi'))).toBe(false);

    // vn-reviewer: title & slug locked; reviewNotes unlocked
    expect(await titleAccess!(makeArgs(vnReviewer, 'en'))).toBe(false);
    expect(await slugAccess!(makeArgs(vnReviewer, 'en'))).toBe(false);
    expect(await reviewNotesAccess!(makeArgs(vnReviewer, 'en'))).toBe(true);

    // vn-editor: title & slug unlocked; reviewNotes locked
    expect(await titleAccess!(makeArgs(vnEditor, 'en'))).toBe(true);
    expect(await slugAccess!(makeArgs(vnEditor, 'en'))).toBe(true);
    expect(await reviewNotesAccess!(makeArgs(vnEditor, 'en'))).toBe(false);

    // Raw update tampering still rejects with 403 even with field-level access enabled
    await expect(
      payload.update({
        collection: 'news',
        id: news.id,
        locale: 'vi',
        draft: true,
        overrideAccess: false,
        user: vnTranslator,
        data: {
          slug: `tampered-${runId}`,
        },
      }),
    ).rejects.toThrow(/403|Translators may only update localized fields/);

    await expect(
      payload.update({
        collection: 'news',
        id: news.id,
        locale: 'en',
        draft: true,
        overrideAccess: false,
        user: vnReviewer,
        data: {
          title: 'Reviewer tampered title',
        },
      }),
    ).rejects.toThrow(/403|Reviewers may only update review and publication fields/);
  });
});
