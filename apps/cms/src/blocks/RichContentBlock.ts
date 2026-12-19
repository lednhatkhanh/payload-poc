import { lexicalEditor } from '@payloadcms/richtext-lexical';
import type { Block } from 'payload';

export const RichContentBlock: Block = {
  slug: 'richContent',
  interfaceName: 'RichContentBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'body',
      type: 'richText',
      required: true,
      editor: lexicalEditor(),
    },
  ],
};
