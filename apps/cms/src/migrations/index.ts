import * as migration_20261219_033827_initial_schema from './20261219_033827_initial_schema.ts';
import * as migration_20261220_123715_granular_rbac_roles from './20261220_123715_granular_rbac_roles.ts';

export const migrations = [
  {
    up: migration_20261219_033827_initial_schema.up,
    down: migration_20261219_033827_initial_schema.down,
    name: '20261219_033827_initial_schema',
  },
  {
    up: migration_20261220_123715_granular_rbac_roles.up,
    down: migration_20261220_123715_granular_rbac_roles.down,
    name: '20261220_123715_granular_rbac_roles',
  },
];
