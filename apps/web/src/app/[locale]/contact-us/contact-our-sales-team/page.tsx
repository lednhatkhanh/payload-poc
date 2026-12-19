import type { Form, Navigation, SiteSetting, Tenant } from '@repo/payload-types';
import type React from 'react';
import { ContactSalesFormView } from '../../../../components/ContactSalesFormView.tsx';
import { PortalChrome } from '../../../../components/PortalChrome.tsx';
import {
  getPublishedFormBySlug,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
  getTenants,
} from '../../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type ContactSalesPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function ContactSalesPage({
  params,
}: ContactSalesPageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let tenants: Tenant[] = [];
  let salesForm: Form | null = null;
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const [allTenants, globalTenant] = await Promise.all([getTenants(), getTenantBySlug('global')]);
    tenants = allTenants;

    if (globalTenant) {
      [siteSettings, navigation, salesForm] = await Promise.all([
        getTenantSiteSettings(globalTenant.id, activeLocale),
        getTenantNavigation(globalTenant.id, activeLocale),
        getPublishedFormBySlug('contact-our-sales-team', {
          locale: activeLocale,
          tenantId: globalTenant.id,
        }),
      ]);
    }
  } catch {
    tenants = [];
    salesForm = null;
    siteSettings = null;
    navigation = null;
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <ContactSalesFormView form={salesForm} locale={activeLocale} tenants={tenants} />
    </PortalChrome>
  );
}
