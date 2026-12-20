// spec: specs/payload-poc-e2e.plan.md
// seed: e2e/seed.spec.ts
import { DEMO_USERS } from '../../env.ts';
import { expect, test } from '../../fixtures.ts';
import {
  callMcpTool,
  cmsCreate,
  cmsDelete,
  loginCmsApi,
  parseMcpJsonRpcResponse,
} from '../../helpers/cms-api.ts';

type McpToolResponse = {
  result?: {
    content?: Array<{ text: string; type: string }>;
  };
};

type PortalSummary = {
  locale: string;
  tenantCount: number;
  tenants: Array<{ slug: string }>;
  totals: {
    news: number;
    pages: number;
  };
};

test.describe('Cross-App Integration', () => {
  test('mcp-tenant-scoped-access', async ({ cmsUrl, playwright, request }) => {
    const admin = await loginCmsApi(request, DEMO_USERS.globalAdmin);
    const vnEditor = await loginCmsApi(request, DEMO_USERS.vnEditor);
    const createdKeyIds: number[] = [];
    const mcpContext = await playwright.request.newContext();

    try {
      // 1. Unauthenticated POST /api/mcp returns 401
      const unauthRes = await mcpContext.post(`${cmsUrl}/api/mcp`, {
        data: {
          id: 1,
          jsonrpc: '2.0',
          method: 'tools/list',
        },
        headers: {
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
        },
      });
      expect(unauthRes.status()).toBe(401);

      // 2. Create temporary MCP API keys for global-admin and vn-editor
      const runId = Date.now().toString(36);
      const globalApiKey = `e2e-mcp-global-${runId}`;
      const vnApiKey = `e2e-mcp-vn-${runId}`;
      const mcpPermissions = {
        news: { create: true, find: true, update: true },
        pages: { create: true, find: true, update: true },
        'payload-mcp-tool': { shippingPortalSummary: true },
        tenants: { find: true },
      };

      const globalKeyRes = await cmsCreate(
        request,
        'payload-mcp-api-keys',
        {
          apiKey: globalApiKey,
          enableAPIKey: true,
          label: `e2e-global-${runId}`,
          user: admin.user.id,
          ...mcpPermissions,
        },
        { token: admin.token },
      );
      expect(globalKeyRes.status()).toBe(201);
      const globalKeyDoc = (await globalKeyRes.json()) as {
        doc: { id: number };
      };
      createdKeyIds.push(globalKeyDoc.doc.id);

      const vnKeyRes = await cmsCreate(
        request,
        'payload-mcp-api-keys',
        {
          apiKey: vnApiKey,
          enableAPIKey: true,
          label: `e2e-vn-editor-${runId}`,
          ...mcpPermissions,
        },
        { token: vnEditor.token },
      );
      expect(vnKeyRes.status()).toBe(201);
      const vnKeyDoc = (await vnKeyRes.json()) as {
        doc: { id: number; user?: number | { id: number } };
      };
      createdKeyIds.push(vnKeyDoc.doc.id);
      const vnKeyUserId =
        typeof vnKeyDoc.doc.user === 'object' ? vnKeyDoc.doc.user.id : vnKeyDoc.doc.user;
      expect(vnKeyUserId).toBe(vnEditor.user.id);

      // 3. Call shippingPortalSummary with global-admin key (cookie-free context)
      const globalCall = await callMcpTool(mcpContext, globalApiKey, 'shippingPortalSummary', {
        locale: 'en',
      });
      expect(globalCall.response.status()).toBe(200);
      const globalRpc = parseMcpJsonRpcResponse<McpToolResponse>(globalCall.rawText);
      const globalText = globalRpc.result?.content?.[0]?.text;
      expect(globalText).toBeTruthy();
      const globalSummary = JSON.parse(globalText!) as PortalSummary;

      expect(globalSummary.tenantCount).toBe(27);
      expect(globalSummary.totals.pages).toBeGreaterThanOrEqual(16);
      expect(globalSummary.totals.news).toBeGreaterThanOrEqual(15);

      // Call shippingPortalSummary with vn-editor key (cookie-free context)
      const vnCall = await callMcpTool(mcpContext, vnApiKey, 'shippingPortalSummary', {
        locale: 'en',
      });
      expect(vnCall.response.status()).toBe(200);
      const vnRpc = parseMcpJsonRpcResponse<McpToolResponse>(vnCall.rawText);
      const vnText = vnRpc.result?.content?.[0]?.text;
      expect(vnText).toBeTruthy();
      const vnSummary = JSON.parse(vnText!) as PortalSummary;

      expect(vnSummary.tenantCount).toBe(1);
      expect(vnSummary.tenants[0]?.slug).toBe('vn');
      expect(vnSummary.totals.pages).toBe(3);
      expect(vnSummary.totals.news).toBe(2);
    } finally {
      await mcpContext.dispose();
      for (const id of createdKeyIds) {
        await cmsDelete(request, 'payload-mcp-api-keys', id, admin.token);
      }
    }
  });
});
