import { z } from 'zod';

import { createId } from '@/lib/id';

import type { AppData } from './appData';
import { db, type SafetyCopy } from './db';
import { UserFacingError } from './errors';
import { readAll } from './repository';
import { appDataSchema } from './schema';

export const BACKUP_VERSION = 2;
const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const SAFETY_COPIES_KEPT = 3;

const envelopeSchema = z.object({
  app: z.literal('turnario'),
  version: z.number().int().positive(),
  exportedAt: z.iso.datetime(),
  data: z.unknown(),
});

export interface Backup {
  app: 'turnario';
  version: number;
  exportedAt: string;
  data: AppData;
}

export async function createBackup(now = new Date()): Promise<Backup> {
  const data = appDataSchema.parse(await readAll());
  return { app: 'turnario', version: BACKUP_VERSION, exportedAt: now.toISOString(), data };
}

/** Converters from each old version to the next one. */
const BACKUP_UPGRADES: Record<number, (data: unknown) => unknown> = {
  // Version 2 added colors, icons and the look of vacations. The schema fills in what is missing.
  1: (data) => data,
};

/** Checks the whole file. Nothing stored changes here. */
export function parseBackup(text: string): Backup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new UserFacingError('Este archivo no es una copia de Turnario o está dañado.');
  }
  const envelope = envelopeSchema.safeParse(json);
  if (!envelope.success) throw new UserFacingError('Este archivo no es una copia de Turnario.');
  const { version, exportedAt } = envelope.data;
  if (version > BACKUP_VERSION) {
    throw new UserFacingError('Esta copia se hizo con una versión más nueva. Actualiza Turnario e inténtalo otra vez.');
  }

  let { data } = envelope.data;
  for (let current = version; current < BACKUP_VERSION; current += 1) {
    data = BACKUP_UPGRADES[current]?.(data) ?? data;
  }
  const result = appDataSchema.safeParse(data);
  if (!result.success) {
    throw new UserFacingError('La copia tiene datos incompletos o dañados. No se cambió nada en tu calendario.');
  }
  return { app: 'turnario', version: BACKUP_VERSION, exportedAt, data: result.data };
}

export async function readBackupFile(file: File): Promise<Backup> {
  if (file.size > MAX_BACKUP_BYTES) throw new UserFacingError('El archivo es demasiado grande para ser una copia.');
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new UserFacingError('No se pudo leer el archivo. Elígelo otra vez.');
  }
  return parseBackup(text);
}

/** Replaces everything in one transaction, after keeping a copy of what was there. */
export async function restoreData(incoming: AppData, now = new Date()): Promise<void> {
  const data = appDataSchema.parse(incoming);
  await db.transaction('rw', db.tables, async () => {
    const previous = await readAll();
    await db.safetyCopies.add({ id: createId(), createdAt: now.toISOString(), data: previous });
    const copies = await db.safetyCopies.orderBy('createdAt').primaryKeys();
    await db.safetyCopies.bulkDelete(copies.slice(0, -SAFETY_COPIES_KEPT));

    await Promise.all(
      [db.shiftTypes, db.rotations, db.vacations, db.manualShifts, db.extraShifts, db.preferences].map((table) =>
        table.clear(),
      ),
    );
    await db.shiftTypes.bulkAdd(data.shiftTypes);
    await db.rotations.bulkAdd(data.rotations);
    await db.vacations.bulkAdd(data.vacations);
    await db.manualShifts.bulkAdd(data.manualShifts);
    await db.extraShifts.bulkAdd(data.extraShifts);
    await db.preferences.put({ id: 'preferences', ...data.preferences, welcomeDone: true });
  });
}

export async function latestSafetyCopy(): Promise<SafetyCopy | null> {
  return (await db.safetyCopies.orderBy('createdAt').last()) ?? null;
}
