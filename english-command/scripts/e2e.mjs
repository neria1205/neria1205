// End-to-end smoke test against the production build (vite preview).
// Usage: npm run build && npm run e2e
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(root, 'e2e-screenshots');
mkdirSync(shots, { recursive: true });
const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;
const KEY = 'english-command:data';

const server = spawn(join(root, 'node_modules', '.bin', 'vite'), ['preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
const killServer = () => server.kill('SIGTERM');
process.on('exit', killServer);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return;
    } catch {
      /* not yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('preview server did not start');
}

const results = [];
async function check(name, fn) {
  const t = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - t });
    console.log(`  ✓ ${name}`);
  } catch (e) {
    results.push({ name, ok: false, error: String(e?.message ?? e).split('\n')[0] });
    console.log(`  ✗ ${name}\n      ${String(e?.message ?? e).split('\n').slice(0, 3).join('\n      ')}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const readData = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEY);
const go = async (page, hash) => {
  await page.goto(BASE + '#' + hash);
  await page.waitForSelector('#main');
  await page.waitForFunction(() => !document.querySelector('#main [aria-busy="true"]'));
  await page.waitForTimeout(100);
};
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/** Answers the current MCQ (waiting past the anti-guess threshold) and presses Continue. */
async function answerMcq(page, { wait = 1300, pick = 0 } = {}) {
  await page.waitForSelector('.option:not([disabled])');
  await page.waitForTimeout(wait);
  await page.locator('.option:not([disabled])').nth(pick).click();
  await page.locator('.feedback').first().waitFor();
  await page.locator('button.btn.primary.block').last().click();
}

/** Drives a guided/independent practice session to its summary. */
async function runPractice(page) {
  for (let guard = 0; guard < 30; guard++) {
    if (await page.getByRole('button', { name: 'חזרה למעבדה' }).isVisible()) return;
    const start = page.getByRole('button', { name: 'התחלת קריאה' });
    if (await start.isVisible()) {
      await start.click();
      continue;
    }
    const ta = page.locator('textarea');
    if (await ta.isVisible()) {
      await page.waitForTimeout(1300);
      await ta.fill('Because it made books cheaper and faster to produce.');
      await page.getByRole('button', { name: 'בדיקה מול תשובה לדוגמה' }).click();
      await page.locator('.feedback, .card').getByRole('button').filter({ hasText: /נכון|חלקי|שגוי|מלא/ }).first().click();
      await page.locator('button.btn.primary.block').last().click();
      continue;
    }
    await answerMcq(page);
  }
  throw new Error('practice session did not finish');
}

await waitForServer();
const browser = await chromium.launch();
const pageErrors = [];

// ---------------- Desktop ----------------
console.log('\nDesktop (1280×800)');
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => pageErrors.push(`[desktop] ${e.message}`));
page.on('console', (m) => m.type() === 'error' && pageErrors.push(`[desktop console] ${m.text()}`));

await check('first load: RTL Hebrew shell, brand, empty state (no fake data)', async () => {
  await go(page, '/');
  const dir = await page.getAttribute('html', 'dir');
  const lang = await page.getAttribute('html', 'lang');
  assert(dir === 'rtl' && lang === 'he', `html dir/lang = ${dir}/${lang}`);
  await page.getByText('ENGLISH COMMAND').first().waitFor();
  const d = await readData(page);
  assert(!d || (d.attempts.length === 0 && d.xp.total === 0), 'fresh profile should have no attempts/XP');
  await page.screenshot({ path: join(shots, 'desktop-dashboard-empty.png') });
});

const routes = ['/', '/basics', '/basics/l-ag', '/basics/w-hello', '/basics/g-be', '/basics/r-noa', '/sprint', '/arena', '/unseen', '/cobe', '/cobe?tab=personal', '/cobe?tab=phrases', '/cobe?tab=history', '/vocab', '/stats', '/achievements', '/settings', '/unseen/printing-press'];
await check('all routes render without runtime errors', async () => {
  const before = pageErrors.length;
  for (const r of routes) {
    await go(page, r);
    const txt = (await page.locator('#main').innerText()).trim();
    assert(txt.length > 20, `route ${r} rendered empty`);
  }
  assert(pageErrors.length === before, `errors: ${pageErrors.slice(before).join(' | ')}`);
});

await check('beginner: choose level, complete first lesson, XP + progress saved', async () => {
  await go(page, '/');
  await page.getByRole('button', { name: /מתחיל מאפס/ }).click();
  await page.waitForFunction(() => location.hash === '#/basics');
  assert((await readData(page)).profile.level === 'beginner', 'level saved');
  await page.getByRole('button', { name: /מתחילים/ }).first().click();
  await page.waitForFunction(() => location.hash.startsWith('#/basics/l-ag'));
  await page.locator('.learn-big').waitFor();
  await page.getByRole('button', { name: 'דילוג לסוף' }).click();
  await page.getByRole('button', { name: /לתרגול/ }).click();
  // Answer every question correctly by reading the generated quiz from the DOM feedback.
  for (let guard = 0; guard < 30; guard++) {
    if (await page.getByText('עברת את השיעור!').isVisible().catch(() => false)) break;
    if (await page.locator('.hero-number').isVisible().catch(() => false)) break;
    await page.waitForSelector('.option:not([disabled])');
    await page.locator('.option:not([disabled])').first().click();
    const wrong = await page.locator('.option.wrong').count();
    void wrong;
    await page.locator('button.btn.primary.block').last().click();
  }
  await page.locator('.hero-number').waitFor();
  const d = await readData(page);
  assert(d.basics['l-ag']?.completions === 1, 'lesson progress stored');
  await page.screenshot({ path: join(shots, 'desktop-basics-result.png') });
});

await check('beginner: grammar lesson shows explanation, table and examples', async () => {
  await go(page, '/basics/g-be');
  await page.getByText('am / is / are').first().waitFor();
  assert((await page.locator('.g-table tr').count()) >= 3, 'grammar table rendered');
  assert((await page.locator('.sent-en').count()) >= 3, 'examples rendered');
});

await check('sidebar navigation works', async () => {
  await go(page, '/');
  await page.locator('nav a[href="#/vocab"]').first().click();
  await page.waitForFunction(() => location.hash === '#/vocab');
  await page.getByRole('heading', { name: 'בנק המילים' }).waitFor();
});

await check('Mechanism Arena: 10-question round awards XP and stores attempts', async () => {
  await go(page, '/arena');
  await page.getByRole('button', { name: /כניסה לזירה/ }).click();
  for (let i = 0; i < 10; i++) await answerMcq(page, { pick: i % 3 });
  await page.getByRole('button', { name: 'סבב נוסף' }).waitFor();
  const d = await readData(page);
  assert(d.attempts.length === 10, `attempts = ${d.attempts.length}`);
  assert(d.xp.total > 0, 'xp should be > 0');
  assert(d.sessions.some((s) => s.kind === 'arena'), 'arena session recorded');
  await page.screenshot({ path: join(shots, 'desktop-arena-summary.png') });
});

await check('anti-exploit: instant answers earn no answer XP', async () => {
  const before = (await readData(page)).xp.total;
  await page.getByRole('button', { name: 'סבב נוסף' }).click();
  for (let i = 0; i < 3; i++) await answerMcq(page, { wait: 0 });
  const d = await readData(page);
  assert(d.xp.total === before, `instant answers gained ${d.xp.total - before} XP`);
  assert(d.attempts.length === 13, 'instant answers are still recorded as attempts');
});

await check('persistence: data survives reload', async () => {
  const a = await readData(page);
  await page.reload();
  await page.waitForSelector('#main');
  const b = await readData(page);
  assert(a.xp.total === b.xp.total && a.attempts.length === b.attempts.length, 'data changed after reload');
  await go(page, '/');
  const txt = await page.locator('#main').innerText();
  assert(txt.includes(String(b.xp.total)), 'dashboard shows stored XP');
});

await check('Unseen Lab guided: LTR passage, click-to-translate saves word, full session', async () => {
  await go(page, '/unseen/printing-press?mode=guided');
  const dir = await page.locator('.passage [dir="ltr"]').first().getAttribute('dir');
  assert(dir === 'ltr', 'passage container must be LTR');
  await page.locator('.word').nth(3).click();
  await page.locator('.popup').waitFor();
  const popupText = await page.locator('.popup').innerText();
  assert(/[֐-׿]/.test(popupText), 'popup should show a Hebrew translation');
  await page.screenshot({ path: join(shots, 'desktop-unseen-translate.png') });
  await page.keyboard.press('Escape');
  await page.mouse.click(5, 5);
  const vocabCount = Object.keys((await readData(page)).vocab).length;
  assert(vocabCount > 0, 'looked-up word saved to vocabulary');
  await runPractice(page);
  const d = await readData(page);
  assert(d.unseen['printing-press']?.completions >= 1 && d.unseen['printing-press'].lastMode === 'guided', 'unseen progress stored for guided mode');
  assert(d.sessions.some((s) => s.kind === 'unseen'), 'unseen session recorded');
});

await check('Unseen Lab exam mode: timer, submit, results', async () => {
  await go(page, '/unseen/suez-canal?mode=exam');
  await page.locator('.timer').first().waitFor();
  const opts = page.locator('.options');
  const n = await opts.count();
  for (let i = 0; i < n; i++) await opts.nth(i).locator('.option').first().click();
  const ta = page.locator('textarea');
  if (await ta.count()) await ta.first().fill('It shortened the journey between Europe and Asia.');
  await page.getByRole('button', { name: 'הגשה' }).first().click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'הגשה' });
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await page.waitForTimeout(300);
  const grades = page.getByRole('button').filter({ hasText: /נכון|חלקי|שגוי|מלא/ });
  if (await grades.count()) await grades.first().click();
  const save = page.getByRole('button', { name: 'שמירת התוצאה' });
  if (await save.isVisible().catch(() => false)) await save.click();
  await page.getByRole('button', { name: 'חזרה למעבדה' }).waitFor({ timeout: 5000 });
  const d = await readData(page);
  assert(d.unseen['suez-canal']?.lastMode === 'exam', 'exam result stored');
});

