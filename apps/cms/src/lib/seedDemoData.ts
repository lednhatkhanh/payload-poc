import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Payload } from 'payload';
import type { Page } from '../../../../packages/payload-types/src/payload-types.ts';
import type { GlobalRole, TenantRole } from '../access/roles.ts';
import type { NewsCategory } from '../collections/News.ts';
import type { SupportedLocale } from '../constants/tenants.ts';
import type { ReviewStatus } from '../workflows/editorialReview.ts';
import { type SeedTenantsSummary, seedCanonicalTenants } from './seedTenants.ts';

type CollectionSeedCounts = {
  created: number;
  existing: number;
};

export type SeedDemoSummary = {
  tenants: SeedTenantsSummary;
  users: CollectionSeedCounts;
  media: CollectionSeedCounts;
  siteSettings: CollectionSeedCounts;
  navigation: CollectionSeedCounts;
  pages: CollectionSeedCounts;
  news: CollectionSeedCounts;
  forms: CollectionSeedCounts;
};

export const DEMO_DEFAULT_PASSWORD = 'OnePocDemo!2026';

export const DEMO_TENANT_SLUGS = [
  'global',
  'jp',
  'vn',
  'sg',
  'us',
  'de',
  'br',
  'ae',
  'za',
  'au',
] as const;

const SEED_CONTEXT = { disableRevalidate: true };

type LexicalParagraphNode = {
  type: 'paragraph';
  version: 1;
  direction: 'ltr';
  format: '';
  indent: 0;
  textFormat: 0;
  textStyle: '';
  children: Array<{
    type: 'text';
    version: 1;
    detail: 0;
    format: 0;
    mode: 'normal';
    style: '';
    text: string;
  }>;
};

type LexicalEmbeddedBlockNode = {
  type: 'block';
  version: 2;
  format: '';
  fields:
    | {
        blockType: 'advisoryBanner';
        severity: 'info' | 'warning' | 'urgent';
        title: string;
        message: string;
        effectiveDate?: string;
        linkLabel?: string;
        linkHref?: string;
      }
    | {
        blockType: 'localOffices';
        heading?: string;
        offices: Array<{
          officeName: string;
          city?: string;
          address: string;
          phone?: string;
          email?: string;
          hours?: string;
        }>;
      }
    | {
        blockType: 'schedulesCutoffs';
        heading?: string;
        effectiveDate?: string;
        schedules: Array<{
          serviceLane: string;
          vesselName?: string;
          terminal: string;
          cyCutoff?: string;
          siCutoff?: string;
          etd?: string;
        }>;
      }
    | {
        blockType: 'localChargesTariffs';
        heading?: string;
        currency?: string;
        effectiveDate?: string;
        charges: Array<{
          chargeCode: string;
          description: string;
          containerSize?: string;
          amount: string;
          notes?: string;
        }>;
      };
};

type LexicalDoc = {
  root: {
    type: 'root';
    version: 1;
    direction: 'ltr';
    format: '';
    indent: 0;
    children: Array<LexicalParagraphNode | LexicalEmbeddedBlockNode>;
  };
};

function makeParagraphNode(text: string): LexicalParagraphNode {
  return {
    type: 'paragraph',
    version: 1,
    direction: 'ltr',
    format: '',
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
  };
}

function makeRichText(
  paragraphs: string | string[],
  embeddedBlocks: LexicalEmbeddedBlockNode['fields'][] = [],
): LexicalDoc {
  const list = Array.isArray(paragraphs) ? paragraphs : [paragraphs];
  return {
    root: {
      type: 'root',
      version: 1,
      direction: 'ltr',
      format: '',
      indent: 0,
      children: [
        ...list.map((text) => makeParagraphNode(text)),
        ...embeddedBlocks.map((fields): LexicalEmbeddedBlockNode => ({
          type: 'block',
          version: 2,
          format: '',
          fields,
        })),
      ],
    },
  };
}

type MediaSeedSpec = {
  key: string;
  tenantSlug: string;
  filename: string;
  mimeType: 'image/jpeg' | 'image/png';
  focalX: number;
  focalY: number;
  en: { alt: string; caption?: string };
  vi?: { alt: string; caption?: string };
  ja?: { alt: string; caption?: string };
};

const SEED_ASSETS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'seed-assets');

async function loadSeedAssetBuffer(filename: string): Promise<Buffer> {
  return fs.readFile(path.join(SEED_ASSETS_DIR, filename));
}

type DemoUserSpec = {
  email: string;
  name: string;
  globalRoles?: GlobalRole[];
  allowedLocales?: SupportedLocale[];
  tenantAssignments?: Array<{
    tenantSlug: string;
    roles: TenantRole[];
  }>;
};

const DEMO_USERS: readonly DemoUserSpec[] = [
  {
    email: 'global-admin@one-poc.example',
    name: 'Global Portal Admin',
    globalRoles: ['global-admin'],
  },
  {
    email: 'global-editor@one-poc.example',
    name: 'Global Content Editor',
    globalRoles: ['global-editor'],
  },
  {
    email: 'global-reviewer@one-poc.example',
    name: 'Global Editorial Reviewer',
    globalRoles: ['global-reviewer'],
  },
  {
    email: 'global-translator@one-poc.example',
    name: 'Global Content Translator',
    globalRoles: ['global-translator'],
    allowedLocales: ['vi', 'ja'],
  },
  {
    email: 'vn-reviewer@one-poc.example',
    name: 'Vietnam Country Reviewer',
    tenantAssignments: [{ tenantSlug: 'vn', roles: ['reviewer'] }],
  },
  {
    email: 'vn-editor@one-poc.example',
    name: 'Vietnam Country Editor',
    tenantAssignments: [{ tenantSlug: 'vn', roles: ['editor'] }],
  },
  {
    email: 'vn-translator@one-poc.example',
    name: 'Vietnam Country Translator',
    tenantAssignments: [{ tenantSlug: 'vn', roles: ['translator'] }],
    allowedLocales: ['vi'],
  },
  {
    email: 'jp-reviewer@one-poc.example',
    name: 'Japan Country Reviewer',
    tenantAssignments: [{ tenantSlug: 'jp', roles: ['reviewer'] }],
  },
  {
    email: 'jp-editor@one-poc.example',
    name: 'Japan Country Editor',
    tenantAssignments: [{ tenantSlug: 'jp', roles: ['editor'] }],
  },
  {
    email: 'jp-translator@one-poc.example',
    name: 'Japan Country Translator',
    tenantAssignments: [{ tenantSlug: 'jp', roles: ['translator'] }],
    allowedLocales: ['ja'],
  },
];

export const DEMO_USER_EMAILS: readonly string[] = DEMO_USERS.map((user) => user.email);

const MEDIA_SEEDS: readonly MediaSeedSpec[] = [
  {
    key: 'globalHero',
    tenantSlug: 'global',
    filename: 'one-global-fleet-hero.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 48,
    en: {
      alt: 'ONE Aquila magenta container vessel sailing across open ocean waters',
      caption: 'Consolidated global fleet serving 7 shipping regions from a single CMS.',
    },
    vi: {
      alt: 'Tàu container màu hồng cánh sen ONE Aquila hoạt động trên đại dương',
      caption: 'Đội tàu toàn cầu kết nối 7 khu vực vận tải trên một nền tảng CMS duy nhất.',
    },
    ja: {
      alt: '外洋を航行するマゼンタ船体のONE Aquilaコンテナ船',
    },
  },
  {
    key: 'globalLogo',
    tenantSlug: 'global',
    filename: 'one-global-brand-mark.png',
    mimeType: 'image/png',
    focalX: 50,
    focalY: 50,
    en: {
      alt: 'ONE Shipping POC brand mark',
    },
    vi: {
      alt: 'Biểu trưng thương hiệu ONE Shipping POC',
    },
    ja: {
      alt: 'ONE シッピング POC ブランドマーク',
    },
  },
  {
    key: 'vnTerminal',
    tenantSlug: 'vn',
    filename: 'vn-cat-lai-terminal.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 45,
    en: {
      alt: 'Deep-sea vessel and port operations at Cat Lai Terminal in Ho Chi Minh City',
      caption: 'Southern Vietnam export gateway supporting weekly trans-Pacific loops.',
    },
    vi: {
      alt: 'Hoạt động tàu biển và khai thác cảng tại Cát Lái TP. Hồ Chí Minh',
      caption: 'Cửa ngõ xuất khẩu miền Nam Việt Nam với các tuyến xuyên Thái Bình Dương hàng tuần.',
    },
  },
  {
    key: 'jpPort',
    tenantSlug: 'jp',
    filename: 'jp-yokohama-port.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 48,
    en: {
      alt: 'Ocean Network Express magenta container vessel entering Tokyo Bay harbor',
      caption: 'Kanto gateway terminal supporting Japan export documentation and cut-offs.',
    },
    ja: {
      alt: '東京湾へ入港するOcean Network Expressのコンテナ船',
      caption: '日本の輸出手続き・カットオフに対応する関東ゲートウェイターミナル。',
    },
  },
  {
    key: 'sgPort',
    tenantSlug: 'sg',
    filename: 'sg-tuas-mega-port.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 48,
    en: {
      alt: 'Quay gantry cranes lined along the container terminal berth in Singapore',
      caption: 'Regional transshipment hub connecting Asia, Europe, Middle East, and Oceania.',
    },
  },
  {
    key: 'deTerminal',
    tenantSlug: 'de',
    filename: 'de-hamburg-terminal.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 48,
    en: {
      alt: 'Blue and red gantry cranes at Container Terminal Altenwerder in Hamburg',
      caption: 'Northern European hub for intermodal rail and feeder connections.',
    },
  },
  {
    key: 'serviceEurope',
    tenantSlug: 'global',
    filename: 'service-europe-express.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 50,
    en: {
      alt: 'ONE Inspiration container ship berthed beneath white gantry cranes',
      caption: 'Direct weekly express sailings on the Far East – Europe corridor.',
    },
  },
  {
    key: 'serviceTranspacific',
    tenantSlug: 'global',
    filename: 'service-transpacific.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 50,
    en: {
      alt: 'Aerial view of deep-water container terminal berths and intermodal rail yards',
      caption: 'High-capacity hub infrastructure supporting Trans-Pacific trade lanes.',
    },
  },
  {
    key: 'serviceMiddleEast',
    tenantSlug: 'global',
    filename: 'service-middle-east.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 52,
    en: {
      alt: 'Row of maritime container gantry cranes silhouetted against twilight sky',
      caption: '24/7 port crane operations linking Asia and Middle East Gulf gateways.',
    },
  },
  {
    key: 'greenShipping',
    tenantSlug: 'global',
    filename: 'news-green-shipping.jpg',
    mimeType: 'image/jpeg',
    focalX: 50,
    focalY: 48,
    en: {
      alt: 'Modern ONE Inspiration ultra-large container vessel docked under cranes',
      caption: 'Fleet modernization supporting dual-fuel and shore-power readiness.',
    },
  },
];

