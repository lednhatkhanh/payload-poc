import type { Block } from 'payload';

export const AdvisoryBannerBlock: Block = {
  slug: 'advisoryBanner',
  interfaceName: 'AdvisoryBannerBlock',
  fields: [
    {
      name: 'severity',
      type: 'select',
      required: true,
      defaultValue: 'info',
      options: [
        { label: 'Info', value: 'info' },
        { label: 'Warning', value: 'warning' },
        { label: 'Urgent', value: 'urgent' },
      ],
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
    },
    {
      name: 'effectiveDate',
      type: 'text',
    },
    {
      name: 'linkLabel',
      type: 'text',
    },
    {
      name: 'linkHref',
      type: 'text',
    },
  ],
};