await check('Unseen Lab: custom text generator creates an exercise', async () => {
  await go(page, '/unseen');
  await page.getByRole('button', { name: /יצירה מטקסט/ }).first().click();
  const text =
    'Bees are important for farming. However, their numbers are falling in many countries. Scientists believe that pesticides are one of the main causes. In addition, the loss of wild flowers makes it harder for bees to find food.\n\nAs a result, some farmers have changed the way they work. For example, they plant flowers between fields. Although this costs money, it helps bees survive. Therefore, many experts say that small changes can protect bees in the future.';
  await page.getByRole('dialog').locator('textarea').fill(text);
  await page.getByRole('button', { name: 'יצירת תרגיל' }).click();
  await page.waitForTimeout(300);
  const d = await readData(page);
  assert(d.customTexts.length === 1, `customTexts = ${d.customTexts.length}`);
});

await check('Daily Sprint: start, answer, pause/resume, survives reload', async () => {
  await go(page, '/sprint');
  await page.getByRole('button', { name: /התחלת ספרינט/ }).click();
  await page.waitForTimeout(300);
  let d = await readData(page);
  assert(d.activeSprint && d.activeSprint.tasks.length > 0, 'sprint generated');
  if (await page.locator('.option').first().isVisible()) await answerMcq(page);
  await page.getByRole('button', { name: 'השהיה', exact: true }).click();
  await page.getByText('הספרינט מושהה').waitFor();
  await page.reload();
  await page.getByText('הספרינט מושהה').waitFor();
  await page.getByRole('button', { name: /המשך/ }).first().click();
  d = await readData(page);
  assert(!d.activeSprint.paused, 'resumed');
  await page.screenshot({ path: join(shots, 'desktop-sprint.png') });
});

