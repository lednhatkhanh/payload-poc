import type { Block } from 'payload';

export const ServiceGridBlock: Block = {
  slug: 'serviceGrid',
  interfaceName: 'ServiceGridBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'services',
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'code',
          type: 'text',
          admin: {
            description: 'Short service loop code (e.g. FP2, EC1, AG1).',
          },
        },
        {
          name: 'title',
          type: 'text',
          required: true,
        },
        {
          name: 'description',
          type: 'textarea',
        },
        {
          name: 'href',
          type: 'text',
        },
        {
          name: 'media',
          type: 'upload',
          relationTo: 'media',
        },
      ],
    },
  ],
};
