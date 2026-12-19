import type { FormSelectOption } from '@repo/ui';

export const LOCAL_PORTAL_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'import', label: 'Import' },
  { key: 'export', label: 'Export' },
  { key: 'local-charges', label: 'Local Charges' },
  { key: 'local-solutions', label: 'Local Solutions' },
  { key: 'resources', label: 'Resources' },
] as const;

export type LocalPortalTabKey = (typeof LOCAL_PORTAL_TABS)[number]['key'];

const LOCAL_PORTAL_TAB_SET = new Set<string>(LOCAL_PORTAL_TABS.map((tab) => tab.key));

export function isLocalPortalTab(value: string | undefined): value is LocalPortalTabKey {
  return value !== undefined && LOCAL_PORTAL_TAB_SET.has(value);
}

export type LocalPortalContext = {
  countryName: string;
  countrySlug: string;
  officeHours: string;
  supportEmail: string;
  supportPhone: string;
};

export type PortalAccordionData = {
  badge?: string;
  id: string;
  paragraphs: string[];
  subtitle?: string;
  title: string;
};

export type ImportContactRow = {
  contact: string;
  division: string;
  hours: string;
};

export type PortalSolutionCard = {
  badge: string;
  description: string;
  id: string;
  title: string;
};

export function buildDepartmentContacts(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'dept-cs',
      title: 'Customer Service Contacts',
      badge: 'Primary Desk',
      subtitle: `General hotline & shipment inquiries for ${ctx.countryName}`,
      paragraphs: [
        `Hotline: ${ctx.supportPhone} · Email: ${ctx.supportEmail}`,
        `Operating hours: ${ctx.officeHours}. Please quote your booking or B/L number for faster routing.`,
      ],
    },
    {
      id: 'dept-export-dry',
      title: 'Export Dry & Reefer Cargo',
      subtitle: 'Booking confirmations, equipment release, and cut-off coordination',
      paragraphs: [
        `Dedicated ${ctx.countryName} export desk handling dry container allocations, reefer pre-cooling, and vessel cut-off extensions.`,
        `Reach the export desk via ${ctx.supportEmail} or ${ctx.supportPhone}.`,
      ],
    },
    {
      id: 'dept-import-docs',
      title: 'Import & Documentation',
      subtitle: 'Arrival notices, B/L release, manifests, and amendments',
      paragraphs: [
        `Support for Arrival Notice discrepancies, electronic Bill of Lading (eB/L) releases, and local customs manifest filings.`,
        `Documentation counter available during ${ctx.officeHours}.`,
      ],
    },
    {
      id: 'dept-dg-ecom',
      title: 'Dangerous Goods & E-Commerce',
      subtitle: 'IMO approvals, special cargo, and digital platform onboarding',
      paragraphs: [
        `Special cargo and hazardous material pre-approval desk plus eCommerce portal onboarding and EDI support.`,
        `Submit pre-approval requests via the Resources tab Form Library or contact ${ctx.supportEmail}.`,
      ],
    },
  ];
}

export function buildImportContactRows(ctx: LocalPortalContext): ImportContactRow[] {
  return [
    {
      division: 'Import Customer Service',
      contact: ctx.supportEmail,
      hours: `${ctx.supportPhone} · ${ctx.officeHours}`,
    },
    {
      division: 'Arrival Notice & Release Desk',
      contact: `${ctx.countrySlug}.import.docs@one-poc.example`,
      hours: ctx.officeHours,
    },
    {
      division: 'Street Turns & Carrier Desk',
      contact: `${ctx.countrySlug}.equipment@one-poc.example`,
      hours: ctx.officeHours,
    },
    {
      division: 'Accounts Receivable & Payments',
      contact: `${ctx.countrySlug}.ar@one-poc.example`,
      hours: ctx.officeHours,
    },
  ];
}