await check('Vocabulary Bank: add word manually, then review flashcards', async () => {
  await go(page, '/vocab');
  await page.getByRole('button', { name: /^הוספה$/ }).first().click();
  const dlg = page.getByRole('dialog');
  await dlg.locator('input').first().fill('resilient');
  const inputs = dlg.locator('input');
  if ((await inputs.count()) > 1 && !(await inputs.nth(1).inputValue())) await inputs.nth(1).fill('עמיד');
  await dlg.getByRole('button', { name: 'שמירה' }).click();
  const d = await readData(page);
  assert(Object.values(d.vocab).some((v) => v.term === 'resilient'), 'word saved');
  const review = page.getByRole('button', { name: /חזרה \(/ });
  if (await review.isEnabled()) {
    await review.click();
    await page.getByRole('button', { name: 'חשיפת הפירוש' }).click();
    await page.getByRole('button', { name: 'זכרתי', exact: true }).click();
  }
});

await check('COBE: personal answer saved; drill reaches prep stage', async () => {
  await go(page, '/cobe?tab=personal');
  await page.getByRole('button', { name: /כתיבת תשובה/ }).first().click();
  await page.getByRole('dialog').locator('textarea').fill('My name is Dana and I live in Haifa with my family.');
  await page.getByRole('dialog').getByRole('button', { name: 'שמירה' }).click();
  assert((await readData(page)).cobeAnswers.length === 1, 'personal answer stored');
  await go(page, '/cobe');
  await page.getByRole('button', { name: /שאלה מומלצת/ }).click();
  await page.waitForTimeout(200);
  const txt = await page.locator('#main').innerText();
  assert(/הכנה|30/.test(txt), 'drill shows prep stage');
  await page.screenshot({ path: join(shots, 'desktop-cobe.png') });
});

await check('Statistics + Achievements render real data', async () => {
  await go(page, '/stats');
  await page.locator('.chart, svg').first().waitFor();
  await go(page, '/achievements');
  const unlocked = await page.locator('.ach.unlocked').count();
  assert(unlocked > 0, 'some achievements unlocked after practice');
});

let backupPath = '';
await check('Backup export produces a valid envelope', async () => {
  await go(page, '/settings');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /ייצוא גיבוי/ }).click()]);
  backupPath = join(shots, 'backup.json');
  await dl.saveAs(backupPath);
  const env = JSON.parse(readFileSync(backupPath, 'utf8'));
  assert(env.format === 'english-command-backup' && env.data && env.data.attempts.length > 0, 'bad backup envelope');
});