export const DEMO_MEDIA_FILENAMES: readonly string[] = MEDIA_SEEDS.map((spec) => spec.filename);

type SiteSettingsSeed = {
  tenantSlug: string;
  logoKey?: string;
  heroImageKey?: string;
  supportEmail: string;
  supportPhone: string;
  en: { siteTitle: string; tagline: string; officeHours: string; announcementBanner?: string };
  vi?: { siteTitle: string; tagline?: string; officeHours?: string; announcementBanner?: string };
  ja?: { siteTitle: string; tagline?: string; officeHours?: string; announcementBanner?: string };
};

const SITE_SETTINGS_SEEDS: readonly SiteSettingsSeed[] = [
  {
    tenantSlug: 'global',
    logoKey: 'globalLogo',
    heroImageKey: 'globalHero',
    supportEmail: 'global.support@one-poc.example',
    supportPhone: '+65 6000 0000',
    en: {
      siteTitle: 'ONE Global Container Shipping',
      tagline: 'Unified global corporate portal & 26 country operations',
      officeHours: 'Mon–Fri 08:30–17:30 SGT',
      announcementBanner: '27 regional sites consolidated onto 1 Payload CMS platform.',
    },
    vi: {
      siteTitle: 'ONE Vận Tải Container Toàn Cầu',
      tagline: 'Cổng thông tin tập đoàn toàn cầu & 26 quốc gia',
      announcementBanner: '27 website khu vực được hợp nhất trên 1 nền tảng Payload CMS.',
    },
    ja: {
      siteTitle: 'ONE グローバル・コンテナ輸送',
      tagline: 'グローバル企業ポータル＆26カ国ローカル拠点',
      announcementBanner: '27の地域サイトを1つのPayload CMSプラットフォームへ統合。',
    },
  },
  {
    tenantSlug: 'vn',
    heroImageKey: 'vnTerminal',
    supportEmail: 'vn.cs@one-poc.example',
    supportPhone: '+84 28 3800 0000',
    en: {
      siteTitle: 'ONE Vietnam Local Portal',
      tagline: 'Ho Chi Minh City, Hai Phong & Da Nang Operations',
      officeHours: 'Mon–Fri 08:00–17:00 ICT',
      announcementBanner: 'Updated Cat Lai & Lach Huyen export cut-off schedule now active.',
    },
    vi: {
      siteTitle: 'ONE Việt Nam — Thông tin địa phương',
      tagline: 'Văn phòng TP. Hồ Chí Minh, Hải Phòng & Đà Nẵng',
      officeHours: 'Thứ 2–Thứ 6 08:00–17:00 ICT',
      announcementBanner: 'Lịch cắt máng xuất khẩu mới tại Cát Lái & Lạch Huyện đã có hiệu lực.',
    },
  },
  {
    tenantSlug: 'jp',
    heroImageKey: 'jpPort',
    supportEmail: 'jp.cs@one-poc.example',
    supportPhone: '+81 3 5000 0000',
    en: {
      siteTitle: 'ONE Japan Local Portal',
      tagline: 'Tokyo, Yokohama, Osaka & Kobe Operations',
      officeHours: 'Mon–Fri 09:00–17:30 JST',
      announcementBanner: 'AFR electronic manifest reminders updated for Japan export lanes.',
    },
    ja: {
      siteTitle: 'ONE ジャパン ローカルポータル',
      tagline: '東京・横浜・大阪・神戸 拠点案内',
      officeHours: '月〜金 09:00–17:30 JST',
      announcementBanner: '日本輸出航路向けAFR事前申告のご案内を更新しました。',
    },
  },
  {
    tenantSlug: 'sg',
    heroImageKey: 'sgPort',
    supportEmail: 'sg.cs@one-poc.example',
    supportPhone: '+65 6123 4500',
    en: {
      siteTitle: 'ONE Singapore Local Portal',
      tagline: 'Tuas & Pasir Panjang Transshipment Operations',
      officeHours: 'Mon–Fri 08:30–17:30 SGT',
    },
  },
  {
    tenantSlug: 'us',
    supportEmail: 'us.cs@one-poc.example',
    supportPhone: '+1 800 555 0199',
    en: {
      siteTitle: 'ONE United States Local Portal',
      tagline: 'Long Beach, Savannah, New York & Intermodal Rail',
      officeHours: 'Mon–Fri 08:00–17:00 EST',
    },
  },
  {
    tenantSlug: 'de',
    heroImageKey: 'deTerminal',
    supportEmail: 'de.cs@one-poc.example',
    supportPhone: '+49 40 3000 0000',
    en: {
      siteTitle: 'ONE Germany Local Portal',
      tagline: 'Hamburg, Bremerhaven & Inland Rail Connections',
      officeHours: 'Mon–Fri 08:30–17:00 CET',
    },
  },
  {
    tenantSlug: 'br',
    supportEmail: 'br.cs@one-poc.example',
    supportPhone: '+55 11 4000 0000',
    en: {
      siteTitle: 'ONE Brazil Local Portal',
      tagline: 'Santos, Paranaguá & Reefer Export Services',
      officeHours: 'Mon–Fri 08:30–17:30 BRT',
    },
  },
  {
    tenantSlug: 'ae',
    supportEmail: 'ae.cs@one-poc.example',
    supportPhone: '+971 4 400 0000',
    en: {
      siteTitle: 'ONE UAE Local Portal',
      tagline: 'Jebel Ali & Middle East Feeder Hub',
      officeHours: 'Mon–Fri 08:30–17:00 GST',
    },
  },
  {
    tenantSlug: 'za',
    supportEmail: 'za.cs@one-poc.example',
    supportPhone: '+27 31 300 0000',
    en: {
      siteTitle: 'ONE South Africa Local Portal',
      tagline: 'Durban, Cape Town & Coega Port Operations',
      officeHours: 'Mon–Fri 08:00–16:30 SAST',
    },
  },
  {
    tenantSlug: 'au',
    supportEmail: 'au.cs@one-poc.example',
    supportPhone: '+61 2 9000 0000',
    en: {
      siteTitle: 'ONE Australia Local Portal',
      tagline: 'Sydney, Melbourne, Brisbane & Fremantle Services',
      officeHours: 'Mon–Fri 08:30–17:00 AEST',
    },
  },
];

type NavItemSeed = {
  href: string;
  enLabel: string;
  viLabel?: string;
  jaLabel?: string;
  openInNewTab?: boolean;
};

type NavigationSeed = {
  tenantSlug: string;
  items: NavItemSeed[];
  footerLinks: NavItemSeed[];
};

const NAVIGATION_SEEDS: readonly NavigationSeed[] = [
  {
    tenantSlug: 'global',
    items: [
      { href: '/en', enLabel: 'Home', viLabel: 'Trang chủ', jaLabel: 'ホーム' },
      { href: '/en/services', enLabel: 'Services', viLabel: 'Dịch vụ', jaLabel: 'サービス' },
      { href: '/en/newsroom', enLabel: 'Newsroom', viLabel: 'Tin tức', jaLabel: 'ニュースルーム' },
      {
        href: '/en/local-information',
        enLabel: 'Local Information',
        viLabel: 'Thông tin quốc gia',
        jaLabel: '各国ローカル情報',
      },
      {
        href: '/en/contact-us',
        enLabel: 'Contact Us',
        viLabel: 'Liên hệ',
        jaLabel: 'お問い合わせ',
      },
      {
        href: '/en/sustainability',
        enLabel: 'Sustainability',
        viLabel: 'Phát triển bền vững',
        jaLabel: 'サステナビリティ',
      },
    ],
    footerLinks: [
      {
        href: '/en/local-information/vn',
        enLabel: 'Vietnam Portal',
        viLabel: 'Cổng ONE Việt Nam',
        jaLabel: 'ベトナム拠点',
      },
      {
        href: '/en/local-information/jp',
        enLabel: 'Japan Portal',
        viLabel: 'Cổng ONE Nhật Bản',
        jaLabel: '日本拠点',
      },
      {
        href: '/en/newsroom',
        enLabel: 'Global Advisories',
        viLabel: 'Thông báo toàn cầu',
        jaLabel: 'グローバルお知らせ',
      },
    ],
  },
  ...(['vn', 'jp', 'sg', 'us', 'de', 'br', 'ae', 'za', 'au'] as const).map((slug) => ({
    tenantSlug: slug,
    items: [
      {
        href: `/en/local-information/${slug}`,
        enLabel: 'Country Home',
        viLabel: 'Trang quốc gia',
        jaLabel: '国別トップ',
      },
      {
        href: '/en/newsroom',
        enLabel: 'Unified Newsroom',
        viLabel: 'Tin tức hợp nhất',
        jaLabel: '統合ニュース',
      },
      {
        href: '/en/local-information',
        enLabel: 'All Countries',
        viLabel: 'Tất cả quốc gia',
        jaLabel: '全拠点一覧',
      },
      {
        href: '/en/contact-us',
        enLabel: 'Contact Us',
        viLabel: 'Liên hệ',
        jaLabel: 'お問い合わせ',
      },
      {
        href: '/en',
        enLabel: 'Global Portal',
        viLabel: 'Cổng toàn cầu',
        jaLabel: 'グローバルポータル',
      },
    ],
    footerLinks: [
      {
        href: `/en/local-information/${slug}`,
        enLabel: 'Schedules & Tariffs',
        viLabel: 'Lịch tàu & Biểu phí',
        jaLabel: 'スケジュール・料金',
      },
      {
        href: '/en/newsroom',
        enLabel: 'Customer Advisories',
        viLabel: 'Khuyến cáo khách hàng',
        jaLabel: 'カスタマーアドバイザリー',
      },
    ],
  })),
];

type PageSeedSpec = {
  tenantSlug: string;
  slug: string;
  reviewStatus: ReviewStatus;
  reviewNotes?: string;
  reviewedByEmail?: string;
  en: {
    title: string;
    summary: string;
    content?: LexicalDoc;
    layout?: Page['layout'];
  };
  vi?: {
    title: string;
    summary?: string;
    content?: LexicalDoc;
    layout?: Page['layout'];
  };
  ja?: {
    title: string;
    summary?: string;
    content?: LexicalDoc;
    layout?: Page['layout'];
  };
};

type NewsSeedSpec = {
  tenantSlug: string;
  slug: string;
  category: NewsCategory;
  reviewStatus: ReviewStatus;
  reviewNotes?: string;
  reviewedByEmail?: string;
  publishedAt?: string;
  featuredImageKey?: string;
  en: {
    title: string;
    summary: string;
    content: LexicalDoc;
  };
  vi?: {
    title: string;
    summary?: string;
    content?: LexicalDoc;
  };
  ja?: {
    title: string;
    summary?: string;
    content?: LexicalDoc;
  };
};

type LocalizedFormOptionSeed = {
  value: string;
  enLabel: string;
  viLabel?: string;
  jaLabel?: string;
};