export function buildImportAccordions(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'import-equipment',
      title: 'Equipment Resources',
      subtitle: 'Empty container return depots, chassis guidance, and street turns',
      paragraphs: [
        `Review active empty return locations and street turn eligibility across ${ctx.countryName} gateway terminals before dispatching hauliers.`,
        `Request off-dock return authorizations or chassis pool guidance through ${ctx.supportEmail}.`,
      ],
    },
    {
      id: 'import-live-support',
      title: 'Live Support & Customer Desk',
      subtitle: `Available ${ctx.officeHours}`,
      paragraphs: [
        `Our ${ctx.countryName} import specialists assist with Arrival Notice inquiries, payment clearance, holds, and terminal release status.`,
        `Contact ${ctx.supportPhone} or submit a written inquiry via Contact Us for documented follow-up.`,
      ],
    },
    {
      id: 'import-claims',
      title: `Import Cargo Claims Guidelines for ${ctx.countryName}`,
      subtitle: 'Notice of loss, survey requests, and formal claim documentation',
      paragraphs: [
        'Inspect cargo and seal integrity upon delivery. Any visible shortage or damage should be noted directly on the delivery receipt before signing.',
        'Formal claims require the commercial invoice, packing list, Bill of Lading copy, survey report, and photographic evidence.',
      ],
    },
    {
      id: 'import-rail',
      title: 'Expedited Rail & Intermodal Service',
      subtitle: 'On-dock rail ramps and inland door-to-ramp options',
      paragraphs: [
        `Inland intermodal movements in ${ctx.countryName} connect gateway marine terminals to major inland distribution hubs with scheduled block train departures.`,
        'Ensure customs clearance and carrier release are completed prior to rail cut-off.',
      ],
    },
    {
      id: 'import-demurrage-portal',
      title: 'Import Port Demurrage Payment Portal',
      badge: 'ePayment',
      subtitle: 'Online settlement for terminal demurrage and hold releases',
      paragraphs: [
        'Verify Last Free Day (LFD), settle outstanding port demurrage, and confirm instant release status before scheduling trucker pick-up.',
        `For invoice reconciliation, contact ${ctx.countrySlug}.ar@one-poc.example with your B/L and container number.`,
      ],
    },
  ];
}

export function buildExportScheduleAccordions(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'export-vessel-schedule',
      title: 'Vessel Schedule & Cut-off Policy',
      subtitle: 'Point-to-point sailings, CY/SI closing times, and schedule updates',
      paragraphs: [
        `Check weekly terminal CY, SI, and VGM closing windows for all outbound services calling ${ctx.countryName} ports.`,
        `For urgent roll or cut-off inquiries, contact eCommerce Customer Service at ${ctx.supportPhone}.`,
      ],
    },
    {
      id: 'export-vgm-si',
      title: 'VGM & Shipping Instruction (SI) Submission',
      subtitle: 'Electronic filing reminders to avoid late amendment fees',
      paragraphs: [
        'Submit Verified Gross Mass (VGM) and complete Shipping Instructions electronically before the published SI/VGM cut-off timestamp.',
        'Late SI submissions or post-cut-off amendments may incur documentation or customs manifest correction fees.',
      ],
    },
  ];
}

export function buildExportProcedureAccordions(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'export-contacts',
      title: 'Contacts and Resources — Export',
      subtitle: `Booking, documentation, and special cargo desks in ${ctx.countryName}`,
      paragraphs: [
        `Export customer care: ${ctx.supportEmail} · ${ctx.supportPhone} (${ctx.officeHours}).`,
        'Include booking reference, port of loading, and vessel/voyage code in every request subject line.',
      ],
    },
    {
      id: 'export-reefer',
      title: 'Reefer Contacts & Equipment',
      subtitle: 'Temperature-controlled bookings, pre-cooling, and genset handling',
      paragraphs: [
        'Verify temperature setpoint, ventilation, and humidity instructions at booking confirmation.',
        'Confirm terminal reefer plug availability and pre-trip inspection completion prior to empty pick-up.',
      ],
    },
    {
      id: 'export-equipment',
      title: 'Equipment — Export Pick-up Rules',
      subtitle: 'Depot release orders and empty container inspection checklist',
      paragraphs: [
        'Drivers must present a valid booking release and inspect containers for structural, floor, and door-seal integrity prior to gate-out.',
      ],
    },
    {
      id: 'export-swap',
      title: 'Export Container Swap & Booking Transfer',
      subtitle: 'Procedure for reassigning empty containers between active bookings',
      paragraphs: [
        'Container swaps between confirmed bookings require written approval from the local equipment desk before gate-in at the export terminal.',
      ],
    },
    {
      id: 'export-payment',
      title: `${ctx.countryName} Payment Options Support`,
      subtitle: 'Approved bank transfers, ePayment channels, and remittance advice',
      paragraphs: [
        `Submit remittance details to ${ctx.countrySlug}.ar@one-poc.example so freight releases are posted promptly before vessel departure.`,
      ],
    },
    {
      id: 'export-security',
      title: 'Supply Chain Security & Advance Manifest',
      subtitle: 'High-security seal compliance and 24-hour advance filing rules',
      paragraphs: [
        'All loaded export containers must carry an ISO 17712 compliant high-security bolt seal accurately declared on the Shipping Instruction.',
      ],
    },
  ];
}