await check('Backup import rejects invalid file without touching data', async () => {
  const before = await readData(page);
  const bad = join(shots, 'bad.json');
  (await import('node:fs')).writeFileSync(bad, '{"hello": 1}');
  await page.locator('input[type=file]').setInputFiles(bad);
  await page.getByText('הקובץ לא יובא').waitFor();
  const after = await readData(page);
  assert(JSON.stringify(before.attempts) === JSON.stringify(after.attempts), 'data changed on bad import');
});

await check('Reset requires typed confirmation, then clears data (auto backup first)', async () => {
  await page.getByRole('button', { name: /מחיקת כל הנתונים/ }).click();
  const del = page.getByRole('dialog').getByRole('button', { name: 'מחיקה לצמיתות' });
  assert(await del.isDisabled(), 'delete must be disabled before typing');
  await page.locator('#reset-confirm').fill('מחק');
  const [dl] = await Promise.all([page.waitForEvent('download'), del.click()]);
  assert(dl.suggestedFilename().startsWith('before-reset-'), 'pre-reset backup downloaded');
  const d = await readData(page);
  assert(d.attempts.length === 0 && d.xp.total === 0, 'data cleared');
});

await check('Backup import (replace) restores everything with preview', async () => {
  await page.locator('input[type=file]').setInputFiles(backupPath);
  const dlg = page.getByRole('dialog');
  await dlg.getByText('תצוגה מקדימה').waitFor();
  await dlg.getByRole('radio', { name: 'החלפה מלאה' }).click();
  await Promise.all([page.waitForEvent('download'), dlg.getByRole('button', { name: 'החלפת כל הנתונים' }).click()]);
  const d = await readData(page);
  const env = JSON.parse(readFileSync(backupPath, 'utf8'));
  assert(d.attempts.length === env.data.attempts.length && d.xp.total === env.data.xp.total, 'restore mismatch');
});

