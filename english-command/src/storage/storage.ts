import type { AppData } from '../types';
import { migrate, MigrationError } from './migrations';
import { CORRUPT_PREFIX, createDefaultData, PRE_RESTORE_KEY, STORAGE_KEY } from './schema';
import { sanitizeAppData } from './validate';
import { createBackup } from './backup';

/** Minimal key-value interface so the service can be tested without a browser. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  getItem(k: string) {
    return this.map.has(k) ? (this.map.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  keys() {
    return [...this.map.keys()];
  }
}

export type LoadStatus = 'fresh' | 'loaded' | 'migrated' | 'repaired' | 'recovered' | 'future-version';

export interface LoadResult {
  data: AppData;
  status: LoadStatus;
  /** Hebrew messages for the user (e.g. what was repaired). */
  messages: string[];
  /** When true, saving is disabled to avoid overwriting data from a newer app version. */
  readOnly: boolean;
}

export class StorageService {
  private readonly store: KeyValueStore;
  constructor(store: KeyValueStore) {
    this.store = store;
  }

  load(now: Date = new Date()): LoadResult {
    let text: string | null = null;
    try {
      text = this.store.getItem(STORAGE_KEY);
    } catch {
      return { data: createDefaultData(now), status: 'fresh', messages: ['האחסון המקומי אינו זמין בדפדפן זה. ההתקדמות לא תישמר.'], readOnly: true };
    }
    if (!text) return { data: createDefaultData(now), status: 'fresh', messages: [], readOnly: false };

    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      this.quarantine(text, now);
      return {
        data: createDefaultData(now),
        status: 'recovered',
        messages: ['הנתונים השמורים היו פגומים. נשמר עותק שלהם בדפדפן והאפליקציה התחילה מחדש. אפשר לשחזר מגיבוי בהגדרות.'],
        readOnly: false,
      };
    }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      this.quarantine(text, now);
      return { data: createDefaultData(now), status: 'recovered', messages: ['מבנה הנתונים השמורים לא היה תקין. האפליקציה התחילה מחדש.'], readOnly: false };
    }
    let migrated: Record<string, unknown>;
    let applied: number[] = [];
    try {
      const res = migrate(raw as Record<string, unknown>);
      migrated = res.data;
      applied = res.applied;
    } catch (e) {
      if (e instanceof MigrationError && e.code === 'future-version') {
        return { data: sanitizeAppData(raw, now).data, status: 'future-version', messages: [e.message], readOnly: true };
      }
      this.quarantine(text, now);
      return { data: createDefaultData(now), status: 'recovered', messages: ['שדרוג הנתונים נכשל. נשמר עותק והאפליקציה התחילה מחדש.'], readOnly: false };
    }
    const { data, issues } = sanitizeAppData(migrated, now);
    if (issues.length) {
      this.quarantine(text, now);
      this.save(data);
      return { data, status: 'repaired', messages: ['חלק מהנתונים השמורים תוקנו:', ...issues], readOnly: false };
    }
    if (applied.length) {
      this.save(data);
      return { data, status: 'migrated', messages: [], readOnly: false };
    }
    return { data, status: 'loaded', messages: [], readOnly: false };
  }

  /** Persists data. Returns an error message (Hebrew) on failure. */
  save(data: AppData): string | null {
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(data));
      return null;
    } catch (e) {
      const quota = e instanceof Error && /quota/i.test(e.name + e.message);
      return quota
        ? 'אין מספיק מקום באחסון המקומי. ייצאו גיבוי ומחקו טקסטים אישיים ישנים.'
        : 'שמירת הנתונים נכשלה.';
    }
  }

  /** Stores a snapshot of the current data before a restore/reset. */
  savePreRestore(data: AppData, now: Date = new Date()): boolean {
    try {
      this.store.setItem(PRE_RESTORE_KEY, JSON.stringify(createBackup(data, now)));
      return true;
    } catch {
      return false;
    }
  }

  readPreRestore(): string | null {
    try {
      return this.store.getItem(PRE_RESTORE_KEY);
    } catch {
      return null;
    }
  }

  clear(): void {
    try {
      this.store.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  private quarantine(text: string, now: Date) {
    try {
      this.store.setItem(CORRUPT_PREFIX + now.toISOString(), text);
    } catch {
      /* storage full: nothing more we can do */
    }
  }
}

export function browserStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    /* access denied */
  }
  return new MemoryStore();
}