export function buildLocalChargesPaymentAccordions(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'charges-ach-wire',
      title: 'ACH & Wire Payments',
      subtitle: `Local currency & USD bank transfer instructions for ${ctx.countryName}`,
      paragraphs: [
        `Send bank remittance advices including invoice number and B/L reference to ${ctx.countrySlug}.ar@one-poc.example.`,
        'Allow 1–2 business days for standard wire clearing prior to container release.',
      ],
    },
    {
      id: 'charges-digital-pay',
      title: 'Digital Payment Portal (PayCargo / ePayment)',
      badge: 'Recommended',
      subtitle: 'Instant payment verification for expedited cargo release',
      paragraphs: [
        'Online payment settlement eliminates manual bank slip verification and accelerates automated terminal release updates.',
      ],
    },
    {
      id: 'charges-surcharges',
      title: `${ctx.countryName} Local Charges & Surcharges Guide`,
      subtitle: 'Summary of THC, DOC, seal fees, and post-SI amendment charges',
      paragraphs: [
        'Standard local tariffs listed above apply to dry and reefer shipments unless otherwise specified in your service contract.',
        'For customized corridor surcharges or quotation requests, contact our sales team.',
      ],
    },
  ];
}

export function buildDemurrageAccordions(ctx: LocalPortalContext): PortalAccordionData[] {
  return [
    {
      id: 'dd-overview',
      title: 'Demurrage and Detention',
      subtitle: 'Free-time definitions, tier calculation, and carrier haulage scope',
      paragraphs: [
        'Demurrage covers storage charges inside the marine terminal after Last Free Day (LFD). Detention applies to equipment held outside the terminal beyond allowed free days.',
      ],
    },
    {
      id: 'dd-terminal-guide',
      title: 'Demurrage Terminal Guide',
      subtitle: `Terminal-specific free-time rules and calendar days in ${ctx.countryName}`,
      paragraphs: [
        'Verify terminal operating holidays and weekend exemptions directly against the published local tariff schedule.',
      ],
    },
    {
      id: 'dd-disputes',
      title: 'Demurrage and Detention Invoice Disputes',
      subtitle: 'How to submit billing inquiries with supporting evidence',
      paragraphs: [
        `Submit invoice dispute requests with gate-in/out receipts (EIR) and booking/B/L references to ${ctx.countrySlug}.ar@one-poc.example.`,
      ],
    },
    {
      id: 'dd-lfd',
      title: 'Last Free Day (LFD)',
      subtitle: 'Tracking container availability and preventing storage accruals',
      paragraphs: [
        'Monitor container availability status daily after discharge to ensure customs clearance and drayage appointments occur before LFD expires.',
      ],
    },
    {
      id: 'dd-portal',
      title: 'Import Port Demurrage Payment Portal',
      badge: 'Online',
      subtitle: 'Settle terminal demurrage and clear cargo holds online',
      paragraphs: [
        `Settle demurrage balances online prior to dispatch. Contact ${ctx.supportPhone} for urgent hold release assistance.`,
      ],
    },
  ];
}

export function buildLocalSolutionsData(ctx: LocalPortalContext): {
  digitalServices: PortalSolutionCard[];
  localServices: PortalAccordionData[];
} {
  return {
    localServices: [
      {
        id: 'sol-intermodal',
        title: `${ctx.countryName} Domestic & Intermodal Program`,
        badge: 'Door-to-Door',
        subtitle: 'Integrated rail, barge, and trucking solutions linked to ocean sailings',
        paragraphs: [
          `Combine ocean mainline service with scheduled inland rail, feeder barge, or truck haulage across ${ctx.countryName}.`,
          'Single-window coordination reduces container dwell and simplifies cargo handoffs between port and warehouse.',
        ],
      },
      {
        id: 'sol-live-chat',
        title: 'Dedicated Local Solutions Desk',
        subtitle: `Special cargo, reefer corridors, and project logistics support (${ctx.officeHours})`,
        paragraphs: [
          `Reach our local commercial specialists via ${ctx.supportEmail} or submit a Sales Enquiry for tailored rate and routing proposals.`,
        ],
      },
    ],
    digitalServices: [
      {
        id: 'dig-ecommerce',
        badge: 'Portal',
        title: 'ONE eCommerce',
        description:
          'Manage bookings, shipping instructions, VGM filings, and cargo tracking from one self-service workspace.',
      },
      {
        id: 'dig-training',
        badge: 'Onboarding',
        title: 'eComm Training Request',
        description:
          'Schedule guided onboarding sessions for your logistics and documentation teams.',
      },
      {
        id: 'dig-ebl',
        badge: 'Paperless',
        title: 'Electronic Bill of Lading (eB/L)',
        description:
          'Eliminate courier delays and issue, endorse, and surrender original Bills of Lading digitally.',
      },
      {
        id: 'dig-eclaims',
        badge: 'Claims',
        title: 'e-Claims',
        description:
          'File cargo claim notifications online, upload survey reports, and track claim review status.',
      },
      {
        id: 'dig-quote',
        badge: 'Instant Rate',
        title: 'ONE QUOTE Guide',
        description:
          'Receive instant spot quotations with guaranteed equipment and vessel space allocations.',
      },
      {
        id: 'dig-mobile',
        badge: 'Mobile',
        title: 'ONE Mobile App',
        description:
          'Track containers, check vessel schedules, and receive real-time cut-off alerts on the go.',
      },
    ],
  };
}

