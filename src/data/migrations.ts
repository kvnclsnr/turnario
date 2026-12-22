import type Dexie from 'dexie';
import type { Transaction } from 'dexie';

interface Migration {
  version: number;
  /** Only tables whose indexes change. The first field is the primary key. */
  stores: Record<string, string | null>;
  upgrade?: (transaction: Transaction) => Promise<void>;
}

/**
 * Never edit a published entry. To change the schema, append a new version with an
 * `upgrade` that converts existing records, and cover it with a test.
 */
const MIGRATIONS: Migration[] = [
  {
    version: 1,
    stores: {
      shiftTypes: 'id',
      rotations: 'id, &startDate',
      vacations: 'id, &startDate',
      manualShifts: 'date',
      extraShifts: 'id, date',
      preferences: 'id',
      safetyCopies: 'id, createdAt',
    },
  },
];

export function applyMigrations(database: Dexie): void {
  for (const { version, stores, upgrade } of MIGRATIONS) {
    const step = database.version(version).stores(stores);
    if (upgrade) step.upgrade(upgrade);
  }
}
