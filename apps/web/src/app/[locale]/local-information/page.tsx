import type { Navigation, SiteSetting, Tenant } from '@repo/payload-types';
import type React from 'react';
import { LocalInformationDirectory } from '../../../components/LocalInformationDirectory.tsx';
import { PortalChrome } from '../../../components/PortalChrome.tsx';
import { getTenantNavigation, getTenants, getTenantSiteSettings } from '../../../lib/cms.ts';
import { DEFAULT_LOCALE, isSupportedLocale } from '../../../lib/locales.ts';
import { groupCountriesByRegion } from '../../../lib/regions.ts';

export const dynamic = 'force-dynamic';

type LocalInformationPageProps = {
  params: Promise<{
    locale: string;
  }>;
};

export default async function LocalInformationPage({
  params,
}: LocalInformationPageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  const activeLocale = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE;

  let tenants: Tenant[] = [];
  let siteSettings: SiteSetting | null = null;
  let navigation: Navigation | null = null;

  try {
    tenants = await getTenants();
    const globalTenant = tenants.find((tenant) => tenant.isGlobal || tenant.slug === 'global');
    if (globalTenant) {
      [siteSettings, navigation] = await Promise.all([
        getTenantSiteSettings(globalTenant.id, activeLocale),
        getTenantNavigation(globalTenant.id, activeLocale),
      ]);
    }
  } catch {
    tenants = [];
  }

  const regionGroups = groupCountriesByRegion(tenants);

  return (
    <PortalChrome locale={activeLocale} navigation={navigation} siteSettings={siteSettings}>
      <LocalInformationDirectory locale={activeLocale} regionGroups={regionGroups} />
    </PortalChrome>
  );
}