type LocalizedFormFieldSeed = {
  blockType: 'text' | 'email' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'number';
  name: string;
  required: boolean;
  width?: number;
  placeholder?: string;
  options?: LocalizedFormOptionSeed[];
  enLabel: string;
  viLabel?: string;
  jaLabel?: string;
};

type FormSeedSpec = {
  tenantSlug: string;
  slug: string;
  en: { title: string; submitButtonLabel: string; confirmationText: string };
  vi?: { title: string; submitButtonLabel: string; confirmationText: string };
  ja?: { title: string; submitButtonLabel: string; confirmationText: string };
  fields: LocalizedFormFieldSeed[];
};

const FORM_SEEDS: readonly FormSeedSpec[] = [
  {
    tenantSlug: 'global',
    slug: 'global-inquiry',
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
      confirmationText: 'お問い合わせありがとうございます。グローバル窓口にて受付いたしました。',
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
  },
  {
    tenantSlug: 'vn',
    slug: 'vn-bl-amendment',
    en: {
      title: 'Vietnam B/L Amendment Request',
      submitButtonLabel: 'Submit Amendment',
      confirmationText: 'Thank you. Your Vietnam B/L amendment request has been logged.',
    },
    vi: {
      title: 'Yêu cầu chỉnh sửa Vận đơn (Việt Nam)',
      submitButtonLabel: 'Gửi yêu cầu chỉnh sửa',
      confirmationText: 'Cảm ơn quý khách. Yêu cầu chỉnh sửa B/L tại Việt Nam đã được ghi nhận.',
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
  },
  {
    tenantSlug: 'jp',
    slug: 'jp-bl-amendment',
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
  },
  {
    tenantSlug: 'sg',
    slug: 'sg-local-feedback',
    en: {
      title: 'Singapore Customer Feedback',
      submitButtonLabel: 'Submit Feedback',
      confirmationText: 'Thank you. Our Singapore operations desk has logged your feedback.',
    },
    fields: [
      {
        blockType: 'text',
        name: 'bookingRef',
        required: false,
        enLabel: 'Booking Reference (Optional)',
      },
      {
        blockType: 'email',
        name: 'contactEmail',
        required: true,
        enLabel: 'Contact Email',
      },
      {
        blockType: 'textarea',
        name: 'feedback',
        required: true,
        enLabel: 'Feedback Details',
      },
    ],
  },
  {
    tenantSlug: 'de',
    slug: 'de-equipment-release',
    en: {
      title: 'Germany Equipment Release Request',
      submitButtonLabel: 'Request Release',
      confirmationText: 'Thank you. Our Hamburg equipment team has received your release request.',
    },
    fields: [
      {
        blockType: 'text',
        name: 'bookingNumber',
        required: true,
        enLabel: 'Booking Number',
      },
      {
        blockType: 'email',
        name: 'contactEmail',
        required: true,
        enLabel: 'Dispatch Contact Email',
      },
      {
        blockType: 'textarea',
        name: 'pickupNotes',
        required: true,
        enLabel: 'Depot / Equipment Size Notes',
      },
    ],
  },
  {
    tenantSlug: 'global',
    slug: 'contact-our-sales-team',
    en: {
      title: 'Contact Our Sales Team',
      submitButtonLabel: 'Submit Enquiry',
      confirmationText:
        'Thank you. Our regional sales team has received your enquiry and will respond shortly.',
    },
    vi: {
      title: 'Liên hệ Đội ngũ Kinh doanh',
      submitButtonLabel: 'Gửi yêu cầu',
      confirmationText:
        'Cảm ơn quý khách. Đội ngũ kinh doanh khu vực đã tiếp nhận yêu cầu và sẽ phản hồi sớm nhất.',
    },
    ja: {
      title: '営業チームへのお問い合わせ',
      submitButtonLabel: 'お問い合わせを送信',
      confirmationText:
        'お問い合わせありがとうございます。担当の営業チームより折り返しご連絡いたします。',
    },
    fields: [
      {
        blockType: 'select',
        name: 'salesEnquiryType',
        required: true,
        placeholder: 'Select enquiry type',
        enLabel: 'Sales Enquiry Type',
        viLabel: 'Loại yêu cầu kinh doanh',
        jaLabel: 'お問い合わせ種別',
        options: [
          {
            value: 'quotation',
            enLabel: 'Quotation',
            viLabel: 'Báo giá cước',
            jaLabel: 'お見積り',
          },
          {
            value: 'special-cargo',
            enLabel: 'Special Cargo',
            viLabel: 'Hàng đặc biệt',
            jaLabel: '特殊貨物',
          },
          {
            value: 'other',
            enLabel: 'Other Sales Enquiry',
            viLabel: 'Yêu cầu kinh doanh khác',
            jaLabel: 'その他営業お問い合わせ',
          },
        ],
      },
      {
        blockType: 'select',
        name: 'countryDistrict',
        required: true,
        placeholder: 'Select your country/district',
        enLabel: 'Your Country/District',
        viLabel: 'Quốc gia / Khu vực của quý khách',
        jaLabel: '国・地域',
        options: [
          { value: 'us', enLabel: 'United States' },
          { value: 'vn', enLabel: 'Vietnam' },
          { value: 'jp', enLabel: 'Japan' },
          { value: 'sg', enLabel: 'Singapore' },
          { value: 'de', enLabel: 'Germany' },
          { value: 'br', enLabel: 'Brazil' },
          { value: 'ae', enLabel: 'United Arab Emirates' },
          { value: 'za', enLabel: 'South Africa' },
          { value: 'au', enLabel: 'Australia' },
        ],
      },
      {
        blockType: 'text',
        name: 'officeLocation',
        required: true,
        enLabel: 'Your Office Location',
        viLabel: 'Văn phòng phụ trách',
        jaLabel: '担当オフィス',
      },
      {
        blockType: 'textarea',
        name: 'enquiryDetails',
        required: true,
        enLabel: 'Sales Enquiry Details',
        viLabel: 'Chi tiết yêu cầu kinh doanh',
        jaLabel: 'お問い合わせ内容',
      },
      {
        blockType: 'text',
        name: 'firstName',
        required: true,
        width: 50,
        enLabel: 'First Name',
        viLabel: 'Tên',
        jaLabel: '名',
      },
      {
        blockType: 'text',
        name: 'lastName',
        required: true,
        width: 50,
        enLabel: 'Last Name',
        viLabel: 'Họ',
        jaLabel: '姓',
      },
      {
        blockType: 'select',
        name: 'jobTitle',
        required: true,
        width: 50,
        placeholder: 'Select job title',
        enLabel: 'Job Title',
        viLabel: 'Chức vụ',
        jaLabel: '役職',
        options: [
          { value: 'top-management', enLabel: 'Top Management' },
          { value: 'middle-management', enLabel: 'Middle Management' },
          { value: 'operative-management', enLabel: 'Operative Management' },
          { value: 'non-managerial', enLabel: 'Non-Managerial' },
        ],
      },
      {
        blockType: 'select',
        name: 'department',
        required: true,
        width: 50,
        placeholder: 'Select department',
        enLabel: 'Department',
        viLabel: 'Phòng ban',
        jaLabel: '部署',
        options: [
          { value: 'customer-service', enLabel: 'Customer Service' },
          { value: 'documentation', enLabel: 'Documentation' },
          { value: 'finance', enLabel: 'Finance' },
          { value: 'hr-legal', enLabel: 'HR & Legal' },
          { value: 'it-ecommerce', enLabel: 'IT & eCommerce' },
          { value: 'logistics-operations', enLabel: 'Logistics & Operations' },
          { value: 'procurement', enLabel: 'Procurement' },
          { value: 'sales-marketing', enLabel: 'Sales and Marketing' },
          { value: 'sustainability', enLabel: 'Sustainability' },
        ],
      },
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
        name: 'companyEmail',
        required: true,
        enLabel: 'Company Email',
        viLabel: 'Email doanh nghiệp',
        jaLabel: '会社メールアドレス',
      },
      {
        blockType: 'text',
        name: 'phoneCountryCode',
        required: true,
        width: 50,
        enLabel: 'Dialing Code',
        viLabel: 'Mã vùng quốc gia',
        jaLabel: '国番号',
      },
      {
        blockType: 'text',
        name: 'phoneNumber',
        required: true,
        width: 50,
        enLabel: 'Phone Number',
        viLabel: 'Số điện thoại',
        jaLabel: '電話番号',
      },
      {
        blockType: 'checkbox',
        name: 'privacyAccepted',
        required: true,
        enLabel:
          "I have read and understood ONE's Privacy Policy, Terms of Service & Indemnity Agreement.",
        viLabel: 'Tôi đã đọc và hiểu Chính sách bảo mật, Điều khoản dịch vụ & Thỏa thuận miễn trừ.',
        jaLabel: 'プライバシーポリシー、利用規約および補償契約に同意します。',
      },
      {
        blockType: 'checkbox',
        name: 'marketingConsent',
        required: false,
        enLabel:
          'I agree to receive marketing communications, updates, news and special offers from Ocean Network Express.',
        viLabel: 'Tôi đồng ý nhận bản tin, cập nhật và ưu đãi từ Ocean Network Express.',
        jaLabel: 'Ocean Network Expressからの最新情報・案内の受信に同意します。',
      },
    ],
  },
  {
    tenantSlug: 'us',
    slug: 'us-bl-amendment',
    en: {
      title: 'United States B/L Amendment Request',
      submitButtonLabel: 'Submit Amendment Request',
      confirmationText:
        'Thank you. Our North America documentation desk has received your B/L amendment request.',
    },
    fields: [
      {
        blockType: 'text',
        name: 'blNumber',
        required: true,
        enLabel: 'Bill of Lading (B/L) Number',
      },
      {
        blockType: 'select',
        name: 'portOfLoading',
        required: true,
        placeholder: 'Select US port of loading',
        enLabel: 'Port of Loading',
        options: [
          { value: 'long-beach', enLabel: 'Long Beach, CA' },
          { value: 'savannah', enLabel: 'Savannah, GA' },
          { value: 'new-york', enLabel: 'New York / New Jersey' },
          { value: 'seattle', enLabel: 'Seattle, WA' },
        ],
      },
      {
        blockType: 'email',
        name: 'contactEmail',
        required: true,
        enLabel: 'Contact Email',
      },
      {
        blockType: 'textarea',
        name: 'amendmentDetails',
        required: true,
        enLabel: 'Requested Amendment Details',
      },
    ],
  },
  {
    tenantSlug: 'us',
    slug: 'us-customer-inquiry',
    en: {
      title: 'United States Local Customer Inquiry',
      submitButtonLabel: 'Send Local Inquiry',
      confirmationText:
        'Thank you. Our US customer service team has logged your inquiry and will reply within 1 business day.',
    },
    fields: [
      {
        blockType: 'text',
        name: 'bookingRef',
        required: false,
        enLabel: 'Booking / Container Reference (Optional)',
      },
      {
        blockType: 'select',
        name: 'inquiryCategory',
        required: true,
        placeholder: 'Select inquiry category',
        enLabel: 'Inquiry Category',
        options: [
          { value: 'import', enLabel: 'Import Operations & Arrival' },
          { value: 'export', enLabel: 'Export Bookings & Cut-offs' },
          { value: 'charges', enLabel: 'Local Charges / Demurrage & Detention' },
          { value: 'equipment', enLabel: 'Equipment & Rail Intermodal' },
        ],
      },
      {
        blockType: 'email',
        name: 'contactEmail',
        required: true,
        enLabel: 'Contact Email',
      },
      {
        blockType: 'textarea',
        name: 'message',
        required: true,
        enLabel: 'Inquiry Details',
      },
    ],
  },
];

