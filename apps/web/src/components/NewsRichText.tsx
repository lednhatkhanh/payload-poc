import { cn } from '@repo/ui';
import React from 'react';

type LexicalNode = {
  children?: LexicalNode[];
  fields?: {
    newTab?: boolean;
    url?: unknown;
  };
  format?: number | string;
  listType?: string;
  tag?: string;
  text?: unknown;
  type?: string;
  url?: unknown;
};

type NewsRichTextProps = {
  className?: string;
  content: unknown;
};

const TEXT_FORMAT_BOLD = 1;
const TEXT_FORMAT_ITALIC = 2;
const TEXT_FORMAT_STRIKETHROUGH = 4;
const TEXT_FORMAT_UNDERLINE = 8;
const TEXT_FORMAT_CODE = 16;

function sanitizeHref(rawUrl: unknown): string | null {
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
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:'
    ) {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

function renderInlineChildren(
  nodes: LexicalNode[] | undefined,
  keyPrefix: string,
): React.ReactNode {
  if (!Array.isArray(nodes) || nodes.length === 0) {
    return null;
  }

  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;

    if (node.type === 'linebreak') {
      return <br key={key} />;
    }

    if (node.type === 'link' || node.type === 'autolink') {
      const href = sanitizeHref(node.fields?.url ?? node.url);
      const children = renderInlineChildren(node.children, key);
      if (!href) {
        return <React.Fragment key={key}>{children}</React.Fragment>;
      }
      const isExternal = href.startsWith('http://') || href.startsWith('https://');
      return (
        <a
          key={key}
          href={href}
          rel={isExternal || node.fields?.newTab ? 'noopener noreferrer' : undefined}
          target={node.fields?.newTab ? '_blank' : undefined}
          className="font-medium text-brand underline underline-offset-2 transition-colors hover:text-brand-hover"
        >
          {children}
        </a>
      );
    }

    if (node.type === 'text' && typeof node.text === 'string') {
      let element: React.ReactNode = node.text;
      const format = typeof node.format === 'number' ? node.format : 0;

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
        element = <em>{element}</em>;
      }
      if (format & TEXT_FORMAT_UNDERLINE) {
        element = <u className="underline">{element}</u>;
      }
      if (format & TEXT_FORMAT_STRIKETHROUGH) {
        element = <s className="line-through">{element}</s>;
      }

      return <React.Fragment key={key}>{element}</React.Fragment>;
    }

    return <React.Fragment key={key}>{renderInlineChildren(node.children, key)}</React.Fragment>;
  });
}

function renderBlockNode(node: LexicalNode, index: number): React.ReactNode {
  const key = `block-${index}`;

  switch (node.type) {
    case 'heading': {
      const children = renderInlineChildren(node.children, key);
      if (node.tag === 'h1' || node.tag === 'h2') {
        return (
          <h2 key={key} className="mt-6 text-2xl font-bold tracking-tight text-ink">
            {children}
          </h2>
        );
      }
      if (node.tag === 'h3') {
        return (
          <h3 key={key} className="mt-5 text-xl font-semibold text-ink">
            {children}
          </h3>
        );
      }
      return (
        <h4 key={key} className="mt-4 text-lg font-semibold text-ink">
          {children}
        </h4>
      );
    }
    case 'quote':
      return (
        <blockquote
          key={key}
          className="border-l-4 border-brand-tint-border bg-brand-tint px-4 py-3 text-sm text-ink-muted italic"
        >
          {renderInlineChildren(node.children, key)}
        </blockquote>
      );
    case 'list': {
      const items = (node.children ?? []).map((child, itemIndex) => (
        <li key={`${key}-item-${itemIndex}`} className="text-base leading-relaxed text-ink">
          {renderInlineChildren(child.children, `${key}-item-${itemIndex}`)}
        </li>
      ));
      if (node.listType === 'number') {
        return (
          <ol key={key} className="list-decimal space-y-1.5 pl-6">
            {items}
          </ol>
        );
      }
      return (
        <ul key={key} className="list-disc space-y-1.5 pl-6">
          {items}
        </ul>
      );
    }
    case 'paragraph': {
      const children = renderInlineChildren(node.children, key);
      return (
        <p key={key} className="text-base leading-relaxed text-ink">
          {children}
        </p>
      );
    }
    default:
      if (Array.isArray(node.children) && node.children.length > 0) {
        return (
          <p key={key} className="text-base leading-relaxed text-ink">
            {renderInlineChildren(node.children, key)}
          </p>
        );
      }
      return null;
  }
}

/**
 * Pure TypeScript Lexical JSON renderer for news article bodies using semantic `@theme` tokens.
 */
export function NewsRichText({ className, content }: NewsRichTextProps): React.JSX.Element | null {
  if (!content || typeof content !== 'object' || !('root' in content)) {
    return null;
  }

  const root = (content as { root?: LexicalNode }).root;
  const children = Array.isArray(root?.children) ? root.children : [];
  if (children.length === 0) {
    return null;
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      {children.map((node, index) => renderBlockNode(node, index))}
    </div>
  );
}
