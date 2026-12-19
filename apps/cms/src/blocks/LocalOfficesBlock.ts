import type { Block } from 'payload';

export const LocalOfficesBlock: Block = {
  slug: 'localOffices',
  interfaceName: 'LocalOfficesBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'offices',
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'officeName',
          type: 'text',
          required: true,
        },
        {
          name: 'city',
          type: 'text',
        },
        {
          name: 'address',
          type: 'textarea',
          required: true,
        },
        {
          name: 'phone',
          type: 'text',
        },
        {
          name: 'email',
          type: 'email',
        },
        {
          name: 'hours',
          type: 'text',
        },
      ],
    },
  ],
};
