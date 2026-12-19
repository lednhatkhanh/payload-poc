import type { Form, Page } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
});