function buildPageSeeds(mediaIds: Record<string, number>): readonly PageSeedSpec[] {
  const globalHeroId = mediaIds.globalHero;
  const vnTerminalId = mediaIds.vnTerminal;
  const jpPortId = mediaIds.jpPort;
  const sgPortId = mediaIds.sgPort;
  const deTerminalId = mediaIds.deTerminal;
  const serviceEuropeId = mediaIds.serviceEurope;
  const serviceTranspacificId = mediaIds.serviceTranspacific;
  const serviceMiddleEastId = mediaIds.serviceMiddleEast;

  return [
    {
      tenantSlug: 'global',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-reviewer@one-poc.example',
      en: {
        title: 'ONE Global Container Shipping',
        summary:
          'Consolidating 1 Global corporate portal and 26 Country Local Information portals onto a single self-hosted Payload CMS.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: '27 Sites → 1 Monorepo',
            heading: 'Global Container Shipping Portal',
            subheading:
              'Unified editorial governance, multilingual publishing (en/vi/ja), and tenant-isolated country operations powered by Payload CMS and PostgreSQL.',
            media: globalHeroId,
            ctaLabel: 'Explore Local Information',
            ctaHref: '/en/local-information',
          },
          {
            blockType: 'advisoryBanner',
            severity: 'info',
            title: 'Stakeholder POC Environment Ready',
            message:
              'Switch between Global Admin, Global Reviewer, Vietnam, and Japan roles to inspect tenant isolation, review gates, audit logs, and MCP access.',
            effectiveDate: '2026-12-19',
            linkLabel: 'Open Newsroom',
            linkHref: '/en/newsroom',
          },
          {
            blockType: 'serviceGrid',
            heading: 'Core East–West & Regional Service Loops',
            description:
              'Representative service strings managed from a single schema across all 7 shipping regions.',
            services: [
              {
                code: 'FP2',
                title: 'Far East – Europe Express',
                description: 'Weekly sailings linking Singapore, Rotterdam, and Hamburg.',
                href: '/en/services',
                media: serviceEuropeId,
              },
              {
                code: 'EC1',
                title: 'Trans-Pacific East Coast',
                description: 'Direct Asia–US East Coast connections via Panama Canal.',
                href: '/en/services',
                media: serviceTranspacificId,
              },
              {
                code: 'AG1',
                title: 'Asia – Middle East Gulf',
                description: 'Dedicated feeder and mainline loop calling Jebel Ali.',
                href: '/en/services',
                media: serviceMiddleEastId,
              },
            ],
          },
          {
            blockType: 'richContent',
            heading: 'Platform Consolidation Highlights',
            body: makeRichText([
              'Legacy Drupal multisite operations required 27 separate databases, Drush upgrade runs, and YAML configuration splits that risked drift across country portals.',
              'With Payload CMS, schema changes live in TypeScript under Git, compile into shared end-to-end types, and roll out with one payload migrate step.',
            ]),
          },
        ],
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
    },
    {
      tenantSlug: 'global',
      slug: 'services',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-reviewer@one-poc.example',
      en: {
        title: 'Global Liner Services',
        summary:
          'End-to-end liner network, reefer corridors, and intermodal connections across 7 regions.',
        content: makeRichText(
          'English fallback demonstration: this body copy is intentionally authored in English only so Japanese visitors seamlessly inherit canonical global schedule terms.',
        ),
        layout: [
          {
            blockType: 'serviceGrid',
            heading: 'Featured Trade Lanes',
            description: 'Weekly fixed-day strings connecting major export and import gateways.',
            services: [
              {
                code: 'FE2',
                title: 'Asia – North Europe',
                description:
                  'Fast transit linking Tokyo, Ho Chi Minh City, Singapore, and Hamburg.',
              },
              {
                code: 'PS3',
                title: 'Asia – US West Coast',
                description: 'Dedicated Pacific Southwest loop serving Long Beach.',
              },
              {
                code: 'AX1',
                title: 'Asia – Australia Express',
                description: 'Direct reefer and dry service to Sydney and Melbourne.',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Sample Global Trunk Line Sailings',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'FP2',
                vesselName: 'ONE Innovation',
                terminal: 'Singapore Tuas',
                cyCutoff: '2026-12-22 18:00',
                siCutoff: '2026-12-21 16:00',
                etd: '2026-12-24 04:00',
              },
              {
                serviceLane: 'PS3',
                vesselName: 'ONE Commitment',
                terminal: 'Yokohama Minami Honmoku',
                cyCutoff: '2026-12-23 15:00',
                siCutoff: '2026-12-22 12:00',
                etd: '2026-12-25 08:00',
              },
            ],
          },
        ],
      },
      vi: {
        title: 'Dịch vụ tuyến vận tải toàn cầu',
        summary: 'Mạng lưới tuyến tàu, vận chuyển lạnh và kết nối đa phương thức trên 7 khu vực.',
      },
      ja: {
        title: 'グローバル定期船サービス',
        // Intentionally omit `summary` and `content` in `ja` to showcase automatic English fallback.
      },
    },
    {
      tenantSlug: 'global',
      slug: 'sustainability',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'Green Shipping & Decarbonization',
        summary:
          'Roadmap toward net-zero maritime logistics using methanol-ready vessels and shore power.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Net Zero 2050',
            heading: 'Decarbonizing Container Trade',
            subheading:
              'Fleet efficiency upgrades, biofuel trials, and digital voyage optimization across global lanes.',
            media: globalHeroId,
            ctaLabel: 'Read Sustainability News',
            ctaHref: '/en/newsroom',
          },
          {
            blockType: 'richContent',
            heading: '2026–2030 Milestones',
            body: makeRichText([
              'Commissioning dual-fuel methanol vessels on core Asia–Europe and trans-Pacific corridors.',
              'Expanding shore-power readiness across major hubs including Yokohama, Hamburg, Singapore, and Long Beach.',
            ]),
          },
        ],
      },
      vi: {
        title: 'Vận tải xanh & Giảm phát thải',
        summary: 'Lộ trình hướng tới trung hòa carbon với đội tàu sử dụng nhiên liệu methanol.',
      },
      ja: {
        title: 'グリーンシッピングと脱炭素化',
        summary: 'メタノール対応船と陸上電源活用によるネットゼロ物流へのロードマップ。',
      },
    },
    {
      tenantSlug: 'global',
      slug: 'q1-schedule-network-draft',
      reviewStatus: 'draft',
      en: {
        title: 'Q1 2027 Network Rotation (Draft)',
        summary: 'Internal planning draft summarizing proposed Q1 2027 port rotation adjustments.',
        content: makeRichText(
          'Draft working copy visible only inside Payload Admin and Live Preview until submitted for editorial review.',
        ),
      },
    },
    {
      tenantSlug: 'vn',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'vn-admin@one-poc.example',
      en: {
        title: 'ONE Vietnam Shipping Portal',
        summary: 'Local schedules, cut-offs, tariffs, and customer service in Vietnam.',
        content: makeRichText(
          ['Welcome to the Vietnam Country Portal managed locally with strict tenant isolation.'],
          [
            {
              blockType: 'advisoryBanner',
              severity: 'warning',
              title: 'Export VGM & HS Code Reminder',
              message:
                'Submit Verified Gross Mass (VGM) and HS codes at least 24 hours prior to CY cut-off at Cat Lai and Lach Huyen.',
              effectiveDate: '2026-12-20',
            },
            {
              blockType: 'localOffices',
              heading: 'Quick Export Desk Reference',
              offices: [
                {
                  officeName: 'HCMC Export Counter',
                  city: 'Ho Chi Minh City',
                  address: '2 Hai Trieu, District 1, HCMC',
                  phone: '+84 28 3800 1001',
                  email: 'vn.export@one-poc.example',
                  hours: 'Mon–Fri 08:00–17:00 ICT',
                },
              ],
            },
            {
              blockType: 'schedulesCutoffs',
              heading: 'Featured Cat Lai Cut-off Snapshot',
              effectiveDate: '2026-12-20',
              schedules: [
                {
                  serviceLane: 'EC1',
                  vesselName: 'ONE Integrity',
                  terminal: 'Cat Lai Terminal',
                  cyCutoff: '2026-12-22 16:00',
                  siCutoff: '2026-12-21 12:00',
                  etd: '2026-12-24 05:30',
                },
              ],
            },
            {
              blockType: 'localChargesTariffs',
              heading: 'Export Handling Snapshot',
              currency: 'USD',
              effectiveDate: '2027-01-01',
              charges: [
                {
                  chargeCode: 'THC',
                  description: 'Terminal Handling Charge',
                  containerSize: '40HC',
                  amount: '185',
                  notes: 'Applies to Cat Lai dry export containers.',
                },
              ],
            },
          ],
        ),
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Vietnam Operations',
            heading: 'Vietnam Local Information Portal',
            subheading:
              'Real-time cut-offs, port offices, local charges, and localized B/L amendment forms for Ho Chi Minh City, Hai Phong, and Da Nang.',
            media: vnTerminalId,
            ctaLabel: 'Global Newsroom',
            ctaHref: '/en/newsroom',
          },
          {
            blockType: 'localOffices',
            heading: 'Vietnam Offices & Contacts',
            offices: [
              {
                officeName: 'Ho Chi Minh City HQ',
                city: 'Ho Chi Minh City',
                address: 'Bitexco Financial Tower, District 1, HCMC',
                phone: '+84 28 3800 0000',
                email: 'vn.cs@one-poc.example',
                hours: 'Mon–Fri 08:00–17:00 ICT',
              },
              {
                officeName: 'Hai Phong Branch',
                city: 'Hai Phong',
                address: 'Le Hong Phong Street, Ngo Quyen District',
                phone: '+84 225 3800 000',
                email: 'vn.hph@one-poc.example',
                hours: 'Mon–Fri 08:00–17:00 ICT',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Export Schedules & Closing Times',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'EC1',
                vesselName: 'ONE Integrity',
                terminal: 'Cat Lai / CMIT',
                cyCutoff: '2026-12-22 16:00',
                siCutoff: '2026-12-21 12:00',
                etd: '2026-12-24 05:30',
              },
              {
                serviceLane: 'FP2',
                vesselName: 'ONE Discovery',
                terminal: 'Lach Huyen (HICT)',
                cyCutoff: '2026-12-23 14:00',
                siCutoff: '2026-12-22 11:00',
                etd: '2026-12-25 09:00',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Vietnam Local Charges & Tariffs',
            currency: 'USD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge (Dry)',
                containerSize: '20GP / 40HC',
                amount: '125 / 185',
                notes: 'Standard export tariff.',
              },
              {
                chargeCode: 'DOC',
                description: 'Documentation Fee (Export B/L)',
                containerSize: 'Per B/L',
                amount: '45',
                notes: 'eB/L discount eligible.',
              },
            ],
          },
        ],
      },
      vi: {
        title: 'Cổng thông tin ONE Việt Nam',
        summary: 'Lịch tàu, thời gian cắt máng, phụ phí và hỗ trợ khách hàng tại Việt Nam.',
      },
    },
    {
      tenantSlug: 'vn',
      slug: 'terminal-guide',
      reviewStatus: 'in_review',
      en: {
        title: 'Cat Lai & CMIT Terminal Guide',
        summary: 'Draft terminal gate procedures submitted by Vietnam Editor for approval.',
        content: makeRichText(
          'Pending review by Vietnam Country Admin or Global Reviewer before public storefront publication.',
        ),
      },
      vi: {
        title: 'Hướng dẫn cảng Cát Lái & CMIT',
        summary: 'Bản nháp quy trình hạ bãi đang chờ duyệt.',
      },
    },
    {
      tenantSlug: 'vn',
      slug: 'tet-holiday-cutoffs-2027',
      reviewStatus: 'changes_requested',
      reviewNotes: 'Please confirm Hai Phong Lach Huyen terminal closing times before publishing.',
      reviewedByEmail: 'vn-admin@one-poc.example',
      en: {
        title: 'Lunar New Year 2027 Export Cut-offs',
        summary: 'Adjusted CY and SI closing windows during Lunar New Year holiday week.',
        content: makeRichText(
          'Returned for edits: Hai Phong terminal closing hours require confirmation with local operations.',
        ),
      },
      vi: {
        title: 'Lịch cắt máng dịp Tết Nguyên Đán 2027',
        summary: 'Thời gian cắt máng CY và SI điều chỉnh trong tuần nghỉ lễ.',
      },
    },
    {
      tenantSlug: 'jp',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'jp-admin@one-poc.example',
      en: {
        title: 'ONE Japan Shipping Portal',
        summary: 'Local vessel cut-offs, terminal notices, and customer advisories in Japan.',
        content: makeRichText(
          ['Japan portal operations covering Tokyo, Yokohama, Osaka, and Kobe gateways.'],
          [
            {
              blockType: 'advisoryBanner',
              severity: 'info',
              title: 'Japan AFR Filing Notice',
              message:
                'Ensure Advance Filing Rules (AFR) manifest data is transmitted 24 hours prior to vessel departure from port of loading.',
              effectiveDate: '2026-12-20',
            },
          ],
        ),
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Japan Operations',
            heading: 'Japan Local Information Portal',
            subheading:
              'Kanto and Kansai export schedules, terminal handling charges, and Japanese-language B/L forms.',
            media: jpPortId,
            ctaLabel: 'All Local Portals',
            ctaHref: '/en/local-information',
          },
          {
            blockType: 'localOffices',
            heading: 'Japan Offices',
            offices: [
              {
                officeName: 'Tokyo Head Office',
                city: 'Tokyo',
                address: 'Minato-ku, Tokyo 108-0075, Japan',
                phone: '+81 3 5000 0000',
                email: 'jp.cs@one-poc.example',
                hours: 'Mon–Fri 09:00–17:30 JST',
              },
              {
                officeName: 'Kansai Branch',
                city: 'Osaka',
                address: 'Chuo-ku, Osaka 541-0053, Japan',
                phone: '+81 6 5000 0000',
                email: 'jp.osa@one-poc.example',
                hours: 'Mon–Fri 09:00–17:30 JST',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Yokohama & Kobe Closing Schedule',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'PS3',
                vesselName: 'ONE Commitment',
                terminal: 'Yokohama Minami Honmoku',
                cyCutoff: '2026-12-23 15:00',
                siCutoff: '2026-12-22 12:00',
                etd: '2026-12-25 08:00',
              },
              {
                serviceLane: 'FP2',
                vesselName: 'ONE Intelligence',
                terminal: 'Kobe Rokko Island',
                cyCutoff: '2026-12-24 16:00',
                siCutoff: '2026-12-23 11:00',
                etd: '2026-12-26 10:00',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Japan Local Charges',
            currency: 'JPY',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                containerSize: '20GP / 40HC',
                amount: '38,000 / 56,000',
                notes: 'Dry export containers at major Japan ports.',
              },
            ],
          },
        ],
      },
      ja: {
        title: 'ONE ジャパン 輸送ポータル',
        summary: '日本各港の本船スケジュール、カットオフ、ローカルチャージのご案内。',
      },
    },
    {
      tenantSlug: 'jp',
      slug: 'customs-afr-guide',
      reviewStatus: 'in_review',
      en: {
        title: 'Japan AFR Compliance Guide',
        summary: 'Updated checklist for Advance Filing Rules submissions.',
        content: makeRichText('Awaiting Global Reviewer or Japan Country Admin sign-off.'),
      },
      ja: {
        title: '日本 AFR 事前申告ガイド',
        summary: '出港24時間前ルール（AFR）の手続きチェックリスト（承認待ち）。',
      },
    },
    {
      tenantSlug: 'sg',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE Singapore Local Portal',
        summary: 'Tuas Mega Port hub schedules, transshipment advisories, and local customer care.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Asia Transshipment Hub',
            heading: 'Singapore Local Operations',
            subheading:
              'Coordinating high-frequency feeder and mainline connections at Tuas and Pasir Panjang.',
            media: sgPortId,
          },
          {
            blockType: 'localOffices',
            heading: 'Singapore Office',
            offices: [
              {
                officeName: 'Singapore Regional HQ',
                city: 'Singapore',
                address: '7 Straits View, Marina One East Tower',
                phone: '+65 6123 4500',
                email: 'sg.cs@one-poc.example',
                hours: 'Mon–Fri 08:30–17:30 SGT',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Hub Berth Windows',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'FE2',
                vesselName: 'ONE Innovation',
                terminal: 'Tuas Mega Port Berth T04',
                cyCutoff: '2026-12-22 20:00',
                siCutoff: '2026-12-21 17:00',
                etd: '2026-12-24 03:00',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Singapore Local Charges',
            currency: 'SGD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                containerSize: '40HC',
                amount: '340',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'us',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE United States Local Portal',
        summary: 'Port operations, intermodal rail ramps, and US customs advisories.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'North America',
            heading: 'United States Shipping Portal',
            subheading:
              'Serving Long Beach, New York/New Jersey, Savannah, and inland rail corridors.',
          },
          {
            blockType: 'advisoryBanner',
            severity: 'info',
            title: 'Inland Rail Dwell Update',
            message:
              'On-dock rail dwell times at Long Beach remain below 3.5 days with daily Midwest departures.',
            effectiveDate: '2026-12-19',
          },
          {
            blockType: 'localOffices',
            heading: 'US Regional Offices',
            offices: [
              {
                officeName: 'North America Customer Center',
                city: 'Richmond, VA',
                address: '8730 Stony Point Parkway, Richmond, VA',
                phone: '+1 800 555 0199',
                email: 'us.cs@one-poc.example',
                hours: 'Mon–Fri 08:00–17:00 EST',
              },
              {
                officeName: 'Long Beach West Coast Operations',
                city: 'Long Beach, CA',
                address: '111 West Ocean Blvd, Long Beach, CA',
                phone: '+1 844 413 6029',
                email: 'us.lax@one-poc.example',
                hours: 'Mon–Fri 08:00–17:00 PST',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Sample US Export Cut-offs',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'EC1',
                vesselName: 'ONE Competence',
                terminal: 'Port of Savannah Garden City',
                cyCutoff: '2026-12-23 16:00',
                siCutoff: '2026-12-22 14:00',
                etd: '2026-12-25 11:00',
              },
              {
                serviceLane: 'PS3',
                vesselName: 'ONE Commitment',
                terminal: 'Long Beach Pier J',
                cyCutoff: '2026-12-24 17:00',
                siCutoff: '2026-12-23 12:00',
                etd: '2026-12-26 09:00',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'United States Local Charges & Tariffs',
            currency: 'USD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge (Dry)',
                containerSize: '20GP / 40HC',
                amount: '510 / 685',
                notes: 'Applicable across US West and East Coast gateways.',
              },
              {
                chargeCode: 'DOC',
                description: 'Documentation Fee (Export B/L)',
                containerSize: 'Per B/L',
                amount: '65',
                notes: 'Reduced fee available for eB/L submissions.',
              },
              {
                chargeCode: 'CHASSIS',
                description: 'Standard Chassis Provision Fee',
                containerSize: 'Per Day',
                amount: '38',
                notes: 'Applies to carrier haulage movements.',
              },
              {
                chargeCode: 'DEM',
                description: 'Port Demurrage (Tier 1 after LFD)',
                containerSize: 'Per Container / Day',
                amount: '165',
                notes: 'Refer to Demurrage & Detention tab for terminal free time.',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'de',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE Germany Local Portal',
        summary: 'Hamburg and Bremerhaven operations, tariffs, and inland equipment release.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Europe',
            heading: 'Germany Local Information Portal',
            subheading: 'Deep-sea gateways in Hamburg and Bremerhaven linked to European rail.',
            media: deTerminalId,
          },
          {
            blockType: 'localOffices',
            heading: 'Germany Office',
            offices: [
              {
                officeName: 'Hamburg Branch',
                city: 'Hamburg',
                address: 'Ballindamm 40, 20095 Hamburg',
                phone: '+49 40 3000 0000',
                email: 'de.cs@one-poc.example',
                hours: 'Mon–Fri 08:30–17:00 CET',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Germany Local Charges',
            currency: 'EUR',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                containerSize: '40HC',
                amount: '265',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'br',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE Brazil Local Portal',
        summary: 'Santos and Paranaguá export cut-offs and reefer cargo services.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Latin America',
            heading: 'Brazil Local Information Portal',
            subheading:
              'Supporting agricultural, reefer, and industrial cargo across South America.',
          },
          {
            blockType: 'localOffices',
            heading: 'Brazil Office',
            offices: [
              {
                officeName: 'São Paulo Commercial Office',
                city: 'São Paulo',
                address: 'Av. Paulista 1000, São Paulo - SP',
                phone: '+55 11 4000 0000',
                email: 'br.cs@one-poc.example',
                hours: 'Mon–Fri 08:30–17:30 BRT',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Santos Export Cut-offs',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'SX1',
                vesselName: 'ONE Amazonia',
                terminal: 'Santos Brasil Tecon',
                cyCutoff: '2026-12-22 18:00',
                siCutoff: '2026-12-21 15:00',
                etd: '2026-12-24 14:00',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'ae',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE UAE Local Portal',
        summary: 'Jebel Ali transshipment schedules and Gulf feeder connections.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Middle East',
            heading: 'United Arab Emirates Portal',
            subheading: 'Strategic Middle East hub connecting Gulf, India, East Africa, and Asia.',
          },
          {
            blockType: 'localOffices',
            heading: 'Dubai Office',
            offices: [
              {
                officeName: 'Dubai Regional Desk',
                city: 'Dubai',
                address: 'JAFZA View 18, Jebel Ali, Dubai',
                phone: '+971 4 400 0000',
                email: 'ae.cs@one-poc.example',
                hours: 'Mon–Fri 08:30–17:00 GST',
              },
            ],
          },
          {
            blockType: 'schedulesCutoffs',
            heading: 'Jebel Ali Hub Schedule',
            effectiveDate: '2026-12-20',
            schedules: [
              {
                serviceLane: 'AG1',
                vesselName: 'ONE Harmony',
                terminal: 'DP World Jebel Ali T2',
                cyCutoff: '2026-12-23 12:00',
                siCutoff: '2026-12-22 10:00',
                etd: '2026-12-25 02:00',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'za',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE South Africa Local Portal',
        summary: 'Durban, Cape Town, and Coega container operations and local advisories.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Africa',
            heading: 'South Africa Local Portal',
            subheading:
              'Connecting Southern Africa trade with Asia, Europe, and the Americas via Durban and Cape Town.',
          },
          {
            blockType: 'advisoryBanner',
            severity: 'warning',
            title: 'Seasonal Reefer Peak Advisory',
            message:
              'Book citrus and perishable reefer plugs at least 14 days ahead during peak export windows.',
            effectiveDate: '2026-12-19',
          },
          {
            blockType: 'localOffices',
            heading: 'South Africa Office',
            offices: [
              {
                officeName: 'Durban Office',
                city: 'Durban',
                address: '200 Anton Lembede Street, Durban',
                phone: '+27 31 300 0000',
                email: 'za.cs@one-poc.example',
                hours: 'Mon–Fri 08:00–16:30 SAST',
              },
            ],
          },
        ],
      },
    },
    {
      tenantSlug: 'au',
      slug: 'home',
      reviewStatus: 'approved',
      reviewedByEmail: 'global-admin@one-poc.example',
      en: {
        title: 'ONE Australia Local Portal',
        summary: 'Sydney, Melbourne, Brisbane, and Fremantle schedules and biosecurity guidance.',
        layout: [
          {
            blockType: 'hero',
            eyebrow: 'Oceania',
            heading: 'Australia Local Information Portal',
            subheading: 'Dedicated Australia–Asia liner loops and seasonal biosecurity compliance.',
          },
          {
            blockType: 'localOffices',
            heading: 'Australia Office',
            offices: [
              {
                officeName: 'Sydney Office',
                city: 'Sydney',
                address: '100 Arthur Street, North Sydney NSW',
                phone: '+61 2 9000 0000',
                email: 'au.cs@one-poc.example',
                hours: 'Mon–Fri 08:30–17:00 AEST',
              },
            ],
          },
          {
            blockType: 'localChargesTariffs',
            heading: 'Australia Local Charges',
            currency: 'AUD',
            effectiveDate: '2027-01-01',
            charges: [
              {
                chargeCode: 'THC',
                description: 'Terminal Handling Charge',
                containerSize: '40HC',
                amount: '520',
              },
            ],
          },
        ],
      },
    },
  ];
}

const NEWS_SEEDS: readonly NewsSeedSpec[] = [
  {
    tenantSlug: 'global',
    slug: 'global-green-methanol-fleet-expansion',
    category: 'sustainability',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-reviewer@one-poc.example',
    publishedAt: '2026-12-18T08:00:00.000Z',
    featuredImageKey: 'greenShipping',
    en: {
      title: 'Dual-Fuel Methanol Fleet Expansion Enters Sea Trials',
      summary:
        'Next-generation 13,000 TEU vessels begin trials as part of the Net Zero 2050 fleet transition.',
      content: makeRichText([
        'Our latest methanol-ready container ships are completing sea trials ahead of Q1 2027 deployment on East–West corridors.',
        'Combined with shore-power readiness across key gateway ports, the program targets substantial well-to-wake emission reductions.',
      ]),
    },
    vi: {
      title: 'Đội tàu chạy methanol kép bắt đầu chạy thử nghiệm trên biển',
      summary:
        'Các tàu container thế hệ mới 13.000 TEU bước vào giai đoạn thử nghiệm trong lộ trình Net Zero 2050.',
      content: makeRichText(
        'Các tàu sẵn sàng sử dụng methanol đang hoàn tất thử nghiệm trước khi khai thác trên các tuyến Á–Âu và xuyên Thái Bình Dương.',
      ),
    },
    ja: {
      title: '二元燃料メタノール船の海上試運転を開始',
      summary: 'ネットゼロ2050計画の一環として次世代13,000TEU型コンテナ船の試運転が進行中です。',
      content: makeRichText(
        '主要東西航路への投入に向け、メタノール対応船の海上試運転を実施しています。',
      ),
    },
  },
  {
    tenantSlug: 'global',
    slug: 'global-fp2-schedule-enhancement',
    category: 'service-update',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-reviewer@one-poc.example',
    publishedAt: '2026-12-16T09:00:00.000Z',
    featuredImageKey: 'serviceEurope',
    en: {
      title: 'FP2 Far East–Europe Service Reliability Update',
      summary:
        'Additional buffer time at Singapore Tuas stabilizes arrival windows for Hamburg and Rotterdam.',
      content: makeRichText(
        'Effective January 2027, the FP2 loop incorporates optimized port stay buffers to protect weekly export cut-offs.',
      ),
    },
    vi: {
      title: 'Cập nhật độ tin cậy lịch tàu tuyến Á–Âu FP2',
      // Intentionally omit `summary` in `vi` to demonstrate automatic English fallback.
    },
    ja: {
      title: 'FP2 極東〜欧州航路スケジュール信頼性向上のご案内',
      summary:
        'シンガポール・トゥアス港での余裕時間調整により、ハンブルク・ロッテルダムの定時性を強化します。',
    },
  },
  {
    tenantSlug: 'global',
    slug: 'global-q1-earnings-release',
    category: 'press-release',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-12T07:30:00.000Z',
    featuredImageKey: 'serviceTranspacific',
    en: {
      title: 'Global Digital Portal Consolidation Milestones Announced',
      summary:
        'Replacing 27 regional Drupal instances with a single TypeScript Payload CMS architecture cuts upgrade effort.',
      content: makeRichText(
        'By sharing one PostgreSQL database and code-first schema, regional editors publish localized notices faster without configuration drift.',
      ),
    },
    ja: {
      title: 'グローバル・デジタルポータル統合のマイルストーンを発表',
      summary:
        '27の地域Drupalサイトを単一のTypeScript製Payload CMSへ統合し、保守・更新コストを削減。',
    },
  },
  {
    tenantSlug: 'global',
    slug: 'global-red-sea-routing-draft',
    category: 'advisory',
    reviewStatus: 'draft',
    en: {
      title: 'Red Sea Routing Assessment (Internal Draft)',
      summary: 'Draft advisory pending operational confirmation before submitting for review.',
      content: makeRichText('Internal draft only — excluded from public newsroom APIs.'),
    },
  },
  {
    tenantSlug: 'vn',
    slug: 'vn-cat-lai-export-cutoff-update',
    category: 'local-notice',
    reviewStatus: 'approved',
    reviewedByEmail: 'vn-admin@one-poc.example',
    publishedAt: '2026-12-17T06:00:00.000Z',
    featuredImageKey: 'vnTerminal',
    en: {
      title: 'Cat Lai Export CY Cut-off Time Update',
      summary:
        'Revised gate-in windows for EC1 and FP2 feeder sailings departing Ho Chi Minh City.',
      content: makeRichText(
        'Please complete customs clearance and eEIR registration 4 hours before updated CY cut-off times at Cat Lai Terminal.',
      ),
    },
    vi: {
      title: 'Cập nhật thời gian cắt máng CY xuất khẩu tại cảng Cát Lái',
      summary: 'Điều chỉnh khung giờ hạ bãi cho các tuyến EC1 và FP2 khởi hành từ TP. Hồ Chí Minh.',
      content: makeRichText(
        'Quý khách vui lòng hoàn tất thông quan và đăng ký eEIR trước giờ cắt máng mới 4 tiếng.',
      ),
    },
  },
  {
    tenantSlug: 'vn',
    slug: 'vn-thc-tariff-adjustment-2027',
    category: 'advisory',
    reviewStatus: 'in_review',
    en: {
      title: 'Vietnam 2027 Local THC Tariff Advisory (Pending Approval)',
      summary: 'Draft tariff adjustment submitted for Country Admin approval.',
      content: makeRichText(
        'Once approved, this advisory appears in both the Unified Newsroom and Vietnam Local Information portal.',
      ),
    },
    vi: {
      title: 'Thông báo điều chỉnh phụ phí THC Việt Nam 2027 (Chờ duyệt)',
      summary: 'Bản nháp đã gửi lên Quản trị viên quốc gia để phê duyệt.',
    },
  },
  {
    tenantSlug: 'jp',
    slug: 'jp-yokohama-berth-window-notice',
    category: 'local-notice',
    reviewStatus: 'approved',
    reviewedByEmail: 'jp-admin@one-poc.example',
    publishedAt: '2026-12-15T05:00:00.000Z',
    featuredImageKey: 'jpPort',
    en: {
      title: 'Yokohama Minami Honmoku Berth Window Notice',
      summary: 'Updated export receiving schedule for PS3 North America sailings.',
      content: makeRichText(
        'Terminal gate hours remain extended on Tuesdays and Thursdays to support peak export volume.',
      ),
    },
    ja: {
      title: '横浜南本牧ふ頭 バースウィンドウのご案内',
      summary: 'PS3北米航路における輸出コンテナ搬入スケジュールの更新について。',
      content: makeRichText('輸出物量の増加に対応し、火曜・木曜のゲート受付時間を延長します。'),
    },
  },
  {
    tenantSlug: 'jp',
    slug: 'jp-golden-week-operations-draft',
    category: 'advisory',
    reviewStatus: 'changes_requested',
    reviewNotes: 'Add Osaka/Kobe customer desk hours before resubmitting.',
    reviewedByEmail: 'jp-admin@one-poc.example',
    en: {
      title: 'Holiday Period Japan Customer Desk Schedule',
      summary: 'Draft schedule returned for Kansai branch office hours confirmation.',
      content: makeRichText('Awaiting updated Kansai desk hours from Osaka operations.'),
    },
    ja: {
      title: '大型連休期間中の日本窓口営業時間のご案内',
      summary: '関西支店の営業時間追記のため差し戻し中。',
    },
  },
  {
    tenantSlug: 'sg',
    slug: 'sg-tuas-automation-milestone',
    category: 'press-release',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-14T08:00:00.000Z',
    featuredImageKey: 'sgPort',
    en: {
      title: 'Tuas Mega Port Automated Berth Milestone',
      summary:
        'Faster quay-crane turnaround improves regional feeder connectivity in Southeast Asia.',
      content: makeRichText(
        'Automated guided vehicles and digital berth planning have reduced average vessel turnaround times by 11%.',
      ),
    },
  },
  {
    tenantSlug: 'us',
    slug: 'us-long-beach-rail-ramp-update',
    category: 'service-update',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-13T14:00:00.000Z',
    featuredImageKey: 'serviceMiddleEast',
    en: {
      title: 'Long Beach On-Dock Rail Transit Improvements',
      summary: 'Daily IPI block trains shorten transit to Chicago and Memphis.',
      content: makeRichText(
        'Coordinated rail slot reservations cut container dwell and improve supply-chain predictability for US importers.',
      ),
    },
  },
  {
    tenantSlug: 'de',
    slug: 'de-hamburg-winter-gate-hours',
    category: 'local-notice',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-11T10:00:00.000Z',
    featuredImageKey: 'deTerminal',
    en: {
      title: 'Hamburg Winter Terminal Gate Hours Notice',
      summary: 'Extended weekday truck slots announced for CTA and CTB terminals.',
      content: makeRichText(
        'Hauliers are encouraged to reserve off-peak slots via the terminal booking portal.',
      ),
    },
  },
  {
    tenantSlug: 'br',
    slug: 'br-santos-reefer-capacity-advisory',
    category: 'advisory',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-10T12:00:00.000Z',
    en: {
      title: 'Santos Reefer Capacity & Pre-Cooling Advisory',
      summary: 'Peak season reefer plug allocation guidance for Brazilian exporters.',
      content: makeRichText(
        'Confirm container temperature settings and genset availability before gate-in at Santos terminals.',
      ),
    },
  },
  {
    tenantSlug: 'ae',
    slug: 'ae-jebel-ali-transit-enhancement',
    category: 'service-update',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-09T08:00:00.000Z',
    en: {
      title: 'Jebel Ali Gulf Feeder Transit Enhancement',
      summary: 'Additional weekly connection links Dammam and Doha via Jebel Ali.',
      content: makeRichText(
        'The upgraded feeder rotation supports faster transshipment for Middle East industrial cargo.',
      ),
    },
  },
  {
    tenantSlug: 'za',
    slug: 'za-durban-port-congestion-advisory',
    category: 'advisory',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-08T09:00:00.000Z',
    en: {
      title: 'Durban Pier 2 Berth & Weather Advisory',
      summary: 'Operational mitigation plan for high-wind delays during summer swells.',
      content: makeRichText(
        'Customers receive automated schedule updates whenever berth windows shift due to weather holds.',
      ),
    },
  },
  {
    tenantSlug: 'au',
    slug: 'au-melbourne-biosecurity-notice',
    category: 'local-notice',
    reviewStatus: 'approved',
    reviewedByEmail: 'global-admin@one-poc.example',
    publishedAt: '2026-12-07T04:00:00.000Z',
    en: {
      title: 'Melbourne Import Biosecurity Treatment Reminder',
      summary: 'Seasonal BMSB documentation requirements for affected cargo origins.',
      content: makeRichText(
        'Ensure valid treatment certificates are lodged prior to vessel arrival in Melbourne or Sydney.',
      ),
    },
  },
];

async function ensureDemoUsers(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
  demoPassword: string,
): Promise<{ counts: CollectionSeedCounts; userIdsByEmail: Record<string, number> }> {
  let created = 0;
  let existing = 0;
  const userIdsByEmail: Record<string, number> = {};

  for (const spec of DEMO_USERS) {
    const found = await payload.find({
      collection: 'users',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: { email: { equals: spec.email } },
    });

    const existingDoc = found.docs[0];
    if (existingDoc) {
      userIdsByEmail[spec.email] = existingDoc.id;
      existing += 1;
      continue;
    }

    const tenants = (spec.tenantAssignments ?? []).flatMap((assignment) => {
      const tenantId = tenantIdsBySlug[assignment.tenantSlug];
      if (tenantId === undefined) {
        return [];
      }
      return [{ tenant: tenantId, roles: assignment.roles }];
    });

    const doc = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        email: spec.email,
        password: demoPassword,
        name: spec.name,
        ...(spec.globalRoles ? { globalRoles: spec.globalRoles } : {}),
        ...(spec.allowedLocales ? { allowedLocales: spec.allowedLocales } : {}),
        ...(tenants.length > 0 ? { tenants } : {}),
      },
    });
    userIdsByEmail[spec.email] = doc.id;
    created += 1;
  }

  return { counts: { created, existing }, userIdsByEmail };
}

async function ensureSampleMedia(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
): Promise<{ counts: CollectionSeedCounts; mediaIdsByKey: Record<string, number> }> {
  let created = 0;
  let existing = 0;
  const mediaIdsByKey: Record<string, number> = {};

  for (const spec of MEDIA_SEEDS) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const exactMatch = await payload.find({
      collection: 'media',
      limit: 1,
      depth: 0,
      locale: 'en',
      overrideAccess: true,
      where: {
        and: [{ tenant: { equals: tenantId } }, { filename: { equals: spec.filename } }],
      },
    });

    const stem = spec.filename.replace(/\.[^.]+$/, '');
    const refreshMedia = process.env.SEED_REFRESH_MEDIA === '1';
    const existingDoc =
      exactMatch.docs[0] ??
      (
        await payload.find({
          collection: 'media',
          limit: 1,
          depth: 0,
          locale: 'en',
          overrideAccess: true,
          where: {
            and: [
              { tenant: { equals: tenantId } },
              { filename: { contains: stem } },
              { alt: { equals: spec.en.alt } },
            ],
          },
        })
      ).docs[0] ??
      (refreshMedia
        ? (
            await payload.find({
              collection: 'media',
              limit: 1,
              depth: 0,
              locale: 'en',
              overrideAccess: true,
              where: {
                and: [{ tenant: { equals: tenantId } }, { filename: { contains: stem } }],
              },
            })
          ).docs[0]
        : undefined);
    if (existingDoc) {
      if (refreshMedia) {
        const assetBuffer = await loadSeedAssetBuffer(spec.filename);
        await payload.update({
          collection: 'media',
          id: existingDoc.id,
          locale: 'en',
          overrideAccess: true,
          context: SEED_CONTEXT,
          data: {
            alt: spec.en.alt,
            ...(spec.en.caption ? { caption: spec.en.caption } : {}),
            focalX: spec.focalX,
            focalY: spec.focalY,
          },
          file: {
            data: assetBuffer,
            mimetype: spec.mimeType,
            name: spec.filename,
            size: assetBuffer.length,
          },
        });
        for (const locale of ['vi', 'ja'] as const satisfies readonly SupportedLocale[]) {
          const localized = spec[locale];
          if (!localized) {
            continue;
          }
          await payload.update({
            collection: 'media',
            id: existingDoc.id,
            locale,
            overrideAccess: true,
            context: SEED_CONTEXT,
            data: localized,
          });
        }
      }
      mediaIdsByKey[spec.key] = existingDoc.id;
      existing += 1;
      continue;
    }

    const assetBuffer = await loadSeedAssetBuffer(spec.filename);
    const createdDoc = await payload.create({
      collection: 'media',
      locale: 'en',
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        alt: spec.en.alt,
        ...(spec.en.caption ? { caption: spec.en.caption } : {}),
        focalX: spec.focalX,
        focalY: spec.focalY,
      },
      file: {
        data: assetBuffer,
        mimetype: spec.mimeType,
        name: spec.filename,
        size: assetBuffer.length,
      },
    });

    for (const locale of ['vi', 'ja'] as const satisfies readonly SupportedLocale[]) {
      const localized = spec[locale];
      if (!localized) {
        continue;
      }
      await payload.update({
        collection: 'media',
        id: createdDoc.id,
        locale,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: localized,
      });
    }

    mediaIdsByKey[spec.key] = createdDoc.id;
    created += 1;
  }

  return { counts: { created, existing }, mediaIdsByKey };
}

