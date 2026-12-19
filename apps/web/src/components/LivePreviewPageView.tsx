'use client';

import { useLivePreview } from '@payloadcms/live-preview-react';
import type { Page } from '@repo/payload-types';
import type React from 'react';
import { CmsPageView, type CmsPageViewProps } from './CmsPageView.tsx';
import { LivePreviewListener } from './LivePreviewListener.tsx';

export type LivePreviewPageViewProps = CmsPageViewProps & {
  serverURL: string;
};

/**
 * Client wrapper enabling instant keystroke updates and save-triggered refreshes
 * for CMS `pages` inside Payload Admin Live Preview.
 */
export function LivePreviewPageView({
  country,
  locale,
  page,
  serverURL,
}: LivePreviewPageViewProps): React.JSX.Element {
  const { data: livePage } = useLivePreview<Page>({
    depth: 2,
    initialData: page,
    serverURL,
  });

  return (
    <>
      <LivePreviewListener serverURL={serverURL} />
      <CmsPageView country={country} locale={locale} page={livePage} />
    </>
  );
}