export function buildResourcesData(ctx: LocalPortalContext): {
  formDirectory: PortalAccordionData[];
  guides: PortalSolutionCard[];
  usefulLinks: PortalSolutionCard[];
} {
  return {
    formDirectory: [
      {
        id: 'res-bl-amend',
        title: 'Bill of Lading (B/L) Amendment Request',
        subtitle: 'Request shipper, consignee, HS code, or weight updates prior to release',
        paragraphs: [
          'Use the online form above when available, or contact the local documentation desk with your B/L number and supporting correction details.',
        ],
      },
      {
        id: 'res-cod',
        title: 'Change of Destination (COD) — Import & Export',
        subtitle: 'Divert cargo to an alternate port of discharge subject to feasibility review',
        paragraphs: [
          'Submit COD requests prior to vessel arrival at the original discharge port. Feasibility, customs rules, and re-handling tariffs apply.',
        ],
      },
      {
        id: 'res-special-cargo',
        title: 'Special Commodities & DG Pre-Approval',
        subtitle: 'Out-of-gauge, breakbulk, and hazardous cargo technical review',
        paragraphs: [
          'Attach cargo dimensions, lashing diagrams, or Dangerous Goods declarations (DGD) before booking confirmation.',
        ],
      },
      {
        id: 'res-claims',
        title: 'Cargo Claim Submission',
        subtitle: 'Formal claim filing for damaged, missing, or delayed shipments',
        paragraphs: [
          'Prepare the signed delivery receipt, commercial invoice, packing list, and survey documentation for faster claim resolution.',
        ],
      },
      {
        id: 'res-rto',
        title: 'Return to Origin (RTO) Request',
        subtitle: 'Authorization workflow for abandoned or refused containers',
        paragraphs: [
          `Contact ${ctx.supportEmail} with your booking/B/L reference to initiate an RTO approval and cost estimate.`,
        ],
      },
    ],
    guides: [
      {
        id: 'guide-lfd',
        badge: 'Guide',
        title: 'Last Free Day (LFD) User Guide',
        description: 'Step-by-step instructions to check terminal LFD dates and avoid demurrage.',
      },
      {
        id: 'guide-ops',
        badge: 'Status',
        title: `${ctx.countryName} Operations Status`,
        description: 'Overview of port terminal operating windows, rail ramps, and gate hours.',
      },
      {
        id: 'guide-network',
        badge: 'Map',
        title: 'Regional Network & Service Map',
        description: 'Weekly mainline loops and feeder connections serving gateway terminals.',
      },
      {
        id: 'guide-loss',
        badge: 'Compliance',
        title: 'Equipment Loss & Incident Reporting',
        description:
          'Mandatory steps and timelines for reporting container damage, accident, or theft.',
      },
    ],
    usefulLinks: [
      {
        id: 'link-docs-agreement',
        badge: 'Legal',
        title: 'Documentation Agreement',
        description:
          'Standard terms covering electronic Bills of Lading, LOI templates, and indemnity.',
      },
      {
        id: 'link-advisories',
        badge: 'News',
        title: 'Customer Advisories & Newsroom',
        description: 'Access all published local notices and global corporate announcements.',
      },
      {
        id: 'link-support',
        badge: 'Support',
        title: 'Contact Us & Sales Team',
        description: 'Route existing shipment inquiries or request a commercial sales quotation.',
      },
    ],
  };
}

