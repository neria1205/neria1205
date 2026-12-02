import { describe, expect, it } from 'vitest';
import { createDefaultData, CURRENT_SCHEMA_VERSION, STORAGE_KEY, PRE_RESTORE_KEY } from '../storage/schema';
import { migrate, MigrationError } from '../storage/migrations';
import { MemoryStore, StorageService } from '../storage/storage';
import { sanitizeAppData } from '../storage/validate';
import { createBackup, mergeAppData, parseBackup } from '../storage/backup';
import { addVocabWord, recordAnswer } from '../engine/actions';

const now = new Date('2026-06-01T09:00:00');

function sampleData() {
  let d = createDefaultData(now);
  d = addVocabWord(d, { term: 'ocean', hebrew: 'אוקיינוס', source: 'unseen' }, now).data;
  d = recordAnswer(d, { domain: 'logic', itemId: 'm-however', correct: true, responseMs: 3000, hintUsed: false, difficulty: 1, sessionId: 's' }, now).data;
  return d;
}

describe('migrations', () => {
  it('upgrades unversioned data to the current version', () => {
    const res = migrate({ vocab: {} });
    expect(res.from).toBe(0);
    expect(res.data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });
  it('runs a chain of steps in order', () => {
    const order: number[] = [];
    const reg = {
      0: (d: Record<string, unknown>) => (order.push(0), { ...d, a: 1 }),
      1: (d: Record<string, unknown>) => (order.push(1), { ...d, b: (d.a as number) + 1 }),
      2: (d: Record<string, unknown>) => (order.push(2), { ...d, c: (d.b as number) + 1 }),
    };
    const res = migrate({}, reg, 3);
    expect(order).toEqual([0, 1, 2]);
    expect(res.data).toMatchObject({ a: 1, b: 2, c: 3, schemaVersion: 3 });
  });
  it('refuses data from a newer version and missing steps', () => {
    expect(() => migrate({ schemaVersion: 99 })).toThrow(MigrationError);
    expect(() => migrate({ schemaVersion: 0 }, {}, 1)).toThrow(/חסר שלב/);
    expect(() => migrate({ schemaVersion: 'x' })).toThrow(MigrationError);
  });
});

describe('storage service', () => {
  it('persists and reloads data', () => {
    const store = new MemoryStore();
    const svc = new StorageService(store);
    const d = sampleData();
    expect(svc.save(d)).toBeNull();
    const loaded = svc.load(now);
    expect(loaded.status).toBe('loaded');
    expect(loaded.data).toEqual(d);
  });
  it('recovers from corrupted JSON and quarantines it', () => {
    const store = new MemoryStore();
    store.setItem(STORAGE_KEY, '{not json');
    const res = new StorageService(store).load(now);
    expect(res.status).toBe('recovered');
    expect(res.data.attempts).toEqual([]);
    expect(store.keys().some((k) => k.startsWith('english-command:corrupt:'))).toBe(true);
  });
  it('repairs invalid records without losing valid ones', () => {
    const store = new MemoryStore();
    const d = sampleData() as unknown as Record<string, unknown>;
    (d.attempts as unknown[]).push({ broken: true });
    store.setItem(STORAGE_KEY, JSON.stringify(d));
    const res = new StorageService(store).load(now);
    expect(res.status).toBe('repaired');
    expect(res.data.attempts).toHaveLength(1);
    expect(Object.keys(res.data.vocab)).toHaveLength(1);
  });
  it('opens data from a newer app version read-only', () => {
    const store = new MemoryStore();
    store.setItem(STORAGE_KEY, JSON.stringify({ ...sampleData(), schemaVersion: CURRENT_SCHEMA_VERSION + 1 }));
    const res = new StorageService(store).load(now);
    expect(res.status).toBe('future-version');
    expect(res.readOnly).toBe(true);
  });
  it('keeps a pre-restore snapshot', () => {
    const store = new MemoryStore();
    const svc = new StorageService(store);
    expect(svc.savePreRestore(sampleData(), now)).toBe(true);
    expect(JSON.parse(store.getItem(PRE_RESTORE_KEY)!).format).toBe('english-command-backup');
  });
});

describe('sanitize', () => {
  it('clamps settings and rejects bad dates', () => {
    const { data } = sanitizeAppData({ profile: { examDate: '2026-02-31', dailyTargetMinutes: 999 }, settings: { fontScale: 'huge', sound: false } }, now);
    expect(data.profile.examDate).toBeNull();
    expect(data.profile.dailyTargetMinutes).toBe(90);
    expect(data.settings.fontScale).toBe('md');
    expect(data.settings.sound).toBe(false);
  });
  it('never lets XP total be lower than its events', () => {
    const { data, issues } = sanitizeAppData({ xp: { total: 1, events: [{ key: 'a', at: now.toISOString(), amount: 50, reason: 'x' }], keys: {} } }, now);
    expect(data.xp.total).toBe(50);
    expect(data.xp.keys.a).toBe(true);
    expect(issues.length).toBeGreaterThan(0);
  });
});

describe('backup validation', () => {
  const current = createDefaultData(now);
  it('round-trips a valid backup with a preview', () => {
    const d = sampleData();
    const res = parseBackup(JSON.stringify(createBackup(d, now)), current, now);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.preview.counts.vocab).toBe(1);
      expect(res.preview.counts.attempts).toBe(1);
      expect(res.data.vocab).toEqual(d.vocab);
    }
  });
  it('rejects invalid JSON, foreign files and future versions with Hebrew errors', () => {
    const cases = ['nope', JSON.stringify({ hello: 1 }), JSON.stringify({ format: 'english-command-backup', backupVersion: 99, data: {} }), JSON.stringify({ format: 'english-command-backup', backupVersion: 1, data: { schemaVersion: 50, vocab: {} } }), JSON.stringify({ format: 'english-command-backup', backupVersion: 1, data: [] }), JSON.stringify({ format: 'english-command-backup', backupVersion: 1, data: { unrelated: 1 } })];
    for (const c of cases) {
      const r = parseBackup(c, current, now);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors[0]).toMatch(/[֐-׿]/);
    }
  });
  it('drops invalid records with warnings instead of failing', () => {
    const d = sampleData() as unknown as Record<string, unknown>;
    (d.vocab as Record<string, unknown>).bad = { id: 'bad' };
    const r = parseBackup(JSON.stringify({ format: 'english-command-backup', backupVersion: 1, data: d }), current, now);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(Object.keys(r.data.vocab)).toHaveLength(1);
      expect(r.warnings.length).toBeGreaterThan(0);
    }
  });
});

