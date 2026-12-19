import { mcpPlugin } from '@payloadcms/plugin-mcp';
import { type PayloadRequest, UnauthorizedError } from 'payload';
import { z } from 'zod';

const AUTHORIZATION_TOKEN_PATTERN = /^(?:Bearer|users\s+API-Key)\s+(\S+)$/i;
const SUMMARY_LOCALE_OPTIONS = ['en', 'vi', 'ja'] as const;

type SummaryLocale = (typeof SUMMARY_LOCALE_OPTIONS)[number];

type TenantSummary = {
  id: number | string;
  slug: string;
  name: string;
  countryCode: string | null;
  region: string | null;
  isGlobal: boolean;
  pages: {
    total: number;
    published: number;
    draft: number;
  };
  news: {
    total: number;
    published: number;
    draft: number;
  };
};

type ShippingPortalSummary = {
  locale: SummaryLocale;
  tenantCount: number;
  totals: {
    pages: number;
    publishedPages: number;
    draftPages: number;
    news: number;
    publishedNews: number;
    draftNews: number;
  };
  tenants: TenantSummary[];
};

const shippingPortalSummaryParameters = {
  tenantSlug: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe('Optional tenant slug filter (for example "global", "vn", or "jp").'),
  locale: z
    .enum(SUMMARY_LOCALE_OPTIONS)
    .optional()
    .describe('Optional locale code for reporting context ("en", "vi", or "ja").'),
};

function extractMcpApiKey(authorization: string | null): string | null {
  if (!authorization) {
    return null;
  }

  const match = AUTHORIZATION_TOKEN_PATTERN.exec(authorization.trim());
  return match?.[1] ?? null;
}

async function countCollectionForTenant(
  req: PayloadRequest,
  collection: 'pages' | 'news',
  tenantId: number | string,
  locale: SummaryLocale,
  published?: boolean,
): Promise<number> {
  if (!req.user) {
    throw new UnauthorizedError();
  }

  const result = await req.payload.count({
    collection,
    locale,
    overrideAccess: false,
    req,
    user: req.user,
    where:
      published === undefined
        ? {
            tenant: {
              equals: tenantId,
            },
          }
        : {
            and: [
              {
                tenant: {
                  equals: tenantId,
                },
              },
              {
                published: {
                  equals: published,
                },
              },
            ],
          },
  });

  return result.totalDocs;
}

async function handleShippingPortalSummary(
  args: Record<string, unknown>,
  req: PayloadRequest,
): Promise<{ content: Array<{ text: string; type: 'text' }> }> {
  if (!req.user) {
    throw new UnauthorizedError();
  }

  const parsedArgs = z.object(shippingPortalSummaryParameters).parse(args);
  const locale: SummaryLocale = parsedArgs.locale ?? 'en';

  const tenantsResult = await req.payload.find({
    collection: 'tenants',
    depth: 0,
    limit: 100,
    locale,
    overrideAccess: false,
    pagination: false,
    req,
    sort: 'slug',
    user: req.user,
    ...(parsedArgs.tenantSlug
      ? {
          where: {
            slug: {
              equals: parsedArgs.tenantSlug,
            },
          },
        }
      : {}),
  });

  const tenants: TenantSummary[] = [];

  for (const tenant of tenantsResult.docs) {
    // Sequential queries avoid overlapping executions on the same pg client.
    const totalPages = await countCollectionForTenant(req, 'pages', tenant.id, locale);
    const publishedPages = await countCollectionForTenant(req, 'pages', tenant.id, locale, true);
    const totalNews = await countCollectionForTenant(req, 'news', tenant.id, locale);
    const publishedNews = await countCollectionForTenant(req, 'news', tenant.id, locale, true);

    tenants.push({
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      countryCode: tenant.countryCode ?? null,
      region: tenant.region ?? null,
      isGlobal: Boolean(tenant.isGlobal),
      pages: {
        total: totalPages,
        published: publishedPages,
        draft: Math.max(0, totalPages - publishedPages),
      },
      news: {
        total: totalNews,
        published: publishedNews,
        draft: Math.max(0, totalNews - publishedNews),
      },
    });
  }

  const totals = tenants.reduce(
    (acc, tenant) => ({
      pages: acc.pages + tenant.pages.total,
      publishedPages: acc.publishedPages + tenant.pages.published,
      draftPages: acc.draftPages + tenant.pages.draft,
      news: acc.news + tenant.news.total,
      publishedNews: acc.publishedNews + tenant.news.published,
      draftNews: acc.draftNews + tenant.news.draft,
    }),
    {
      pages: 0,
      publishedPages: 0,
      draftPages: 0,
      news: 0,
      publishedNews: 0,
      draftNews: 0,
    },
  );

  const summary: ShippingPortalSummary = {
    locale,
    tenantCount: tenants.length,
    totals,
    tenants,
  };

  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(summary, null, 2),
      },
    ],
  };
}

/**
 * Configures `@payloadcms/plugin-mcp` with strict user-scoped API key authentication
 * and tenant-isolated collection and summary tools (`overrideAccess: false`).
 */
export const shippingMcpPlugin = mcpPlugin({
  collections: {
    pages: {
      description: 'Corporate and country local information pages scoped by tenant.',
      enabled: {
        create: true,
        delete: false,
        find: true,
        update: true,
      },
    },
    news: {
      description:
        'Global and country local news articles and customer advisories scoped by tenant.',
      enabled: {
        create: true,
        delete: false,
        find: true,
        update: true,
      },
    },
    tenants: {
      description: 'Global and country shipping portal tenants visible to the authenticated user.',
      enabled: {
        create: false,
        delete: false,
        find: true,
        update: false,
      },
    },
  },
  mcp: {
    serverOptions: {
      instructions:
        'Multi-tenant container shipping portal MCP server. All queries and writes are strictly scoped to the authenticated API key user and their assigned tenant permissions.',
      serverInfo: {
        name: 'shipping-portal-mcp',
        version: '1.0.0',
      },
    },
    tools: [
      {
        name: 'shippingPortalSummary',
        description:
          'Summarize visible shipping portal tenants along with per-tenant and total page/news counts (total, published, draft) using the authenticated user access scope.',
        parameters: shippingPortalSummaryParameters,
        handler: handleShippingPortalSummary,
      },
    ],
  },
  overrideAuth: async (req, getDefaultMcpAccessSettings) => {
    const apiKey = extractMcpApiKey(req.headers.get('Authorization'));
    if (!apiKey) {
      throw new UnauthorizedError();
    }

    return await getDefaultMcpAccessSettings(apiKey);
  },
});
