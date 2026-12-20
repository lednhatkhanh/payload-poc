export const E2E_WEB_PORT = Number(process.env.E2E_WEB_PORT ?? '3100');
export const E2E_CMS_PORT = Number(process.env.E2E_CMS_PORT ?? '3101');

// Use `localhost` consistently across both apps so `payload-token` cookies are shared across ports
// during cross-app Live Preview (`/api/draft`).
export const WEB_URL = (process.env.E2E_WEB_URL ?? `http://localhost:${E2E_WEB_PORT}`).replace(
  /\/+$/,
  '',
);
export const CMS_URL = (process.env.E2E_CMS_URL ?? `http://localhost:${E2E_CMS_PORT}`).replace(
  /\/+$/,
  '',
);

export const PAYLOAD_SECRET = process.env.PAYLOAD_SECRET ?? 'e2e-payload-secret-key-min-32-chars!!';
export const DRAFT_PREVIEW_SECRET = process.env.DRAFT_PREVIEW_SECRET ?? 'e2e-draft-preview-secret';
export const REVALIDATION_SECRET = process.env.REVALIDATION_SECRET ?? 'e2e-revalidation-secret';
export const DEMO_USER_PASSWORD = process.env.DEMO_USER_PASSWORD ?? 'OnePocDemo!2026';

export const E2E_SERVER_MODE: 'dev' | 'start' =
  process.env.E2E_SERVER_MODE === 'start' ? 'start' : 'dev';

export const USE_EXTERNAL_SERVERS =
  process.env.E2E_EXTERNAL_SERVERS === '1' ||
  Boolean(process.env.E2E_WEB_URL && process.env.E2E_CMS_URL);

export const DEMO_USERS = {
  globalAdmin: 'global-admin@one-poc.example',
  globalEditor: 'global-editor@one-poc.example',
  globalReviewer: 'global-reviewer@one-poc.example',
  globalTranslator: 'global-translator@one-poc.example',
  vnReviewer: 'vn-reviewer@one-poc.example',
  vnEditor: 'vn-editor@one-poc.example',
  vnTranslator: 'vn-translator@one-poc.example',
  jpReviewer: 'jp-reviewer@one-poc.example',
  jpEditor: 'jp-editor@one-poc.example',
  jpTranslator: 'jp-translator@one-poc.example',
} as const;