describe('safe merge', () => {
  it('detects duplicates and does not double count XP', () => {
    const d = sampleData();
    const r = parseBackup(JSON.stringify(createBackup(d, now)), d, now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.preview.duplicateVocab).toBe(1);
    expect(r.preview.identicalRecords).toBeGreaterThan(0);
    const { data, report } = mergeAppData(d, r.data);
    expect(data.xp.total).toBe(d.xp.total);
    expect(data.attempts).toHaveLength(1);
    expect(Object.keys(data.vocab)).toHaveLength(1);
    expect(report.added.attempts).toBe(0);
  });
  it('adds new records and resolves conflicting ids', () => {
    const a = sampleData();
    let b = createDefaultData(now);
    b = addVocabWord(b, { term: 'shore', hebrew: 'חוף', source: 'manual' }, now).data;
    b = recordAnswer(b, { domain: 'reading', itemId: 'gps-q1', correct: true, responseMs: 5000, hintUsed: false, difficulty: 2, sessionId: 't' }, now).data;
    b.cobeAnswers = [{ id: 'same-id', topic: 'future', text: 'I plan to study.', updatedAt: now.toISOString() }];
    const a2 = { ...a, cobeAnswers: [{ id: 'same-id', topic: 'future' as const, text: 'Different text.', updatedAt: now.toISOString() }] };
    const { data, report } = mergeAppData(a2, b);
    expect(Object.keys(data.vocab)).toHaveLength(2);
    expect(data.attempts).toHaveLength(2);
    expect(data.cobeAnswers).toHaveLength(2);
    expect(new Set(data.cobeAnswers.map((x) => x.id)).size).toBe(2);
    expect(report.conflictsResolved).toBeGreaterThan(0);
    // shared keys (e.g. the same achievement) are not counted twice
    const newXp = b.xp.events.filter((e) => !a.xp.keys[e.key]).reduce((s, e) => s + e.amount, 0);
    expect(newXp).toBeLessThan(b.xp.total);
    expect(data.xp.total).toBe(a.xp.total + newXp);
    expect(data.profile).toEqual(a2.profile);
  });
});
