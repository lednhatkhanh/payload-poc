import crypto from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { CMS_URL, DEMO_USER_PASSWORD, REVALIDATION_SECRET, WEB_URL } from '../env.ts';

export type PayloadAuthSession = {
  token: string;
  user: {
    allowedLocales?: string[] | null;
    email: string;
    globalRoles?: string[] | null;
    id: number;
    tenants?: Array<{
      roles?: string[] | null;
      tenant?: number | { id: number; slug?: string };
    }> | null;
  };
};

export type PayloadListResponse<TDoc> = {
  docs: TDoc[];
  hasNextPage: boolean;
  limit: number;
  page: number;
  totalDocs: number;
  totalPages: number;
};

/**
 * Authenticates against Payload CMS REST API and returns the JWT token and user object.
 */
export async function loginCmsApi(
  request: APIRequestContext,
  email: string,
  password: string = DEMO_USER_PASSWORD,
): Promise<PayloadAuthSession> {
  const response = await request.post(`${CMS_URL}/api/users/login`, {
    data: { email, password },
  });
  if (!response.ok()) {
    throw new Error(
      `CMS login failed for ${email}: HTTP ${response.status()} ${await response.text()}`,
    );
  }
  const body = (await response.json()) as Partial<PayloadAuthSession>;
  if (!body.token || !body.user) {
    throw new Error(`CMS login response missing token/user for ${email}`);
  }
  return { token: body.token, user: body.user };
}

export function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `JWT ${token}`,
  };
}

export async function cmsFind<TDoc>(
  request: APIRequestContext,
  collection: string,
  options: {
    params?: Record<string, string | number | boolean>;
    token?: string;
  } = {},
): Promise<PayloadListResponse<TDoc>> {
  const response = await request.get(`${CMS_URL}/api/${collection}`, {
    headers: options.token ? authHeaders(options.token) : undefined,
    params: options.params,
  });
  if (!response.ok()) {
    throw new Error(
      `GET /api/${collection} failed: HTTP ${response.status()} ${await response.text()}`,
    );
  }
  return (await response.json()) as PayloadListResponse<TDoc>;
}

export async function cmsCreate(
  request: APIRequestContext,
  collection: string,
  data: Record<string, unknown>,
  options: {
    draft?: boolean;
    locale?: string;
    token?: string;
  } = {},
): Promise<APIResponse> {
  const params: Record<string, string | boolean> = {};
  if (options.locale) {
    params.locale = options.locale;
  }
  if (options.draft) {
    params.draft = true;
  }
  return request.post(`${CMS_URL}/api/${collection}`, {
    data,
    headers: options.token ? authHeaders(options.token) : undefined,
    params: Object.keys(params).length > 0 ? params : undefined,
  });
}

export async function cmsUpdate(
  request: APIRequestContext,
  collection: string,
  id: number | string,
  data: Record<string, unknown>,
  options: {
    draft?: boolean;
    locale?: string;
    publishSpecificLocale?: string;
    token?: string;
  } = {},
): Promise<APIResponse> {
  const params: Record<string, string | boolean> = {};
  if (options.locale) {
    params.locale = options.locale;
  }
  if (options.draft) {
    params.draft = true;
  }
  if (options.publishSpecificLocale) {
    params.publishSpecificLocale = options.publishSpecificLocale;
  }
  return request.patch(`${CMS_URL}/api/${collection}/${id}`, {
    data,
    headers: options.token ? authHeaders(options.token) : undefined,
    params: Object.keys(params).length > 0 ? params : undefined,
  });
}

export async function cmsDelete(
  request: APIRequestContext,
  collection: string,
  id: number | string,
  token: string,
): Promise<APIResponse> {
  return request.delete(`${CMS_URL}/api/${collection}/${id}`, {
    headers: authHeaders(token),
  });
}

export async function getTenantIdBySlug(
  request: APIRequestContext,
  slug: string,
  token?: string,
): Promise<number> {
  const result = await cmsFind<{ id: number; slug: string }>(request, 'tenants', {
    params: {
      limit: 1,
      'where[slug][equals]': slug,
    },
    token,
  });
  const tenant = result.docs[0];
  if (!tenant) {
    throw new Error(`Tenant with slug "${slug}" not found`);
  }
  return tenant.id;
}

export function signRevalidationBody(
  rawBody: string,
  secret: string = REVALIDATION_SECRET,
): string {
  const hex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return `sha256=${hex}`;
}

export async function triggerSignedRevalidation(
  request: APIRequestContext,
  payload: { paths?: string[]; tags?: string[] },
): Promise<APIResponse> {
  const rawBody = JSON.stringify(payload);
  return request.post(`${WEB_URL}/api/revalidate`, {
    data: rawBody,
    headers: {
      'Content-Type': 'application/json',
      'X-Revalidation-Signature': signRevalidationBody(rawBody),
    },
  });
}

/**
 * Parses a JSON-RPC response from Payload MCP whether returned as `application/json`
 * or `text/event-stream` (`data: {...}`).
 */
export function parseMcpJsonRpcResponse<TResult = unknown>(rawText: string): TResult {
  const trimmed = rawText.trim();
  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed) as TResult;
  }

  const dataLines = trimmed
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice('data:'.length).trim())
    .filter((line) => line.length > 0 && line !== '[DONE]');

  const lastPayload = dataLines.at(-1);
  if (!lastPayload) {
    throw new Error(`Unable to parse MCP response: ${rawText.slice(0, 500)}`);
  }
  return JSON.parse(lastPayload) as TResult;
}

export async function callMcpTool(
  request: APIRequestContext,
  apiKey: string,
  toolName: string,
  args: Record<string, unknown> = {},
): Promise<{ rawText: string; response: APIResponse }> {
  const response = await request.post(`${CMS_URL}/api/mcp`, {
    data: {
      id: 1,
      jsonrpc: '2.0',
      method: 'tools/call',
      params: {
        arguments: args,
        name: toolName,
      },
    },
    headers: {
      Accept: 'application/json, text/event-stream',
      Authorization: `users API-Key ${apiKey}`,
      'Content-Type': 'application/json',
    },
  });
  return {
    rawText: await response.text(),
    response,
  };
}
