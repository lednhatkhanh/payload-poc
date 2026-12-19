import type { Block } from 'payload';

export const LocalChargesTariffsBlock: Block = {
  slug: 'localChargesTariffs',
  interfaceName: 'LocalChargesTariffsBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'currency',
      type: 'text',
      defaultValue: 'USD',
    },
    {
      name: 'effectiveDate',
      type: 'text',
    },
    {
      name: 'charges',
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'chargeCode',
          type: 'text',
          required: true,
        },
        {
          name: 'description',
          type: 'text',
          required: true,
        },
        {
          name: 'containerSize',
          type: 'text',
        },
        {
          name: 'amount',
          type: 'text',
          required: true,
        },
        {
          name: 'notes',
          type: 'textarea',
        },
      ],
    },
  ],
};