async function ensureSiteSettings(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
  mediaIdsByKey: Record<string, number>,
): Promise<CollectionSeedCounts> {
  let created = 0;
  let existing = 0;

  for (const spec of SITE_SETTINGS_SEEDS) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const found = await payload.find({
      collection: 'site-settings',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: { tenant: { equals: tenantId } },
    });

    if (found.docs.length > 0) {
      existing += 1;
      continue;
    }

    const logoId = spec.logoKey ? mediaIdsByKey[spec.logoKey] : undefined;
    const heroImageId = spec.heroImageKey ? mediaIdsByKey[spec.heroImageKey] : undefined;

    const createdDoc = await payload.create({
      collection: 'site-settings',
      locale: 'en',
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        siteTitle: spec.en.siteTitle,
        tagline: spec.en.tagline,
        officeHours: spec.en.officeHours,
        ...(spec.en.announcementBanner ? { announcementBanner: spec.en.announcementBanner } : {}),
        supportEmail: spec.supportEmail,
        supportPhone: spec.supportPhone,
        ...(logoId !== undefined ? { logo: logoId } : {}),
        ...(heroImageId !== undefined ? { heroImage: heroImageId } : {}),
      },
    });

    for (const locale of ['vi', 'ja'] as const) {
      const localized = spec[locale];
      if (!localized) {
        continue;
      }
      await payload.update({
        collection: 'site-settings',
        id: createdDoc.id,
        locale,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: localized,
      });
    }

    created += 1;
  }

  return { created, existing };
}

