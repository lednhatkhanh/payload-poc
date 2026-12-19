import type { Form, Navigation, Page } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PortalShell } from '../../src/components/PortalShell.tsx';

afterEach(() => {
  cleanup();
});

describe('Web shipping portal shell UI boundary', () => {
  it('renders the ONE-inspired light portal shell with accessible navigation and starter CMS content', () => {
    const starterPage: Page = {
      id: 1,
      tenant: 1,
      title: 'Global Ocean Freight Network',
      slug: 'home',
      summary: 'Reliable container shipping across 27 regional and global portals.',
      reviewStatus: 'approved',
      published: true,
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const onQuickTrack = vi.fn<() => void>();

    render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={starterPage} onQuickAction={onQuickTrack} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Local Information' })).toHaveAttribute(
      'href',
      '/en/local-information',
    );
    expect(screen.getByRole('link', { name: 'Newsroom' })).toHaveAttribute('href', '/en/newsroom');
    expect(screen.getByRole('button', { name: /Language/i })).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { level: 1, name: 'Global Ocean Freight Network' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Reliable container shipping across 27 regional and global portals.'),
    ).toBeInTheDocument();

    const actionButton = screen.getByRole('button', { name: 'Track Cargo' });
    fireEvent.click(actionButton);
    expect(onQuickTrack).toHaveBeenCalledTimes(1);
  });

  it('renders a clear fallback state when no CMS page is published yet', () => {
    render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={null} />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'ONE Global Shipping Portal' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No published starter page/i)).toBeInTheDocument();
  });

  it('renders global forms dynamically when published forms are provided', () => {
    const globalForm: Form = {
      id: 1,
      tenant: 1,
      title: 'Global Shipping Inquiry',
      slug: 'global-inquiry',
      published: true,
      submitButtonLabel: 'Send Global Inquiry',
      confirmationType: 'message',
      fields: [
        {
          id: 'gf1',
          blockType: 'email',
          name: 'email',
          label: 'Business Email',
          required: true,
        },
      ],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={null} forms={[globalForm]} />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 3, name: 'Global Shipping Inquiry' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Business Email/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Global Inquiry' })).toBeInTheDocument();
  });

  it('deduplicates CMS primary nav items, appends missing Contact Us, and rewrites /en hrefs to active locale', () => {
    const navigation: Navigation = {
      id: 1,
      tenant: 1,
      items: [
        { id: 'n1', label: 'ホーム', href: '/en' },
        { id: 'n2', label: 'サービス', href: '/en/services' },
        { id: 'n3', label: 'ニュースルーム', href: '/en/newsroom' },
        { id: 'n4', label: '各国ローカル情報', href: '/en/local-information' },
      ],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    render(
      <LocaleProvider locale="ja">
        <PortalShell locale="ja" navigation={navigation} starterPage={null} />
      </LocaleProvider>,
    );

    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    const links = within(primaryNav).getAllByRole('link');
    const hrefs = links.map((link) => link.getAttribute('href'));

    expect(hrefs).toEqual([
      '/ja',
      '/ja/services',
      '/ja/newsroom',
      '/ja/local-information',
      '/ja/contact-us',
    ]);
    expect(within(primaryNav).getByRole('link', { name: 'サービス' })).toHaveAttribute(
      'href',
      '/ja/services',
    );
    expect(
      within(primaryNav).getAllByRole('link', { name: /ニュースルーム|Newsroom/i }),
    ).toHaveLength(1);
    expect(
      within(primaryNav).getAllByRole('link', { name: /各国ローカル情報|Local Information/i }),
    ).toHaveLength(1);
    expect(within(primaryNav).getByRole('link', { name: 'お問い合わせ' })).toHaveAttribute(
      'href',
      '/ja/contact-us',
    );
  });

  it('displays and dismisses interactive sample shipment tracking status in Quick Operations', () => {
    render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={null} />
      </LocaleProvider>,
    );

    const input = screen.getByRole('textbox', { name: 'Track' });
    fireEvent.change(input, { target: { value: 'oneu9876543' } });
    fireEvent.click(screen.getByRole('button', { name: 'Track Shipment' }));

    const status = screen.getByRole('status');
    expect(within(status).getByText('ONEU9876543')).toBeInTheDocument();
    expect(within(status).getByText(/ONE APUS/)).toBeInTheDocument();
    expect(within(status).getByText(/Demo data/i)).toBeInTheDocument();

    fireEvent.click(within(status).getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('replaces inline contact-our-sales-team form on homepage with a 2-step wizard CTA card', () => {
    const globalForm: Form = {
      id: 1,
      tenant: 1,
      title: 'Global Shipping Inquiry',
      slug: 'global-inquiry',
      published: true,
      submitButtonLabel: 'Send Global Inquiry',
      confirmationType: 'message',
      fields: [
        {
          id: 'gf1',
          blockType: 'email',
          name: 'email',
          label: 'Business Email',
          required: true,
        },
      ],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    const salesForm: Form = {
      id: 2,
      tenant: 1,
      title: 'Contact Our Sales Team',
      slug: 'contact-our-sales-team',
      published: true,
      submitButtonLabel: 'Submit Sales Request',
      confirmationType: 'message',
      fields: [
        {
          id: 'sf1',
          blockType: 'text',
          name: 'companyName',
          label: 'Company Name',
          required: true,
        },
      ],
      createdAt: '2026-12-18T00:00:00.000Z',
      updatedAt: '2026-12-18T00:00:00.000Z',
    };

    render(
      <LocaleProvider locale="en">
        <PortalShell locale="en" starterPage={null} forms={[globalForm, salesForm]} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('textbox', { name: /Business Email/i })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Company Name/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Launch 2-Step Sales Inquiry/i })).toHaveAttribute(
      'href',
      '/en/contact-us/contact-our-sales-team',
    );
    expect(screen.getByRole('link', { name: 'Browse Local Offices' })).toHaveAttribute(
      'href',
      '/en/contact-us',
    );
  });
});
