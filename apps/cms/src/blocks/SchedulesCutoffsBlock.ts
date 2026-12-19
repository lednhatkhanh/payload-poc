import type { Block } from 'payload';

export const SchedulesCutoffsBlock: Block = {
  slug: 'schedulesCutoffs',
  interfaceName: 'SchedulesCutoffsBlock',
  fields: [
    {
      name: 'heading',
      type: 'text',
    },
    {
      name: 'effectiveDate',
      type: 'text',
      admin: {
        description: 'Effective date label shown above the schedules table (e.g. 2026-12-19).',
      },
    },
    {
      name: 'schedules',
      type: 'array',
      minRows: 1,
      fields: [
        {
          name: 'serviceLane',
          type: 'text',
          required: true,
        },
        {
          name: 'vesselName',
          type: 'text',
        },
        {
          name: 'terminal',
          type: 'text',
          required: true,
        },
        {
          name: 'cyCutoff',
          type: 'text',
        },
        {
          name: 'siCutoff',
          type: 'text',
        },
        {
          name: 'etd',
          type: 'text',
        },
      ],
    },
  ],
};
