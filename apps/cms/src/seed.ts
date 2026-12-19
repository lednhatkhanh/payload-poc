import { getPayload, type Payload } from 'payload';
import { seedCanonicalTenants } from './lib/seedTenants.ts';
import config from './payload.config.ts';

async function ensureSiteSettings(
  payload: Payload,
  tenantId: number,
  data: {
    en: { siteTitle: string; tagline: string; officeHours: string; announcementBanner?: string };
    vi?: { siteTitle: string; tagline?: string };
    ja?: { siteTitle: string; tagline?: string };
    supportEmail: string;
    supportPhone: string;
  },
): Promise<void> {
  const existing = await payload.find({
    collection: 'site-settings',
    limit: 1,
    overrideAccess: true,
    where: { tenant: { equals: tenantId } },
  });

  if (existing.docs.length > 0) {
    return;
  }

  const created = await payload.create({
    collection: 'site-settings',
    locale: 'en',
    overrideAccess: true,
    data: {
      tenant: tenantId,
      siteTitle: data.en.siteTitle,
      tagline: data.en.tagline,
      officeHours: data.en.officeHours,
      announcementBanner: data.en.announcementBanner,
      supportEmail: data.supportEmail,
      supportPhone: data.supportPhone,
    },
  });

  if (data.vi) {
    await payload.update({
      collection: 'site-settings',
      id: created.id,
      locale: 'vi',
      overrideAccess: true,
      data: data.vi,
    });
  }

  if (data.ja) {
    await payload.update({
      collection: 'site-settings',
      id: created.id,
      locale: 'ja',
      overrideAccess: true,
      data: data.ja,
    });
  }
}

async function ensureHomePage(
  payload: Payload,
  tenantId: number,
  data: {
    en: { title: string; summary: string };
    vi?: { title: string; summary?: string };
    ja?: { title: string; summary?: string };
  },
): Promise<void> {
  const existing = await payload.find({
    collection: 'pages',
    limit: 1,
    overrideAccess: true,
    where: {
      and: [{ slug: { equals: 'home' } }, { tenant: { equals: tenantId } }],
    },
  });

  if (existing.docs.length > 0) {
    return;
  }

  const created = await payload.create({
    collection: 'pages',
    locale: 'en',
    overrideAccess: true,
    data: {
      tenant: tenantId,
      slug: 'home',
      title: data.en.title,
      summary: data.en.summary,
      reviewStatus: 'approved',
      _status: 'published',
      published: true,
    },
  });

  if (data.vi) {
    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'vi',
      overrideAccess: true,
      data: data.vi,
    });
  }

  if (data.ja) {
    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'ja',
      overrideAccess: true,
      data: data.ja,
    });
  }
}

