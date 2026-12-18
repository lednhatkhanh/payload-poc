import type { Media, SiteSetting, Tenant } from '@repo/payload-types';
import { LocaleProvider, ResponsiveMedia } from '@repo/ui';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CountryPortalView } from '../../src/components/CountryPortalView.tsx';
import { PortalShell } from '../../src/components/PortalShell.tsx';

function makeMedia(overrides: Partial<Media> = {}): Media {
  return {
    id: 101,
    tenant: 3,
    alt: 'コンテナ船と横浜港ターミナル',
    caption: '横浜港 南本牧ふ頭',
    url: 'https://storage.googleapis.com/one-poc-media/media/yokohama-hero.png',
    width: 1920,
    height: 1080,
    focalX: 25,
    focalY: 70,
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    sizes: {
      thumbnail: {
        url: 'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-400x300.png',
        width: 400,
        height: 300,
      },
      card: {
        url: 'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-768x512.png',
        width: 768,
        height: 512,
      },
      hero: {
        url: 'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-1600x900.png',
        width: 1600,
        height: 900,
      },
    },
    ...overrides,
  };
}

describe('Shared ResponsiveMedia & Web tenant branding media boundaries', () => {
  afterEach(() => {
    cleanup();
  });
  it('renders responsive srcSet, public GCS URLs, localized alt/caption, and focal-point CSS vars', () => {
    const media = makeMedia();

    render(<ResponsiveMedia media={media} preferredSize="hero" showCaption priority />);

    const img = screen.getByRole('img', { name: 'コンテナ船と横浜港ターミナル' });
    expect(img).toHaveAttribute(
      'src',
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-1600x900.png',
    );
    expect(img.getAttribute('srcset')).toContain(
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-400x300.png 400w',
    );
    expect(img.getAttribute('srcset')).toContain(
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-768x512.png 768w',
    );
    expect(img.getAttribute('srcset')).toContain(
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-1600x900.png 1600w',
    );
    expect(img.getAttribute('srcset')).toContain(
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero.png 1920w',
    );
    expect(img).toHaveStyle({
      '--focal-x': '25%',
      '--focal-y': '70%',
    });
    expect(screen.getByText('横浜港 南本牧ふ頭')).toBeInTheDocument();
  });

  it('defaults focal point to center (50% 50%) when omitted and returns nothing without a URL', () => {
    const media = makeMedia({
      focalX: null,
      focalY: null,
      caption: null,
    });

    const { rerender, container } = render(<ResponsiveMedia media={media} />);

    const img = screen.getByRole('img', { name: 'コンテナ船と横浜港ターミナル' });
    expect(img).toHaveStyle({
      '--focal-x': '50%',
      '--focal-y': '50%',
    });

    rerender(
      <ResponsiveMedia
        media={makeMedia({
          url: null,
          sizes: {},
        })}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders tenant logo and heroImage in PortalShell and CountryPortalView', () => {
    const logo = makeMedia({
      id: 102,
      alt: 'ONE Japan Brand Mark',
      caption: null,
      url: 'https://storage.googleapis.com/one-poc-media/media/one-logo.png',
      width: 256,
      height: 256,
      focalX: 50,
      focalY: 50,
      sizes: {
        thumbnail: {
          url: 'https://storage.googleapis.com/one-poc-media/media/one-logo-400x300.png',
          width: 400,
          height: 300,
        },
      },
    });
    const heroImage = makeMedia({
      id: 103,
      alt: 'Port of Yokohama vessel berth',
      caption: 'Minami-Honmoku Terminal',
    });

    const siteSettings: SiteSetting = {
      id: 10,
      tenant: 3,
      siteTitle: 'ONE Japan Portal',
      tagline: 'Tokyo & Yokohama Operations',
      logo,
      heroImage,
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const country: Tenant = {
      id: 3,
      name: 'Japan',
      slug: 'jp',
      countryCode: 'JP',
      region: 'asia',
      isGlobal: false,
      defaultLocale: 'en',
      enabledLocales: ['en', 'ja'],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const { unmount } = render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" siteSettings={siteSettings} starterPage={null} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('img', { name: 'ONE Japan Brand Mark' })).toHaveAttribute(
      'src',
      'https://storage.googleapis.com/one-poc-media/media/one-logo-400x300.png',
    );
    expect(screen.getByRole('img', { name: 'Port of Yokohama vessel berth' })).toBeInTheDocument();
    expect(screen.getByText('Minami-Honmoku Terminal')).toBeInTheDocument();

    unmount();

    render(
      <LocaleProvider locale="en">
        <CountryPortalView locale="en" country={country} siteSettings={siteSettings} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('img', { name: 'Port of Yokohama vessel berth' })).toHaveAttribute(
      'src',
      'https://storage.googleapis.com/one-poc-media/media/yokohama-hero-1600x900.png',
    );
  });
});