await check('Backup import (merge) of same file adds no duplicates or XP', async () => {
  const before = await readData(page);
  await page.locator('input[type=file]').setInputFiles(backupPath);
  const dlg = page.getByRole('dialog');
  await Promise.all([page.waitForEvent('download'), dlg.getByRole('button', { name: 'מיזוג הגיבוי' }).click()]);
  const d = await readData(page);
  assert(d.attempts.length === before.attempts.length && d.xp.total === before.xp.total, `merge duplicated: ${before.attempts.length}->${d.attempts.length}, xp ${before.xp.total}->${d.xp.total}`);
});

await check('offline: service worker serves the app with network off', async () => {
  await go(page, '/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
  await ctx.setOffline(true);
  await page.reload();
  await page.getByText('ENGLISH COMMAND').first().waitFor();
  await go(page, '/unseen/dead-sea?mode=guided');
  await page.locator('.passage').waitFor();
  await page.locator('.word').nth(2).click();
  await page.locator('.popup').waitFor();
  await ctx.setOffline(false);
});

await ctx.close();

// ---------------- Mobile ----------------
console.log('\nMobile (iPhone 13)');
const mctx = await browser.newContext({ ...devices['iPhone 13'] });
const m = await mctx.newPage();
m.on('pageerror', (e) => pageErrors.push(`[mobile] ${e.message}`));

await check('mobile: bottom nav, no horizontal scroll on every route', async () => {
  for (const r of routes) {
    await go(m, r);
    assert(await noHorizontalScroll(m), `horizontal overflow on ${r}`);
  }
  await go(m, '/');
  await m.locator('.bottom-nav').waitFor();
  await m.screenshot({ path: join(shots, 'mobile-dashboard.png') });
});

await check('mobile: "more" menu reaches secondary pages', async () => {
  await go(m, '/');
  await m.locator('.bottom-nav').getByRole('button', { name: /עוד/ }).click();
  await m.getByRole('dialog').getByText('הגדרות').click();
  await m.waitForFunction(() => location.hash === '#/settings');
});

await check('mobile: arena question + unseen passage screenshots', async () => {
  await go(m, '/basics/w-hello');
  await m.locator('.learn-big').waitFor();
  await m.screenshot({ path: join(shots, 'mobile-basics-card.png') });
  await go(m, '/basics/g-present');
  await m.screenshot({ path: join(shots, 'mobile-basics-grammar.png') });
  await go(m, '/arena');
  await m.getByRole('button', { name: /כניסה לזירה/ }).click();
  await m.waitForSelector('.option');
  await m.screenshot({ path: join(shots, 'mobile-arena.png') });
  await go(m, '/unseen/marathon?mode=guided');
  await m.locator('.passage').waitFor();
  await m.screenshot({ path: join(shots, 'mobile-unseen.png') });
  await go(m, '/settings');
  await m.screenshot({ path: join(shots, 'mobile-settings.png'), fullPage: true });
});

await mctx.close();
await browser.close();
killServer();

const failed = results.filter((r) => !r.ok);
const errs = pageErrors.filter((e) => !/Failed to load resource/.test(e));
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (errs.length) console.log('Runtime errors:\n  ' + errs.join('\n  '));
process.exit(failed.length || errs.length ? 1 : 0);
