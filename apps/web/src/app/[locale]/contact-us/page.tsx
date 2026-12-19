import type { Form, Navigation, SiteSetting, Tenant } from '@repo/payload-types';
import type React from 'react';
import { ContactUsView } from '../../../components/ContactUsView.tsx';
import { PortalChrome } from '../../../components/PortalChrome.tsx';
import {
  getPublishedForms,
  getTenantBySlug,
  getTenantNavigation,
  getTenantSiteSettings,
  getTenants,
} from '../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../lib/locales.ts';

export const dynamic = 'force-dynamic';

type ContactUsPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function ContactUsPage({
  params,
}: ContactUsPageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let tenants: Tenant[] = [];
  let forms: Form[] = [];
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    const [allTenants, globalTenant] = await Promise.all([getTenants(), getTenantBySlug('global')]);
    tenants = allTenants;

    if (globalTenant) {
      [siteSettings, navigation, forms] = await Promise.all([
        getTenantSiteSettings(globalTenant.id, activeLocale),
        getTenantNavigation(globalTenant.id, activeLocale),
        getPublishedForms({ locale: activeLocale, tenantId: globalTenant.id }),
      ]);
    }
  } catch {
    tenants = [];
    forms = [];
    siteSettings = null;
    navigation = null;
  }

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <ContactUsView
        forms={forms}
        locale={activeLocale}
        siteSettings={siteSettings}
        tenants={tenants}
      />
    </PortalChrome>
  );
}