async function ensureNavigation(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
): Promise<CollectionSeedCounts> {
  let created = 0;
  let existing = 0;

  for (const spec of NAVIGATION_SEEDS) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const found = await payload.find({
      collection: 'navigation',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: { tenant: { equals: tenantId } },
    });

    if (found.docs.length > 0) {
      existing += 1;
      continue;
    }

    const createdDoc = await payload.create({
      collection: 'navigation',
      locale: 'en',
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        items: spec.items.map((item) => ({
          label: item.enLabel,
          href: item.href,
          openInNewTab: item.openInNewTab ?? false,
        })),
        footerLinks: spec.footerLinks.map((link) => ({
          label: link.enLabel,
          href: link.href,
        })),
      },
    });

    const createdItems = createdDoc.items ?? [];
    const createdFooterLinks = createdDoc.footerLinks ?? [];

    for (const locale of ['vi', 'ja'] as const) {
      const hasTranslation =
        spec.items.some((item) =>
          locale === 'vi' ? Boolean(item.viLabel) : Boolean(item.jaLabel),
        ) ||
        spec.footerLinks.some((link) =>
          locale === 'vi' ? Boolean(link.viLabel) : Boolean(link.jaLabel),
        );

      if (!hasTranslation) {
        continue;
      }

      await payload.update({
        collection: 'navigation',
        id: createdDoc.id,
        locale,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: {
          items: spec.items.map((item, index) => ({
            id: createdItems[index]?.id,
            label: (locale === 'vi' ? item.viLabel : item.jaLabel) ?? item.enLabel,
            href: item.href,
            openInNewTab: item.openInNewTab ?? false,
          })),
          footerLinks: spec.footerLinks.map((link, index) => ({
            id: createdFooterLinks[index]?.id,
            label: (locale === 'vi' ? link.viLabel : link.jaLabel) ?? link.enLabel,
            href: link.href,
          })),
        },
      });
    }

    created += 1;
  }

  return { created, existing };
}