function makeRichText(text: string) {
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

type LocalizedFormFieldSeed = {
  blockType: 'text' | 'email' | 'textarea';
  name: string;
  required: boolean;
  enLabel: string;
  viLabel?: string;
  jaLabel?: string;
};

async function ensureLocalizedForm(
  payload: Payload,
  tenantId: number,
  slug: string,
  data: {
    en: { title: string; submitButtonLabel: string; confirmationText: string };
    vi?: { title: string; submitButtonLabel: string; confirmationText: string };
    ja?: { title: string; submitButtonLabel: string; confirmationText: string };
    fields: LocalizedFormFieldSeed[];
  },
): Promise<void> {
  const existing = await payload.find({
    collection: 'forms',
    limit: 1,
    overrideAccess: true,
    where: {
      and: [{ slug: { equals: slug } }, { tenant: { equals: tenantId } }],
    },
  });

  if (existing.docs.length > 0) {
    return;
  }

  const created = await payload.create({
    collection: 'forms',
    locale: 'en',
    overrideAccess: true,
    data: {
      tenant: tenantId,
      slug,
      published: true,
      title: data.en.title,
      submitButtonLabel: data.en.submitButtonLabel,
      confirmationType: 'message',
      confirmationMessage: makeRichText(data.en.confirmationText),
      fields: data.fields.map((field) => ({
        blockType: field.blockType,
        name: field.name,
        label: field.enLabel,
        required: field.required,
      })),
    },
  });

  const createdFields = created.fields ?? [];

  if (data.vi) {
    await payload.update({
      collection: 'forms',
      id: created.id,
      locale: 'vi',
      overrideAccess: true,
      data: {
        title: data.vi.title,
        submitButtonLabel: data.vi.submitButtonLabel,
        confirmationMessage: makeRichText(data.vi.confirmationText),
        fields: data.fields.map((field, index) => ({
          id: createdFields[index]?.id,
          blockType: field.blockType,
          name: field.name,
          label: field.viLabel ?? field.enLabel,
          required: field.required,
        })),
      },
    });
  }

  if (data.ja) {
    await payload.update({
      collection: 'forms',
      id: created.id,
      locale: 'ja',
      overrideAccess: true,
      data: {
        title: data.ja.title,
        submitButtonLabel: data.ja.submitButtonLabel,
        confirmationMessage: makeRichText(data.ja.confirmationText),
        fields: data.fields.map((field, index) => ({
          id: createdFields[index]?.id,
          blockType: field.blockType,
          name: field.name,
          label: field.jaLabel ?? field.enLabel,
          required: field.required,
        })),
      },
    });
  }
}

async function seed(): Promise<void> {
  const payload = await getPayload({ config });

  try {
    const summary = await seedCanonicalTenants(payload);
    console.log(
      `Tenants ready: ${summary.total} total (${summary.created} created, ${summary.existing} existing).`,
    );

    const globalId = summary.tenantIdsBySlug.global;
    const vnId = summary.tenantIdsBySlug.vn;
    const jpId = summary.tenantIdsBySlug.jp;

    if (globalId !== undefined) {
      await ensureSiteSettings(payload, globalId, {
        en: {
          siteTitle: 'ONE Global Container Shipping',
          tagline: 'Unified global corporate portal & 26 country operations',
          officeHours: 'Mon–Fri 08:30–17:30 SGT',
          announcementBanner: '27 regional sites consolidated onto 1 Payload CMS platform.',
        },
        vi: {
          siteTitle: 'ONE Vận Tải Container Toàn Cầu',
          tagline: 'Cổng thông tin tập đoàn toàn cầu & 26 quốc gia',
        },
        ja: {
          siteTitle: 'ONE グローバル・コンテナ輸送',
          tagline: 'グローバル企業ポータル＆26カ国ローカル拠点',
        },
        supportEmail: 'global.support@one-poc.example',
        supportPhone: '+65 6000 0000',
      });

      await ensureHomePage(payload, globalId, {
        en: {
          title: 'ONE Global Container Shipping',
          summary:
            'Consolidating 1 Global corporate portal and 26 Country Local Information portals onto a single self-hosted Payload CMS.',
        },
        vi: {
          title: 'ONE Vận Tải Container Toàn Cầu',
          summary:
            'Hợp nhất 1 cổng thông tin toàn cầu và 26 cổng thông tin quốc gia trên một hệ thống Payload CMS.',
        },
        ja: {
          title: 'ONE グローバル・コンテナ輸送ポータル',
          summary: '1つのグローバルサイトと26カ国のローカル情報ポータルを単一のPayload CMSに統合。',
        },
      });

      await ensureLocalizedForm(payload, globalId, 'global-inquiry', {
        en: {
          title: 'Global Shipping Inquiry',
          submitButtonLabel: 'Send Inquiry',
          confirmationText: 'Thank you. Our global customer desk has received your inquiry.',
        },
        vi: {
          title: 'Yêu cầu tư vấn vận tải toàn cầu',
          submitButtonLabel: 'Gửi yêu cầu',
          confirmationText: 'Cảm ơn quý khách. Bộ phận hỗ trợ toàn cầu đã tiếp nhận yêu cầu.',
        },
        ja: {
          title: 'グローバル輸送お問い合わせ',
          submitButtonLabel: '問い合わせを送信',
          confirmationText:
            'お問い合わせありがとうございます。グローバル窓口にて受付いたしました。',
        },
        fields: [
          {
            blockType: 'text',
            name: 'companyName',
            required: true,
            enLabel: 'Company Name',
            viLabel: 'Tên công ty',
            jaLabel: '会社名',
          },
          {
            blockType: 'email',
            name: 'email',
            required: true,
            enLabel: 'Business Email',
            viLabel: 'Email doanh nghiệp',
            jaLabel: 'メールアドレス',
          },
          {
            blockType: 'textarea',
            name: 'message',
            required: true,
            enLabel: 'Cargo / Route Details',
            viLabel: 'Chi tiết lô hàng / tuyến vận tải',
            jaLabel: '貨物・航路の詳細',
          },
        ],
      });
    }

    if (vnId !== undefined) {
      await ensureSiteSettings(payload, vnId, {
        en: {
          siteTitle: 'ONE Vietnam Local Portal',
          tagline: 'Ho Chi Minh City, Hai Phong & Da Nang Operations',
          officeHours: 'Mon–Fri 08:00–17:00 ICT',
        },
        vi: {
          siteTitle: 'ONE Việt Nam — Thông tin địa phương',
          tagline: 'Văn phòng TP. Hồ Chí Minh, Hải Phòng & Đà Nẵng',
        },
        supportEmail: 'vn.cs@one-poc.example',
        supportPhone: '+84 28 3800 0000',
      });

      await ensureHomePage(payload, vnId, {
        en: {
          title: 'ONE Vietnam Shipping Portal',
          summary: 'Local schedules, cut-offs, tariffs, and customer service in Vietnam.',
        },
        vi: {
          title: 'Cổng thông tin ONE Việt Nam',
          summary: 'Lịch tàu, thời gian cắt máng, phụ phí và hỗ trợ khách hàng tại Việt Nam.',
        },
      });

      await ensureLocalizedForm(payload, vnId, 'vn-bl-amendment', {
        en: {
          title: 'Vietnam B/L Amendment Request',
          submitButtonLabel: 'Submit Amendment',
          confirmationText: 'Thank you. Your Vietnam B/L amendment request has been logged.',
        },
        vi: {
          title: 'Yêu cầu chỉnh sửa Vận đơn (Việt Nam)',
          submitButtonLabel: 'Gửi yêu cầu chỉnh sửa',
          confirmationText:
            'Cảm ơn quý khách. Yêu cầu chỉnh sửa B/L tại Việt Nam đã được ghi nhận.',
        },
        fields: [
          {
            blockType: 'text',
            name: 'blNumber',
            required: true,
            enLabel: 'Bill of Lading (B/L) Number',
            viLabel: 'Số Vận Đơn (B/L)',
          },
          {
            blockType: 'email',
            name: 'contactEmail',
            required: true,
            enLabel: 'Contact Email',
            viLabel: 'Email liên hệ',
          },
          {
            blockType: 'textarea',
            name: 'amendmentNotes',
            required: true,
            enLabel: 'Requested Amendment Details',
            viLabel: 'Nội dung cần chỉnh sửa',
          },
        ],
      });
    }

    if (jpId !== undefined) {
      await ensureSiteSettings(payload, jpId, {
        en: {
          siteTitle: 'ONE Japan Local Portal',
          tagline: 'Tokyo, Yokohama, Osaka & Kobe Operations',
          officeHours: 'Mon–Fri 09:00–17:30 JST',
        },
        ja: {
          siteTitle: 'ONE ジャパン ローカルポータル',
          tagline: '東京・横浜・大阪・神戸 拠点案内',
        },
        supportEmail: 'jp.cs@one-poc.example',
        supportPhone: '+81 3 5000 0000',
      });

      await ensureHomePage(payload, jpId, {
        en: {
          title: 'ONE Japan Shipping Portal',
          summary: 'Local vessel cut-offs, terminal notices, and customer advisories in Japan.',
        },
        ja: {
          title: 'ONE ジャパン 輸送ポータル',
          summary: '日本各港の本船スケジュール、カットオフ、ローカルチャージのご案内。',
        },
      });

      await ensureLocalizedForm(payload, jpId, 'jp-bl-amendment', {
        en: {
          title: 'Japan B/L Amendment Request',
          submitButtonLabel: 'Submit Request',
          confirmationText: 'Thank you. Your Japan B/L request has been received.',
        },
        ja: {
          title: '日本ローカル B/L 訂正依頼',
          submitButtonLabel: '訂正依頼を送信',
          confirmationText: '日本カスタマーサービスにてB/L訂正依頼を受付いたしました。',
        },
        fields: [
          {
            blockType: 'text',
            name: 'blNumber',
            required: true,
            enLabel: 'Bill of Lading (B/L) Number',
            jaLabel: 'B/L番号',
          },
          {
            blockType: 'email',
            name: 'contactEmail',
            required: true,
            enLabel: 'Contact Email',
            jaLabel: '連絡先メールアドレス',
          },
          {
            blockType: 'textarea',
            name: 'amendmentNotes',
            required: true,
            enLabel: 'Requested Amendment Details',
            jaLabel: '訂正内容の詳細',
          },
        ],
      });
    }
  } finally {
    await payload.destroy();
    const db = payload.db as { pool?: { end?: () => Promise<void> } };
    await db.pool?.end?.();
  }
}

await seed();
