import * as migration_20261219_033827_initial_schema from './20261219_033827_initial_schema.ts';

export const migrations = [
  {
    up: migration_20261219_033827_initial_schema.up,
    down: migration_20261219_033827_initial_schema.down,
    name: '20261219_033827_initial_schema',
  },
];