async function ensurePages(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
  mediaIdsByKey: Record<string, number>,
  userIdsByEmail: Record<string, number>,
): Promise<CollectionSeedCounts> {
  let created = 0;
  let existing = 0;

  for (const spec of buildPageSeeds(mediaIdsByKey)) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const found = await payload.find({
      collection: 'pages',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: {
        and: [{ slug: { equals: spec.slug } }, { tenant: { equals: tenantId } }],
      },
    });

    const isPublished = spec.reviewStatus === 'approved';
    const refreshMedia = process.env.SEED_REFRESH_MEDIA === '1';
    if (found.docs.length > 0) {
      const existingPage = found.docs[0];
      if (refreshMedia && existingPage && spec.en.layout) {
        await payload.update({
          collection: 'pages',
          id: existingPage.id,
          locale: 'en',
          draft: !isPublished,
          overrideAccess: true,
          context: SEED_CONTEXT,
          data: {
            layout: spec.en.layout,
            _status: isPublished ? 'published' : 'draft',
            published: isPublished,
          },
        });
      }
      existing += 1;
      continue;
    }

    const reviewedBy = spec.reviewedByEmail ? userIdsByEmail[spec.reviewedByEmail] : undefined;
    const reviewedAt =
      spec.reviewStatus === 'approved' || spec.reviewStatus === 'changes_requested'
        ? '2026-12-18T12:00:00.000Z'
        : undefined;

    const createdDoc = await payload.create({
      collection: 'pages',
      locale: 'en',
      draft: !isPublished,
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        slug: spec.slug,
        title: spec.en.title,
        summary: spec.en.summary,
        ...(spec.en.content ? { content: spec.en.content } : {}),
        ...(spec.en.layout ? { layout: spec.en.layout } : {}),
        reviewStatus: spec.reviewStatus,
        ...(spec.reviewNotes ? { reviewNotes: spec.reviewNotes } : {}),
        ...(reviewedBy !== undefined ? { reviewedBy } : {}),
        ...(reviewedAt ? { reviewedAt } : {}),
        _status: isPublished ? 'published' : 'draft',
        published: isPublished,
      },
    });

    for (const locale of ['vi', 'ja'] as const) {
      const localized = spec[locale];
      if (!localized) {
        continue;
      }
      await payload.update({
        collection: 'pages',
        id: createdDoc.id,
        locale,
        draft: !isPublished,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: {
          ...localized,
          _status: isPublished ? 'published' : 'draft',
        },
      });
    }

    created += 1;
  }

  return { created, existing };
}

