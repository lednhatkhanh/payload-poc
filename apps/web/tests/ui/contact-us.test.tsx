import type { Form, SiteSetting, Tenant } from '@repo/payload-types';
import { LocaleProvider } from '@repo/ui';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContactSalesFormView } from '../../src/components/ContactSalesFormView.tsx';
import { ContactUsView } from '../../src/components/ContactUsView.tsx';

afterEach(() => {
  cleanup();
});

function makeTenant(overrides: Partial<Tenant>): Tenant {
  return {
    id: 1,
    name: 'Tenant',
    slug: 'tenant',
    isGlobal: false,
    defaultLocale: 'en',
    enabledLocales: ['en'],
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-19T00:00:00.000Z',
    ...overrides,
  };
}

async function selectOption(selectLabelPattern: RegExp, optionText: string): Promise<void> {
  const trigger = screen.getByRole('button', { name: selectLabelPattern });
  fireEvent.click(trigger);
  const listbox = await screen.findByRole('listbox');
  fireEvent.click(within(listbox).getByRole('option', { name: optionText }));
}

describe('Contact Us hub & multi-step Contact Our Sales Team form', () => {
  const tenants: Tenant[] = [
    makeTenant({ id: 1, name: 'Global Corporate', slug: 'global', isGlobal: true }),
    makeTenant({
      id: 2,
      name: 'United States',
      slug: 'us',
      countryCode: 'US',
      region: 'north-america',
    }),
    makeTenant({ id: 3, name: 'Vietnam', slug: 'vn', countryCode: 'VN', region: 'asia' }),
    makeTenant({ id: 4, name: 'Japan', slug: 'jp', countryCode: 'JP', region: 'asia' }),
  ];

  const siteSettings: SiteSetting = {
    id: 1,
    tenant: 1,
    siteTitle: 'ONE Global Container Shipping',
    supportEmail: 'global.support@one-poc.example',
    supportPhone: '+65 6000 0000',
    officeHours: 'Mon–Fri 08:30–17:30 SGT',
    createdAt: '2026-12-19T00:00:00.000Z',
    updatedAt: '2026-12-19T00:00:00.000Z',
  };

  it('renders Customer Service, Sales routing CTA, and searchable Local Offices directory', () => {
    render(
      <LocaleProvider locale="en">
        <ContactUsView locale="en" siteSettings={siteSettings} tenants={tenants} />
      </LocaleProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'How can we help you today?' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Customer Service' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Sales' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Contact Sales' })).toHaveAttribute(
      'href',
      '/en/contact-us/contact-our-sales-team',
    );

    expect(screen.getByText('United States')).toBeInTheDocument();
    expect(screen.getByText('Vietnam')).toBeInTheDocument();
    expect(screen.getByText('Japan')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Search country or district' });
    fireEvent.change(searchInput, { target: { value: 'viet' } });

    expect(screen.getByText('Vietnam')).toBeInTheDocument();
    expect(screen.queryByText('United States')).not.toBeInTheDocument();
    expect(screen.queryByText('Japan')).not.toBeInTheDocument();

    const visitLink = screen.getByRole('link', { name: 'Visit' });
    expect(visitLink).toHaveAttribute('href', '/en/local-information/vn');
  });

  it('validates Step 1 and Step 2, dynamically populates offices by country, and submits all 14 entries', async () => {
    const onSubmit = vi.fn<
      (formId: number, submissionData: { field: string; value: string }[]) => Promise<void>
    >(async () => undefined);

    const salesForm: Form = {
      id: 99,
      tenant: 1,
      title: 'Contact Our Sales Team',
      slug: 'contact-our-sales-team',
      published: true,
      submitButtonLabel: 'Submit',
      confirmationType: 'message',
      fields: [],
      createdAt: '2026-12-19T00:00:00.000Z',
      updatedAt: '2026-12-19T00:00:00.000Z',
    };

    render(
      <LocaleProvider locale="en">
        <ContactSalesFormView form={salesForm} locale="en" onSubmit={onSubmit} tenants={tenants} />
      </LocaleProvider>,
    );

    // Step 1 validation prevents moving forward when empty
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Step 1/i);
    expect(screen.queryByRole('textbox', { name: /First Name/i })).not.toBeInTheDocument();

    // Complete Step 1
    await selectOption(/Sales Enquiry Type/i, 'Quotation — Freight quotes and pricing');
    await selectOption(/Your Country\/District/i, 'United States');
    await selectOption(/Your Office Location/i, 'Richmond, VA (North America HQ)');
    fireEvent.change(screen.getByRole('textbox', { name: /Sales Enquiry Details/i }), {
      target: { value: 'Need quote for 10x40HC monthly US to Japan.' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('textbox', { name: /First Name/i })).toBeInTheDocument();

    // Step 2 validation prevents submit without required fields and privacy consent
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await waitFor(() => {
      expect(onSubmit).not.toHaveBeenCalled();
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    // Complete Step 2
    fireEvent.change(screen.getByRole('textbox', { name: /First Name/i }), {
      target: { value: 'Alex' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Last Name/i }), {
      target: { value: 'Rivera' },
    });
    await selectOption(/Job Title/i, 'Middle Management');
    await selectOption(/Department/i, 'Logistics & Operations');
    fireEvent.change(screen.getByRole('textbox', { name: /Company Name/i }), {
      target: { value: 'Pacific Traders LLC' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Company Email/i }), {
      target: { value: 'alex.rivera@pacific.example' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: /Phone Number/i }), {
      target: { value: '804 555 0144' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /Privacy Policy/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    expect(onSubmit).toHaveBeenCalledWith(99, [
      { field: 'salesEnquiryType', value: 'quotation' },
      { field: 'countryDistrict', value: 'us' },
      { field: 'officeLocation', value: 'richmond-va' },
      { field: 'enquiryDetails', value: 'Need quote for 10x40HC monthly US to Japan.' },
      { field: 'firstName', value: 'Alex' },
      { field: 'lastName', value: 'Rivera' },
      { field: 'jobTitle', value: 'middle-management' },
      { field: 'department', value: 'logistics-operations' },
      { field: 'companyName', value: 'Pacific Traders LLC' },
      { field: 'companyEmail', value: 'alex.rivera@pacific.example' },
      { field: 'phoneCountryCode', value: '+1' },
      { field: 'phoneNumber', value: '804 555 0144' },
      { field: 'privacyAccepted', value: 'true' },
      { field: 'marketingConsent', value: 'false' },
    ]);

    expect(await screen.findByText(/Sales enquiry received/i)).toBeInTheDocument();
  });
});
