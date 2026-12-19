import type { Block } from 'payload';
import { AdvisoryBannerBlock } from './AdvisoryBannerBlock.ts';
import { HeroBlock } from './HeroBlock.ts';
import { LocalChargesTariffsBlock } from './LocalChargesTariffsBlock.ts';
import { LocalOfficesBlock } from './LocalOfficesBlock.ts';
import { RichContentBlock } from './RichContentBlock.ts';
import { SchedulesCutoffsBlock } from './SchedulesCutoffsBlock.ts';
import { ServiceGridBlock } from './ServiceGridBlock.ts';

export {
  AdvisoryBannerBlock,
  HeroBlock,
  LocalChargesTariffsBlock,
  LocalOfficesBlock,
  RichContentBlock,
  SchedulesCutoffsBlock,
  ServiceGridBlock,
};

export const shippingEmbeddedBlocks: Block[] = [
  AdvisoryBannerBlock,
  LocalOfficesBlock,
  SchedulesCutoffsBlock,
  LocalChargesTariffsBlock,
];

export const shippingPageBlocks: Block[] = [
  HeroBlock,
  ServiceGridBlock,
  LocalOfficesBlock,
  SchedulesCutoffsBlock,
  LocalChargesTariffsBlock,
  AdvisoryBannerBlock,
  RichContentBlock,
];
