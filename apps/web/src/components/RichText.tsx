'use client';

import { AppLink, cn } from '@repo/ui';
import type React from 'react';
import { Fragment } from 'react';

export type LexicalSerializedNode = {
  children?: LexicalSerializedNode[];
  fields?: Record<string, unknown>;
  format?: number | string;
  listType?: string;
  tag?: string;
  text?: string;
  type?: string;
  url?: string;
  version?: number;
};

export type LexicalSerializedContent = {
  root?: {
    children?: LexicalSerializedNode[];
    type?: string;
    [k: string]: unknown;
  } | null;
  [k: string]: unknown;
} | null;

export type RichTextBlockRenderer = (
  fields: Record<string, unknown>,
  key: string,
) => React.ReactNode;

export type RichTextProps = {
  className?: string;
  content: LexicalSerializedContent | undefined;
  renderBlock?: RichTextBlockRenderer;
};

const TEXT_FORMAT_BOLD = 1;
const TEXT_FORMAT_ITALIC = 2;
const TEXT_FORMAT_STRIKETHROUGH = 4;
const TEXT_FORMAT_UNDERLINE = 8;
const TEXT_FORMAT_CODE = 16;
const TEXT_FORMAT_SUBSCRIPT = 32;
const TEXT_FORMAT_SUPERSCRIPT = 64;

/**
 * Allows only relative paths, anchors, and safe network/contact URL schemes.
 */
export function sanitizeHref(rawUrl: string | null | undefined): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('http://') ||
    lower.startsWith('https://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return trimmed;
  }
  return null;
}

function renderFormattedText(node: LexicalSerializedNode, key: string): React.ReactNode {
  const text = typeof node.text === 'string' ? node.text : '';
  const format = typeof node.format === 'number' ? node.format : 0;

  let element: React.ReactNode = text;

  if (format & TEXT_FORMAT_CODE) {
    element = (
      <code className="rounded bg-surface-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
        {element}
      </code>
    );
  }
  if (format & TEXT_FORMAT_BOLD) {
    element = <strong className="font-semibold text-ink">{element}</strong>;
  }
  if (format & TEXT_FORMAT_ITALIC) {
    element = <em className="italic">{element}</em>;
  }
  if (format & TEXT_FORMAT_UNDERLINE) {
    element = <span className="underline">{element}</span>;
  }
  if (format & TEXT_FORMAT_STRIKETHROUGH) {
    element = <s className="line-through">{element}</s>;
  }
  if (format & TEXT_FORMAT_SUBSCRIPT) {
    element = <sub>{element}</sub>;
  }
  if (format & TEXT_FORMAT_SUPERSCRIPT) {
    element = <sup>{element}</sup>;
  }

  return <Fragment key={key}>{element}</Fragment>;
}

function renderHeading(
  tag: string | undefined,
  children: React.ReactNode,
  key: string,
): React.JSX.Element {
  switch (tag) {
    case 'h1':
    case 'h2':
      return (
        <h2 key={key} className="mt-6 text-2xl font-bold tracking-tight text-ink">
          {children}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={key} className="mt-5 text-xl font-semibold text-ink">
          {children}
        </h3>
      );
    case 'h4':
      return (
        <h4 key={key} className="mt-4 text-lg font-semibold text-ink">
          {children}
        </h4>
      );
    default:
      return (
        <h5 key={key} className="mt-4 text-base font-semibold text-ink">
          {children}
        </h5>
      );
  }
}

function renderNodes(
  nodes: LexicalSerializedNode[] | undefined,
  keyPrefix: string,
  renderBlock?: RichTextBlockRenderer,
): React.ReactNode[] {
  if (!Array.isArray(nodes)) {
    return [];
  }

  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    const nodeType = node.type;

    if (nodeType === 'text') {
      return renderFormattedText(node, key);
    }

    if (nodeType === 'linebreak') {
      return <br key={key} />;
    }

    if (nodeType === 'horizontalrule') {
      return <hr key={key} className="my-6 border-border" />;
    }

    if (nodeType === 'block') {
      if (renderBlock && node.fields && typeof node.fields === 'object') {
        return <Fragment key={key}>{renderBlock(node.fields, key)}</Fragment>;
      }
      return null;
    }

    const childContent = renderNodes(node.children, key, renderBlock);

    if (nodeType === 'paragraph') {
      return (
        <p key={key} className="text-base leading-relaxed text-ink-muted">
          {childContent}
        </p>
      );
    }

    if (nodeType === 'heading') {
      return renderHeading(node.tag, childContent, key);
    }

    if (nodeType === 'quote') {
      return (
        <blockquote
          key={key}
          className="border-l-4 border-brand-tint-border bg-brand-tint px-4 py-3 text-sm text-ink"
        >
          {childContent}
        </blockquote>
      );
    }

    if (nodeType === 'list') {
      if (node.listType === 'number') {
        return (
          <ol key={key} className="list-decimal space-y-1 pl-6 text-base text-ink-muted">
            {childContent}
          </ol>
        );
      }
      return (
        <ul key={key} className="list-disc space-y-1 pl-6 text-base text-ink-muted">
          {childContent}
        </ul>
      );
    }

    if (nodeType === 'listitem') {
      return <li key={key}>{childContent}</li>;
    }

    if (nodeType === 'link' || nodeType === 'autolink') {
      const fieldsUrl = typeof node.fields?.url === 'string' ? node.fields.url : undefined;
      const safeHref = sanitizeHref(fieldsUrl ?? node.url);
      const openInNewTab = node.fields?.newTab === true;
      if (!safeHref) {
        return <Fragment key={key}>{childContent}</Fragment>;
      }
      return (
        <AppLink
          key={key}
          href={safeHref}
          rel={openInNewTab ? 'noopener noreferrer' : undefined}
          target={openInNewTab ? '_blank' : undefined}
          variant="inline"
        >
          {childContent}
        </AppLink>
      );
    }

    return <Fragment key={key}>{childContent}</Fragment>;
  });
}

/**
 * Pure TypeScript renderer for serialized Payload Lexical JSON (zero Payload runtime imports).
 * Supports embedded Lexical blocks via the optional `renderBlock` callback.
 */
export function RichText({
  className,
  content,
  renderBlock,
}: RichTextProps): React.JSX.Element | null {
  const rootChildren = content?.root?.children;
  if (!Array.isArray(rootChildren) || rootChildren.length === 0) {
    return null;
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {renderNodes(rootChildren as LexicalSerializedNode[], 'rt', renderBlock)}
    </div>
  );
}
