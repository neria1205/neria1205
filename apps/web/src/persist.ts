import { openDB, type IDBPDatabase } from 'idb';
import { loadSave, makeSave, type SaveFile, type SavePayload } from '@ipg/engine';

const DB = 'ipg';
let dbp: Promise<IDBPDatabase> | undefined;
function db(): Promise<IDBPDatabase> {
  dbp ??= openDB(DB, 1, {
    upgrade(d) {
      d.createObjectStore('saves');
    },
  });
  return dbp;
}

export const AUTO_SLOTS = ['auto0', 'auto1', 'auto2'];
export const MANUAL_SLOTS = ['manual0', 'manual1', 'manual2', 'manual3', 'manual4'];

export async function writeSlot(slot: string, p: SavePayload): Promise<void> {
  const file = makeSave(p, new Date().toISOString());
  try {
    await (await db()).put('saves', file, slot);
  } catch {
    /* storage unavailable: the game keeps running */
  }
}
export async function readSlot(slot: string): Promise<SavePayload | undefined> {
  const raw = (await (await db()).get('saves', slot)) as SaveFile | undefined;
  return raw ? loadSave(raw) : undefined;
}
export async function slotInfo(
  slot: string,
): Promise<{ savedAt: string; week: number } | undefined> {
  try {
    const raw = (await (await db()).get('saves', slot)) as SaveFile | undefined;
    if (!raw) return undefined;
    const p = JSON.parse(raw.payload) as SavePayload;
    return { savedAt: raw.savedAt, week: p.state.clock.week };
  } catch {
    return undefined;
  }
}
export function exportFile(p: SavePayload): void {
  const file = makeSave(p, new Date().toISOString());
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ipg-week${p.state.clock.week}.ipg.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}
export async function importText(text: string): Promise<SavePayload> {
  return loadSave(JSON.parse(text));
}
