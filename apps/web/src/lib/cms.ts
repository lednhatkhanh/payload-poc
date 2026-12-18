import { PayloadSDK } from '@payloadcms/sdk';
import type { Config, Page } from '@repo/payload-types';

export type CmsClientOptions = {
  baseURL?: string;
  fetch?: typeof globalThis.fetch;
};

function resolveCmsApiUrl(): string {
  const rawUrl = process.env.CMS_URL ?? process.env.NEXT_PUBLIC_CMS_URL ?? 'http://127.0.0.1:3001';
  const normalized = rawUrl.replace(/\/$/, '');
  return normalized.endsWith('/api') ? normalized : `${normalized}/api`;
}

/**
 * Creates a typed `@payloadcms/sdk` REST client bound to `@repo/payload-types`'s `Config`.
 */
export function createCmsClient(options: CmsClientOptions = {}): PayloadSDK<Config> {
  return new PayloadSDK<Config>({
    baseURL: options.baseURL ?? resolveCmsApiUrl(),
    fetch: options.fetch,
  });
}

/**
 * Fetches a single published `Page` by slug from the Payload REST API.
 */
export async function getPublishedPageBySlug(
  slug: string,
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<Page | null> {
  const result = await client.find({
    collection: 'pages',
    limit: 1,
    where: {
      and: [
        {
          slug: {
            equals: slug,
          },
        },
        {
          published: {
            equals: true,
          },
        },
      ],
    },
  });

  return result.docs[0] ?? null;
}

/**
 * Fetches published `Page` records ordered by most recently updated first.
 */
export async function getPublishedPages(
  client: PayloadSDK<Config> = createCmsClient(),
): Promise<Page[]> {
  const result = await client.find({
    collection: 'pages',
    limit: 20,
    sort: '-updatedAt',
    where: {
      published: {
        equals: true,
      },
    },
  });

  return result.docs;
}
