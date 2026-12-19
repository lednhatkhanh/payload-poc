'use client';

import type React from 'react';
import { cn } from './cn.ts';

export type MediaSizeKey = 'thumbnail' | 'card' | 'hero';

export type MediaSizeVariant = {
  filename?: string | null;
  height?: number | null;
  mimeType?: string | null;
  url?: string | null;
  width?: number | null;
};

export type MediaAsset = {
  alt?: string | null;
  caption?: string | null;
  focalX?: number | null;
  focalY?: number | null;
  height?: number | null;
  sizes?: {
    card?: MediaSizeVariant | null;
    hero?: MediaSizeVariant | null;
    thumbnail?: MediaSizeVariant | null;
  } | null;
  url?: string | null;
  width?: number | null;
};

export type MediaVariant =
  | 'plain'
  | 'logo'
  | 'card'
  | 'card-zoom'
  | 'hero'
  | 'hero-brand'
  | 'hero-bleed';

export type ResponsiveMediaProps = {
  className?: string;
  fallbackAlt?: string;
  figureClassName?: string;
  media: MediaAsset | number | null | undefined;
  preferredSize?: MediaSizeKey;
  priority?: boolean;
  showCaption?: boolean;
  sizes?: string;
  variant?: MediaVariant;
};

const VARIANT_CLASSES: Record<MediaVariant, string> = {
  plain: '',
  logo: 'rounded-lg',
  card: 'rounded-xl border border-border',
  'card-zoom': 'h-full w-full transition-transform duration-500 group-hover:scale-105',
  hero: 'rounded-2xl border border-border',
  'hero-brand': 'rounded-2xl border border-border-on-dark',
  'hero-bleed': 'h-full w-full rounded-none border-0',
};

function clampPercent(value: number | null | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 50;
  }
  return Math.min(100, Math.max(0, value));
}

function isMediaAsset(value: MediaAsset | number | null | undefined): value is MediaAsset {
  return Boolean(value && typeof value === 'object');
}

function resolveImageSource(
  media: MediaAsset,
  preferredSize?: MediaSizeKey,
): { height?: number; src: string; srcSet?: string; width?: number } | null {
  const sizeEntries: Array<{ url: string; width: number; height?: number }> = [];
  const seenUrls = new Set<string>();

  const candidates: Array<MediaSizeVariant | null | undefined> = [
    media.sizes?.thumbnail,
    media.sizes?.card,
    media.sizes?.hero,
    { url: media.url, width: media.width, height: media.height },
  ];

  for (const candidate of candidates) {
    if (candidate?.url && typeof candidate.width === 'number' && candidate.width > 0) {
      if (!seenUrls.has(candidate.url)) {
        seenUrls.add(candidate.url);
        sizeEntries.push({
          height: typeof candidate.height === 'number' ? candidate.height : undefined,
          url: candidate.url,
          width: candidate.width,
        });
      }
    }
  }

  sizeEntries.sort((a, b) => a.width - b.width);

  const preferredVariant = preferredSize ? media.sizes?.[preferredSize] : undefined;
  const fallbackSrc =
    preferredVariant?.url ??
    media.sizes?.card?.url ??
    media.sizes?.hero?.url ??
    media.url ??
    media.sizes?.thumbnail?.url ??
    null;

  if (!fallbackSrc) {
    return null;
  }

  const resolvedWidth =
    (typeof preferredVariant?.width === 'number' ? preferredVariant.width : undefined) ??
    (typeof media.width === 'number' ? media.width : undefined);
  const resolvedHeight =
    (typeof preferredVariant?.height === 'number' ? preferredVariant.height : undefined) ??
    (typeof media.height === 'number' ? media.height : undefined);

  const srcSet =
    sizeEntries.length > 0
      ? sizeEntries.map((entry) => `${entry.url} ${entry.width}w`).join(', ')
      : undefined;

  return {
    height: resolvedHeight,
    src: fallbackSrc,
    srcSet,
    width: resolvedWidth,
  };
}

/**
 * Renders a public CMS `Media` asset with responsive `srcSet` variants, localized `alt` text,
 * optional `caption`, and focal-point-aware `object-position` via CSS custom properties.
 */
export function ResponsiveMedia({
  className,
  fallbackAlt = '',
  figureClassName,
  media,
  preferredSize,
  priority = false,
  showCaption = false,
  sizes = '(min-width: 1024px) 1024px, 100vw',
  variant = 'plain',
}: ResponsiveMediaProps): React.JSX.Element | null {
  if (!isMediaAsset(media)) {
    return null;
  }

  const resolved = resolveImageSource(media, preferredSize);
  if (!resolved) {
    return null;
  }

  const focalX = clampPercent(media.focalX);
  const focalY = clampPercent(media.focalY);
  const altText = media.alt ?? fallbackAlt;

  const imgElement = (
    // oxlint-disable-next-line nextjs/no-img-element -- Direct public GCS srcSet delivery using Payload Sharp sizes without /_next/image proxying
    <img
      alt={altText}
      className={cn(
        'block w-full object-cover focal-point-object',
        VARIANT_CLASSES[variant],
        className,
      )}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      height={resolved.height}
      loading={priority ? 'eager' : 'lazy'}
      sizes={resolved.srcSet ? sizes : undefined}
      src={resolved.src}
      srcSet={resolved.srcSet}
      style={
        {
          '--focal-x': `${focalX}%`,
          '--focal-y': `${focalY}%`,
        } as React.CSSProperties
      }
      width={resolved.width}
    />
  );

  if (showCaption && media.caption) {
    return (
      <figure className={cn('overflow-hidden', figureClassName)}>
        {imgElement}
        <figcaption className="mt-2 text-xs text-ink-muted">{media.caption}</figcaption>
      </figure>
    );
  }

  return imgElement;
}