export const SALES_ENQUIRY_TYPES: FormSelectOption[] = [
  { value: 'quotation', label: 'Quotation — Freight quotes and pricing' },
  { value: 'special-cargo', label: 'Special Cargo — Special requirements and handling' },
  { value: 'other', label: 'Other Sales Enquiry — General sales-related enquiries' },
];

export const SALES_JOB_TITLES: FormSelectOption[] = [
  { value: 'top-management', label: 'Top Management' },
  { value: 'middle-management', label: 'Middle Management' },
  { value: 'operative-management', label: 'Operative Management' },
  { value: 'non-managerial', label: 'Non-Managerial' },
];

export const SALES_DEPARTMENTS: FormSelectOption[] = [
  { value: 'customer-service', label: 'Customer Service' },
  { value: 'documentation', label: 'Documentation' },
  { value: 'finance', label: 'Finance' },
  { value: 'hr-legal', label: 'HR & Legal' },
  { value: 'it-ecommerce', label: 'IT & eCommerce' },
  { value: 'logistics-operations', label: 'Logistics & Operations' },
  { value: 'procurement', label: 'Procurement' },
  { value: 'sales-marketing', label: 'Sales and Marketing' },
  { value: 'sustainability', label: 'Sustainability' },
];

export const PHONE_DIALING_CODES: FormSelectOption[] = [
  { value: '+1', label: '+1 (US / Canada)' },
  { value: '+84', label: '+84 (Vietnam)' },
  { value: '+81', label: '+81 (Japan)' },
  { value: '+65', label: '+65 (Singapore)' },
  { value: '+49', label: '+49 (Germany)' },
  { value: '+55', label: '+55 (Brazil)' },
  { value: '+971', label: '+971 (UAE)' },
  { value: '+27', label: '+27 (South Africa)' },
  { value: '+61', label: '+61 (Australia)' },
  { value: '+44', label: '+44 (United Kingdom)' },
];

const COUNTRY_OFFICE_LOCATIONS = new Map<string, FormSelectOption[]>([
  [
    'us',
    [
      { value: 'richmond-va', label: 'Richmond, VA (North America HQ)' },
      { value: 'long-beach-ca', label: 'Long Beach, CA' },
      { value: 'new-jersey', label: 'New Jersey / New York' },
      { value: 'chicago-il', label: 'Chicago, IL' },
      { value: 'atlanta-ga', label: 'Atlanta, GA' },
      { value: 'seattle-wa', label: 'Seattle, WA' },
      { value: 'savannah-ga', label: 'Savannah, GA' },
      { value: 'boise-id', label: 'Boise, ID' },
      { value: 'honolulu-hi', label: 'Honolulu, HI' },
    ],
  ],
  [
    'vn',
    [
      { value: 'ho-chi-minh', label: 'Ho Chi Minh City (HQ)' },
      { value: 'hai-phong', label: 'Hai Phong Branch' },
      { value: 'da-nang', label: 'Da Nang Office' },
    ],
  ],
  [
    'jp',
    [
      { value: 'tokyo', label: 'Tokyo Head Office' },
      { value: 'yokohama', label: 'Yokohama Office' },
      { value: 'osaka', label: 'Osaka (Kansai Branch)' },
      { value: 'kobe', label: 'Kobe Office' },
    ],
  ],
  ['sg', [{ value: 'singapore', label: 'Singapore Regional HQ' }]],
  [
    'de',
    [
      { value: 'hamburg', label: 'Hamburg Branch' },
      { value: 'bremerhaven', label: 'Bremerhaven Desk' },
    ],
  ],
  [
    'br',
    [
      { value: 'sao-paulo', label: 'São Paulo Commercial Office' },
      { value: 'santos', label: 'Santos Port Desk' },
    ],
  ],
  ['ae', [{ value: 'dubai', label: 'Dubai Regional Desk (Jebel Ali)' }]],
  [
    'za',
    [
      { value: 'durban', label: 'Durban Office' },
      { value: 'cape-town', label: 'Cape Town Office' },
    ],
  ],
  [
    'au',
    [
      { value: 'sydney', label: 'Sydney Office' },
      { value: 'melbourne', label: 'Melbourne Office' },
      { value: 'brisbane', label: 'Brisbane Office' },
    ],
  ],
]);

export function getOfficeLocationsForCountry(countrySlug: string): FormSelectOption[] {
  return (
    COUNTRY_OFFICE_LOCATIONS.get(countrySlug) ?? [
      { value: 'main-office', label: 'Main Country Office' },
      { value: 'regional-hub', label: 'Regional Commercial Desk' },
    ]
  );
}