async function ensureNews(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
  mediaIdsByKey: Record<string, number>,
  userIdsByEmail: Record<string, number>,
): Promise<CollectionSeedCounts> {
  let created = 0;
  let existing = 0;

  for (const spec of NEWS_SEEDS) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const found = await payload.find({
      collection: 'news',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: {
        and: [{ slug: { equals: spec.slug } }, { tenant: { equals: tenantId } }],
      },
    });

    const isPublished = spec.reviewStatus === 'approved';
    const featuredImage = spec.featuredImageKey ? mediaIdsByKey[spec.featuredImageKey] : undefined;
    const refreshMedia = process.env.SEED_REFRESH_MEDIA === '1';
    if (found.docs.length > 0) {
      const existingArticle = found.docs[0];
      if (refreshMedia && existingArticle && featuredImage !== undefined) {
        await payload.update({
          collection: 'news',
          id: existingArticle.id,
          locale: 'en',
          draft: !isPublished,
          overrideAccess: true,
          context: SEED_CONTEXT,
          data: {
            featuredImage,
            _status: isPublished ? 'published' : 'draft',
            published: isPublished,
          },
        });
      }
      existing += 1;
      continue;
    }

    const reviewedBy = spec.reviewedByEmail ? userIdsByEmail[spec.reviewedByEmail] : undefined;
    const reviewedAt =
      spec.reviewStatus === 'approved' || spec.reviewStatus === 'changes_requested'
        ? '2026-12-18T12:00:00.000Z'
        : undefined;

    const createdDoc = await payload.create({
      collection: 'news',
      locale: 'en',
      draft: !isPublished,
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        slug: spec.slug,
        category: spec.category,
        title: spec.en.title,
        summary: spec.en.summary,
        content: spec.en.content,
        ...(featuredImage !== undefined ? { featuredImage } : {}),
        ...(spec.publishedAt ? { publishedAt: spec.publishedAt } : {}),
        reviewStatus: spec.reviewStatus,
        ...(spec.reviewNotes ? { reviewNotes: spec.reviewNotes } : {}),
        ...(reviewedBy !== undefined ? { reviewedBy } : {}),
        ...(reviewedAt ? { reviewedAt } : {}),
        _status: isPublished ? 'published' : 'draft',
        published: isPublished,
      },
    });

    for (const locale of ['vi', 'ja'] as const) {
      const localized = spec[locale];
      if (!localized) {
        continue;
      }
      await payload.update({
        collection: 'news',
        id: createdDoc.id,
        locale,
        draft: !isPublished,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: {
          ...localized,
          _status: isPublished ? 'published' : 'draft',
        },
      });
    }

    created += 1;
  }

  return { created, existing };
}

function buildSeedFormField(
  field: LocalizedFormFieldSeed,
  locale: SupportedLocale,
  existingField?: { id?: string | null; options?: Array<{ id?: string | null }> | null },
) {
  const label =
    locale === 'vi'
      ? (field.viLabel ?? field.enLabel)
      : locale === 'ja'
        ? (field.jaLabel ?? field.enLabel)
        : field.enLabel;
  const base = {
    ...(existingField?.id ? { id: existingField.id } : {}),
    name: field.name,
    label,
    required: field.required,
    ...(field.width !== undefined ? { width: field.width } : {}),
  };

  if (field.blockType === 'select') {
    return {
      ...base,
      blockType: 'select' as const,
      ...(field.placeholder ? { placeholder: field.placeholder } : {}),
      options: (field.options ?? []).map((opt, optIdx) => ({
        ...(existingField?.options?.[optIdx]?.id ? { id: existingField.options[optIdx].id } : {}),
        value: opt.value,
        label:
          locale === 'vi'
            ? (opt.viLabel ?? opt.enLabel)
            : locale === 'ja'
              ? (opt.jaLabel ?? opt.enLabel)
              : opt.enLabel,
      })),
    };
  }

  if (field.blockType === 'radio') {
    return {
      ...base,
      blockType: 'radio' as const,
      options: (field.options ?? []).map((opt, optIdx) => ({
        ...(existingField?.options?.[optIdx]?.id ? { id: existingField.options[optIdx].id } : {}),
        value: opt.value,
        label:
          locale === 'vi'
            ? (opt.viLabel ?? opt.enLabel)
            : locale === 'ja'
              ? (opt.jaLabel ?? opt.enLabel)
              : opt.enLabel,
      })),
    };
  }

  return {
    ...base,
    blockType: field.blockType,
  };
}

async function ensureForms(
  payload: Payload,
  tenantIdsBySlug: Record<string, number>,
): Promise<CollectionSeedCounts> {
  let created = 0;
  let existing = 0;

  for (const spec of FORM_SEEDS) {
    const tenantId = tenantIdsBySlug[spec.tenantSlug];
    if (tenantId === undefined) {
      continue;
    }

    const found = await payload.find({
      collection: 'forms',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      where: {
        and: [{ slug: { equals: spec.slug } }, { tenant: { equals: tenantId } }],
      },
    });

    if (found.docs.length > 0) {
      existing += 1;
      continue;
    }

    const createdDoc = await payload.create({
      collection: 'forms',
      locale: 'en',
      overrideAccess: true,
      context: SEED_CONTEXT,
      data: {
        tenant: tenantId,
        slug: spec.slug,
        published: true,
        title: spec.en.title,
        submitButtonLabel: spec.en.submitButtonLabel,
        confirmationType: 'message',
        confirmationMessage: makeRichText(spec.en.confirmationText),
        fields: spec.fields.map((field) => buildSeedFormField(field, 'en')),
      },
    });

    const createdFields = createdDoc.fields ?? [];

    for (const locale of ['vi', 'ja'] as const) {
      const localized = spec[locale];
      if (!localized) {
        continue;
      }

      await payload.update({
        collection: 'forms',
        id: createdDoc.id,
        locale,
        overrideAccess: true,
        context: SEED_CONTEXT,
        data: {
          title: localized.title,
          submitButtonLabel: localized.submitButtonLabel,
          confirmationMessage: makeRichText(localized.confirmationText),
          fields: spec.fields.map((field, index) => {
            const existingField = createdFields[index];
            const options =
              existingField && 'options' in existingField ? existingField.options : null;
            return buildSeedFormField(field, locale, {
              id: existingField?.id,
              options,
            });
          }),
        },
      });
    }

    created += 1;
  }

  return { created, existing };
}

/**
 * Idempotently seeds all stakeholder demo data: 27 canonical tenants across 7 shipping regions,
 * role-specific demo accounts, sample media with focal points, localized site settings/navigation,
 * corporate & country portal pages (all shipping blocks + embedded Lexical blocks), global/local
 * news across categories and editorial review states, and tenant-scoped localized forms.
 *
 * Uses `context: { disableRevalidate: true }` so seeding never dispatches outbound webhooks.
 */
export async function seedDemoData(payload: Payload): Promise<SeedDemoSummary> {
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? DEMO_DEFAULT_PASSWORD;
  const tenants = await seedCanonicalTenants(payload);
  const { counts: users, userIdsByEmail } = await ensureDemoUsers(
    payload,
    tenants.tenantIdsBySlug,
    demoPassword,
  );
  const { counts: media, mediaIdsByKey } = await ensureSampleMedia(
    payload,
    tenants.tenantIdsBySlug,
  );
  const siteSettings = await ensureSiteSettings(payload, tenants.tenantIdsBySlug, mediaIdsByKey);
  const navigation = await ensureNavigation(payload, tenants.tenantIdsBySlug);
  const pages = await ensurePages(payload, tenants.tenantIdsBySlug, mediaIdsByKey, userIdsByEmail);
  const news = await ensureNews(payload, tenants.tenantIdsBySlug, mediaIdsByKey, userIdsByEmail);
  const forms = await ensureForms(payload, tenants.tenantIdsBySlug);

  return {
    tenants,
    users,
    media,
    siteSettings,
    navigation,
    pages,
    news,
    forms,
  };
}
