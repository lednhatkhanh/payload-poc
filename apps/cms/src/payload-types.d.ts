import type { Config } from '../../../packages/payload-types/src/payload-types.ts';

declare module 'payload' {
  export interface GeneratedTypes extends Config {}
}
