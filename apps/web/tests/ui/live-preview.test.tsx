import type { News, Page, Tenant } from '@repo/payload-types';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type MockLivePreviewArgs = {
  depth?: number;
  initialData: Record<string, unknown>;
  serverURL: string;
};

let latestOnSaveRefresh: (() => void) | null = null;
let latestLivePreviewArgs: MockLivePreviewArgs | null = null;
let mockLiveDataOverride: Record<string, unknown> | null = null;

vi.mock('@payloadcms/live-preview-react', () => ({
  RefreshRouteOnSave: ({ refresh, serverURL }: { refresh: () => void; serverURL: string }) => {
    latestOnSaveRefresh = refresh;
    return <div data-testid="refresh-on-save" data-server-url={serverURL} />;
  },
  useLivePreview: (args: MockLivePreviewArgs) => {
    latestLivePreviewArgs = args;
    return {
      data: mockLiveDataOverride ?? args.initialData,
      isLoading: false,
    };
  },
}));

import { LivePreviewNewsDetailView } from '../../src/components/LivePreviewNewsDetailView.tsx';
import { LivePreviewPageView } from '../../src/components/LivePreviewPageView.tsx';

const vnTenant: Tenant = {
  id: 3,
  name: 'Vietnam',
  slug: 'vn',
  countryCode: 'VN',
  region: 'asia',
  isGlobal: false,
  defaultLocale: 'en',
  enabledLocales: ['en', 'vi'],
  createdAt: '2026-12-19T00:00:00.000Z',
  updatedAt: '2026-12-19T00:00:00.000Z',
};

const samplePage: Page = {
  id: 10,
  tenant: vnTenant,
  title: 'Initial Local Tariffs',
  slug: 'tariffs',
  summary: 'Initial summary before live edit.',
  reviewStatus: 'draft',
  published: false,
  createdAt: '2026-12-19T00:00:00.000Z',
  updatedAt: '2026-12-19T00:00:00.000Z',
};

const sampleArticle: News = {
  id: 20,
  tenant: vnTenant,
  title: 'Initial Port Advisory',
  slug: 'port-advisory',
  category: 'local-notice',
  reviewStatus: 'draft',
  published: false,
  publishedAt: '2026-12-19T00:00:00.000Z',
  summary: 'Initial advisory summary.',
  createdAt: '2026-12-19T00:00:00.000Z',
  updatedAt: '2026-12-19T00:00:00.000Z',
};

describe('Live Preview client wrappers', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    latestOnSaveRefresh = null;
    latestLivePreviewArgs = null;
    mockLiveDataOverride = null;
  });

  it('renders initial Page data, mounts RefreshRouteOnSave, and shows draft exit control', () => {
    render(
      <LivePreviewPageView
        country={vnTenant}
        locale="vi"
        page={samplePage}
        serverURL="http://localhost:3001"
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Initial Local Tariffs' })).toBeVisible();
    expect(screen.getByText('Initial summary before live edit.')).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent(/Draft Mode/i);
    expect(screen.getByRole('link', { name: /Exit Preview/i })).toHaveAttribute(
      'href',
      '/api/draft/disable?redirect=%2Fen',
    );
    expect(screen.getByTestId('refresh-on-save')).toHaveAttribute(
      'data-server-url',
      'http://localhost:3001',
    );
    expect(latestLivePreviewArgs?.serverURL).toBe('http://localhost:3001');
    expect(latestLivePreviewArgs?.depth).toBe(2);
    expect(typeof latestOnSaveRefresh).toBe('function');

    act(() => {
      latestOnSaveRefresh?.();
    });
  });

  it('renders updated News content emitted by useLivePreview', () => {
    mockLiveDataOverride = {
      ...sampleArticle,
      title: 'Live Edited Port Advisory',
      summary: 'Updated instantaneously via keystroke preview.',
    };

    render(
      <LivePreviewNewsDetailView
        article={sampleArticle}
        backHref="/vi/local-information/vn"
        backLabel="Back to Vietnam Portal"
        locale="vi"
        serverURL="http://localhost:3001"
        tenant={vnTenant}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Live Edited Port Advisory' }),
    ).toBeVisible();
    expect(screen.getByText('Updated instantaneously via keystroke preview.')).toBeVisible();
    expect(screen.getByTestId('refresh-on-save')).toHaveAttribute(
      'data-server-url',
      'http://localhost:3001',
    );
  });
});
