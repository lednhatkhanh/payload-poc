'use client';

import { useLivePreview } from '@payloadcms/live-preview-react';
import type { News } from '@repo/payload-types';
import type React from 'react';
import { LivePreviewListener } from './LivePreviewListener.tsx';
import { NewsDetailView, type NewsDetailViewProps } from './NewsDetailView.tsx';

export type LivePreviewNewsDetailViewProps = NewsDetailViewProps & {
  serverURL: string;
};

/**
 * Client wrapper enabling instant keystroke updates and save-triggered refreshes
 * for CMS `news` articles inside Payload Admin Live Preview.
 */
export function LivePreviewNewsDetailView({
  article,
  backHref,
  backLabel,
  locale,
  serverURL,
  tenant,
}: LivePreviewNewsDetailViewProps): React.JSX.Element {
  const { data: liveArticle } = useLivePreview<News>({
    depth: 2,
    initialData: article,
    serverURL,
  });

  return (
    <>
      <LivePreviewListener serverURL={serverURL} />
      <NewsDetailView
        article={liveArticle}
        backHref={backHref}
        backLabel={backLabel}
        locale={locale}
        tenant={tenant}
      />
    </>
  );
}
