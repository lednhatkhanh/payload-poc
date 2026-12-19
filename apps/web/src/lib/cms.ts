import { PayloadSDK } from '@payloadcms/sdk';
import type {
  Config,
  Form,
  FormSubmission,
  Navigation,
  News,
  Page,
  SiteSetting,
  Tenant,
} from '@repo/payload-types';
import type { Where } from 'payload';
import { DEFAULT_LOCALE, type SupportedLocale } from './locales.ts';
import { extractPayloadTokenFromCookie } from './preview.ts';

export type CmsClientOptions = {
  baseURL?: string;
  cookie?: string;
  fetch?: typeof globalThis.fetch;
  headers?: HeadersInit;
};

export type PageQueryOptions = {
  cookie?: string;
  draft?: boolean;
  headers?: HeadersInit;
  locale?: SupportedLocale;
  tenantId?: number | string;
};

export type NewsCategory = News['category'];

export type NewsQueryOptions = PageQueryOptions & {
  category?: NewsCategory;
  depth?: number;
  limit?: number;
};

export type FormSubmissionEntry = {
  field: string;
  value: string;
};

function resolveCmsApiUrl(): string {
  const rawUrl = process.env.CMS_URL ?? process.env.NEXT_PUBLIC_CMS_URL ?? 'http://127.0.0.1:3001';
  const normalized = rawUrl.replace(/\/$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

function buildHeaders(headers?: HeadersInit, cookie?: string): Record<string, string> | undefined {
  if (!headers && !cookie) {
    return undefined;
  }
  const merged = new Headers(headers);
  if (cookie && !merged.has('cookie')) {
    merged.set('cookie', cookie);
  }
  if (cookie && !merged.has('authorization')) {
    const token = extractPayloadTokenFromCookie(cookie);
    if (token) {
      merged.set('authorization', `JWT ${token}`);
    }
  }
  const record: Record<string, string> = {};
  merged.forEach((value, key) => {
    record[key] = value;
  });
  return record;
}

/**
 * Creates a typed `@payloadcms/sdk` REST client bound to `@repo/payload-types`'s `Config`.
 */
export function createCmsClient(options: CmsClientOptions = {}): PayloadSDK<Config> {
  const headers = buildHeaders(options.headers, options.cookie);
  return new PayloadSDK<Config>({
    baseInit: headers ? { headers } : undefined,
    baseURL: options.baseURL ?? resolveCmsApiUrl(),
    fetch: options.fetch,
  });
}

function isPayloadSdk(value: unknown): value is PayloadSDK<Config> {
  return Boolean(value && typeof value === 'object' && 'find' in value);
}

function resolveClientAndOptions<TOptions extends object = PageQueryOptions>(
  clientOrOptions?: PayloadSDK<Config> | TOptions,
  maybeClient?: PayloadSDK<Config>,
): { client: PayloadSDK<Config>; options: Partial<TOptions> } {
  const client = isPayloadSdk(clientOrOptions)
    ? clientOrOptions
    : (maybeClient ?? createCmsClient());
  const options: Partial<TOptions> = isPayloadSdk(clientOrOptions) ? {} : (clientOrOptions ?? {});
  return { client, options };
}

/**
 * Fetches all Global + Country tenants sorted alphabetically by name.
 */
export async function getTenants(
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<Tenant[]> {
  const result = await client.find({
    collection: 'tenants',
    limit: 50,
    sort: 'name',
  });

  return result.docs;
}

/**
 * Fetches a single tenant by slug (e.g. `global`, `vn`, `jp`).
 */
export async function getTenantBySlug(
  slug: string,
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<Tenant | null> {
  const result = await client.find({
    collection: 'tenants',
    limit: 1,
    where: {
      slug: {
        equals: slug,
      },
    },
  });

  return result.docs[0] ?? null;
}

/**
 * Fetches the singleton `site-settings` document for a tenant in the requested locale (falling back to `en`).
 */
export async function getTenantSiteSettings(
  tenantId: number | string,
  locale: SupportedLocale = DEFAULT_LOCALE,
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<SiteSetting | null> {
  const result = await client.find({
    collection: 'site-settings',
    depth: 1,
    limit: 1,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    where: {
      tenant: {
        equals: tenantId,
      },
    },
  });

  return result.docs[0] ?? null;
}

/**
 * Fetches the singleton `navigation` document for a tenant in the requested locale (falling back to `en`).
 */
export async function getTenantNavigation(
  tenantId: number | string,
  locale: SupportedLocale = DEFAULT_LOCALE,
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<Navigation | null> {
  const result = await client.find({
    collection: 'navigation',
    limit: 1,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    where: {
      tenant: {
        equals: tenantId,
      },
    },
  });

  return result.docs[0] ?? null;
}

/**
 * Fetches a single published `Page` by slug (optionally scoped by tenant and locale).
 */
export async function getPublishedPageBySlug(
  slug: string,
  clientOrOptions?: PayloadSDK<Config> | PageQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<Page | null> {
  const client = isPayloadSdk(clientOrOptions)
    ? clientOrOptions
    : (maybeClient ?? createCmsClient());
  const options: PageQueryOptions = isPayloadSdk(clientOrOptions) ? {} : (clientOrOptions ?? {});

  const conditions: Where[] = [{ slug: { equals: slug } }];
  if (!options.draft) {
    conditions.push({ published: { equals: true } });
  }
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }

  const requestHeaders = buildHeaders(options.headers, options.cookie);
  const init: RequestInit | undefined =
    options.draft || requestHeaders
      ? {
          ...(options.draft ? { cache: 'no-store' as const } : {}),
          ...(requestHeaders ? { headers: requestHeaders } : {}),
        }
      : {
          next: {
            tags: ['pages'],
          },
        };

  const result = await client.find(
    {
      collection: 'pages',
      depth: 2,
      ...(options.draft ? { draft: true } : {}),
      limit: 1,
      locale: options.locale ?? DEFAULT_LOCALE,
      fallbackLocale: DEFAULT_LOCALE,
      where: {
        and: conditions,
      },
    },
    init,
  );

  return result.docs[0] ?? null;
}

/**
 * Fetches published `Page` records ordered by most recently updated first.
 */
export async function getPublishedPages(
  clientOrOptions?: PayloadSDK<Config> | PageQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<Page[]> {
  const client = isPayloadSdk(clientOrOptions)
    ? clientOrOptions
    : (maybeClient ?? createCmsClient());
  const options: PageQueryOptions = isPayloadSdk(clientOrOptions) ? {} : (clientOrOptions ?? {});

  const conditions: Where[] = [{ published: { equals: true } }];
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }

  const result = await client.find({
    collection: 'pages',
    depth: 2,
    limit: 20,
    locale: options.locale ?? DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    sort: '-updatedAt',
    where: {
      and: conditions,
    },
  });

  return result.docs;
}

/**
 * Fetches published `News` articles ordered by `publishedAt` descending (optionally filtered by tenant and category).
 */
export async function getPublishedNews(
  clientOrOptions?: PayloadSDK<Config> | NewsQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<News[]> {
  const { client, options } = resolveClientAndOptions<NewsQueryOptions>(
    clientOrOptions,
    maybeClient,
  );

  const conditions: Where[] = [{ published: { equals: true } }];
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }
  if (options.category !== undefined) {
    conditions.push({ category: { equals: options.category } });
  }

  const result = await client.find({
    collection: 'news',
    depth: options.depth ?? 2,
    limit: options.limit ?? 20,
    locale: options.locale ?? DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    sort: '-publishedAt',
    where: {
      and: conditions,
    },
  });

  return result.docs;
}

/**
 * Fetches a single published `News` article by slug (optionally scoped by tenant, category, and locale).
 */
export async function getPublishedNewsBySlug(
  slug: string,
  clientOrOptions?: PayloadSDK<Config> | NewsQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<News | null> {
  const { client, options } = resolveClientAndOptions<NewsQueryOptions>(
    clientOrOptions,
    maybeClient,
  );

  const conditions: Where[] = [{ slug: { equals: slug } }];
  if (!options.draft) {
    conditions.push({ published: { equals: true } });
  }
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }
  if (options.category !== undefined) {
    conditions.push({ category: { equals: options.category } });
  }

  const requestHeaders = buildHeaders(options.headers, options.cookie);
  const init: RequestInit | undefined =
    options.draft || requestHeaders
      ? {
          ...(options.draft ? { cache: 'no-store' as const } : {}),
          ...(requestHeaders ? { headers: requestHeaders } : {}),
        }
      : {
          next: {
            tags: ['news'],
          },
        };

  const result = await client.find(
    {
      collection: 'news',
      depth: options.depth ?? 2,
      ...(options.draft ? { draft: true } : {}),
      limit: 1,
      locale: options.locale ?? DEFAULT_LOCALE,
      fallbackLocale: DEFAULT_LOCALE,
      where: {
        and: conditions,
      },
    },
    init,
  );

  return result.docs[0] ?? null;
}

/**
 * Fetches published `Form` definitions (optionally scoped by tenant and locale, falling back to `en`).
 */
export async function getPublishedForms(
  clientOrOptions?: PayloadSDK<Config> | PageQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<Form[]> {
  const { client, options } = resolveClientAndOptions(clientOrOptions, maybeClient);

  const conditions: Where[] = [{ published: { equals: true } }];
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }

  const result = await client.find({
    collection: 'forms',
    limit: 20,
    locale: options.locale ?? DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    sort: 'title',
    where: {
      and: conditions,
    },
  });

  return result.docs;
}

/**
 * Fetches a single published `Form` by slug (optionally scoped by tenant and locale).
 */
export async function getPublishedFormBySlug(
  slug: string,
  clientOrOptions?: PayloadSDK<Config> | PageQueryOptions,
  maybeClient?: PayloadSDK<Config>,
): Promise<Form | null> {
  const { client, options } = resolveClientAndOptions(clientOrOptions, maybeClient);

  const conditions: Where[] = [{ slug: { equals: slug } }, { published: { equals: true } }];
  if (options.tenantId !== undefined) {
    conditions.push({ tenant: { equals: options.tenantId } });
  }

  const result = await client.find({
    collection: 'forms',
    limit: 1,
    locale: options.locale ?? DEFAULT_LOCALE,
    fallbackLocale: DEFAULT_LOCALE,
    where: {
      and: conditions,
    },
  });

  return result.docs[0] ?? null;
}

/**
 * Submits form values to Payload `form-submissions`.
 * Intentionally omits `tenant` so the CMS derives and stamps the tenant server-side from the form.
 */
export async function submitForm(
  formId: number,
  submissionData: FormSubmissionEntry[],
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<FormSubmission> {
  return client.create({
    collection: 'form-submissions',
    data: {
      form: formId,
      submissionData,
    },
  });
}
