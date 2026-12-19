import type { News, Tenant } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CountryPortalView } from '../../src/components/CountryPortalView.tsx';
import { NewsRichText } from '../../src/components/NewsRichText.tsx';
import { NewsroomView } from '../../src/components/NewsroomView.tsx';

afterEach(() => {
  cleanup();
});

function makeTenant(overrides: Partial<Tenant>): Tenant {
  return {
    id: 1,
    name: 'Global Corporate',
    slug: 'global',
    isGlobal: true,
    defaultLocale: 'en',
    enabledLocales: ['en', 'vi', 'ja'],
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

function makeNews(overrides: Partial<News>): News {
  return {
    id: 1,
    tenant: makeTenant({}),
    title: 'Sample News',
    slug: 'sample-news',
    category: 'advisory',
    reviewStatus: 'approved',
    published: true,
    publishedAt: '2026-12-18T09:00:00.000Z',
    summary: 'Sample summary text.',
    createdAt: '2026-12-18T00:00:00.000Z',
    updatedAt: '2026-12-18T00:00:00.000Z',
    ...overrides,
  };
}

async function selectOption(selectButtonName: RegExp, optionName: string): Promise<void> {
  const trigger = screen.getByRole('button', { name: selectButtonName });
  fireEvent.click(trigger);
  const listbox = await screen.findByRole('listbox');
  const option = within(listbox).getByRole('option', { name: optionName });
  fireEvent.click(option);
}

describe('Newsroom unified feed, React Aria filters, and Country local news UI', () => {
  const globalTenant = makeTenant({
    id: 1,
    name: 'Global Corporate',
    slug: 'global',
    isGlobal: true,
  });
  const vnTenant = makeTenant({
    id: 2,
    name: 'Vietnam',
    slug: 'vn',
    countryCode: 'VN',
    region: 'asia',
    isGlobal: false,
    enabledLocales: ['en', 'vi'],
  });
  const jpTenant = makeTenant({
    id: 3,
    name: 'Japan',
    slug: 'jp',
    countryCode: 'JP',
    region: 'asia',
    isGlobal: false,
    enabledLocales: ['en', 'ja'],
  });

  const tenants = [globalTenant, vnTenant, jpTenant];

  const articles: News[] = [
    makeNews({
      id: 11,
      tenant: globalTenant,
      title: 'Global Net-Zero Fleet Milestone',
      slug: 'net-zero-fleet',
      category: 'sustainability',
      publishedAt: '2026-12-18T10:00:00.000Z',
      summary: 'Global decarbonization progress across main line vessels.',
    }),
    makeNews({
      id: 12,
      tenant: vnTenant,
      title: 'Cat Lai Export Gate Cut-off Update',
      slug: 'cat-lai-cutoff',
      category: 'local-notice',
      publishedAt: '2026-12-17T10:00:00.000Z',
      summary: 'Updated CY closing schedule in Ho Chi Minh City.',
    }),
    makeNews({
      id: 13,
      tenant: jpTenant,
      title: 'Japan Winter Weather Advisory',
      slug: 'winter-advisory',
      category: 'advisory',
      publishedAt: '2026-12-16T10:00:00.000Z',
      summary: 'Potential feeder delays across northern Japanese ports.',
    }),
  ];

  it('displays Global and Local news together with tenant badges and links to /[locale]/newsroom/[tenant]/[slug]', () => {
    render(
      <LocaleProvider locale="en">
        <NewsroomView articles={articles} locale="en" tenants={tenants} />
      </LocaleProvider>,
    );

    expect(screen.getByRole('heading', { level: 1, name: /Newsroom/i })).toBeInTheDocument();

    const globalLink = screen.getByRole('link', { name: /Global Net-Zero Fleet Milestone/i });
    expect(globalLink).toHaveAttribute('href', '/en/newsroom/global/net-zero-fleet');

    const vnLink = screen.getByRole('link', { name: /Cat Lai Export Gate Cut-off Update/i });
    expect(vnLink).toHaveAttribute('href', '/en/newsroom/vn/cat-lai-cutoff');

    const jpLink = screen.getByRole('link', { name: /Japan Winter Weather Advisory/i });
    expect(jpLink).toHaveAttribute('href', '/en/newsroom/jp/winter-advisory');

    const list = screen.getByRole('region', { name: /Published news articles/i });
    expect(within(list).getByText('Global')).toBeInTheDocument();
    expect(within(list).getByText('Vietnam (VN)')).toBeInTheDocument();
    expect(within(list).getByText('Japan (JP)')).toBeInTheDocument();
  });

  it('filters articles with React Aria scope and category Select controls and supports resetting filters', async () => {
    render(
      <LocaleProvider locale="en">
        <NewsroomView articles={articles} locale="en" tenants={tenants} />
      </LocaleProvider>,
    );

    // Filter to Global scope
    await selectOption(/Scope/i, 'Global');
    expect(screen.getByText('Global Net-Zero Fleet Milestone')).toBeInTheDocument();
    expect(screen.queryByText('Cat Lai Export Gate Cut-off Update')).not.toBeInTheDocument();
    expect(screen.queryByText('Japan Winter Weather Advisory')).not.toBeInTheDocument();

    // Filter to a specific country
    await selectOption(/Scope/i, 'Vietnam');
    expect(screen.queryByText('Global Net-Zero Fleet Milestone')).not.toBeInTheDocument();
    expect(screen.getByText('Cat Lai Export Gate Cut-off Update')).toBeInTheDocument();

    // Combine with a category that has no match in Vietnam -> shows empty state
    await selectOption(/Category/i, 'Customer Advisory');
    expect(screen.queryByText('Cat Lai Export Gate Cut-off Update')).not.toBeInTheDocument();
    expect(screen.getByText(/No news articles match/i)).toBeInTheDocument();

    // Reset filters restores all 3 articles
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText('Global Net-Zero Fleet Milestone')).toBeInTheDocument();
    expect(screen.getByText('Cat Lai Export Gate Cut-off Update')).toBeInTheDocument();
    expect(screen.getByText('Japan Winter Weather Advisory')).toBeInTheDocument();

    // Filter by category alone across Global + Local
    await selectOption(/Category/i, 'Customer Advisory');
    expect(screen.getByText('Japan Winter Weather Advisory')).toBeInTheDocument();
    expect(screen.queryByText('Global Net-Zero Fleet Milestone')).not.toBeInTheDocument();
  });

  it('renders country-only local news in CountryPortalView linking to /[locale]/local-information/[country]/news/[slug]', () => {
    const vnOnlyNews = [articles[1]!];

    render(
      <LocaleProvider locale="vi">
        <CountryPortalView country={vnTenant} locale="vi" news={vnOnlyNews} />
      </LocaleProvider>,
    );

    const newsSection = screen.getByRole('region', { name: /Vietnam local news/i });
    const articleLink = within(newsSection).getByRole('link', {
      name: /Cat Lai Export Gate Cut-off Update/i,
    });
    expect(articleLink).toHaveAttribute('href', '/vi/local-information/vn/news/cat-lai-cutoff');

    const newsroomLink = within(newsSection).getByRole('link', { name: /View all newsroom/i });
    expect(newsroomLink).toHaveAttribute('href', '/vi/newsroom');
  });

  it('renders Lexical headings, paragraphs, lists, formatted text, and safe links in NewsRichText', () => {
    const content = {
      root: {
        type: 'root',
        version: 1,
        children: [
          {
            type: 'heading',
            tag: 'h2',
            version: 1,
            children: [{ type: 'text', version: 1, text: 'Terminal Schedule' }],
          },
          {
            type: 'paragraph',
            version: 1,
            children: [
              { type: 'text', version: 1, text: 'Please check ' },
              { type: 'text', version: 1, text: 'updated cut-off', format: 1 },
              { type: 'text', version: 1, text: ' on ' },
              {
                type: 'link',
                version: 1,
                fields: { url: 'https://example.com/notice' },
                children: [{ type: 'text', version: 1, text: 'official portal' }],
              },
              { type: 'text', version: 1, text: ' and avoid ' },
              {
                type: 'link',
                version: 1,
                fields: { url: 'javascript:alert(1)' },
                children: [{ type: 'text', version: 1, text: 'unsafe link' }],
              },
            ],
          },
          {
            type: 'list',
            listType: 'bullet',
            version: 1,
            children: [
              {
                type: 'listitem',
                version: 1,
                children: [{ type: 'text', version: 1, text: 'Dry cargo: 18:00' }],
              },
              {
                type: 'listitem',
                version: 1,
                children: [{ type: 'text', version: 1, text: 'Reefer: 14:00' }],
              },
            ],
          },
        ],
      },
    };

    render(<NewsRichText content={content} />);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Terminal Schedule' }),
    ).toBeInTheDocument();
    expect(screen.getByText('updated cut-off').tagName).toBe('STRONG');
    expect(screen.getByRole('link', { name: 'official portal' })).toHaveAttribute(
      'href',
      'https://example.com/notice',
    );
    expect(screen.queryByRole('link', { name: 'unsafe link' })).not.toBeInTheDocument();
    expect(screen.getByText('Dry cargo: 18:00')).toBeInTheDocument();
    expect(screen.getByText('Reefer: 14:00')).toBeInTheDocument();
  });
});
