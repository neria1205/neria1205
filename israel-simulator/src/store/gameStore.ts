import { diffTimelines, type TimelineDiff } from '../engine/whatif'
import { P1, diffMetrics, metricsOf, type ResultRow } from '../engine/phase1'
import { sfx, sfxCue } from '../utils/sfx'
import type { Start61 } from '../engine/career61'
import { loadNarrativeSettings, saveNarrativeSettings } from '../narrative/store'
import { applyRosterMode, type RosterMode } from '../engine/roster'
import { applyAction, type Action } from '../engine/actions'
import { create } from 'zustand'
import type { ConsequenceReport, GameState, SaveMeta } from '../types'
import { GameError } from '../types'
import { newGame } from '../engine/init'
import { weeklySetup } from '../engine/weekly'
import { newDefaultGame } from '../engine/scenario38'
import { buildWorld } from '../engine/newWorld'
import { checkConsistency } from '../engine/coalition'
import { clone, randomSeed, setIdSalt } from '../utils/misc'

setIdSalt(Date.now().toString(36)) // per-session id salt: ids stay unique across sessions while the engine itself uses no clock
import { copyGame, deleteGame, getAutosave, lastId, listSaves, loadGame, rememberLast, renameGame, requestPersistence, saveExists, saveGame } from './persistence'
import { exportSave, parseSaveFile, SaveError } from '../engine/validate'
import { formGovernmentDirect } from '../engine/omni'
import { applyPreset } from '../engine/cabinet'
import type { TurnLength } from '../types'

export interface ResultSheet { id: number; rows: ResultRow[]; why: string; causes?: string[] }
export interface NewGameOptions { name?: string; scenario: 'gov38' | 'blank' | 'unity'; startDate?: string; difficulty?: 'easy' | 'normal' | 'hard'; turnLength?: TurnLength; autonomy?: 'auto' | 'directed' | 'player'; rosterMode?: RosterMode; mode?: 'free' | 'career' | 'architect'; characterName?: string; consequential?: boolean; llm?: boolean }

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error'
export interface Toast { id: number; kind: 'success' | 'error' | 'info'; text: string }
export interface ActResult { state: GameState; message?: string; report?: ConsequenceReport | null }

interface Store {
  game: GameState
  ready: boolean
  saveStatus: SaveStatus
  lastSavedAt: string | null
  saves: SaveMeta[]
  toasts: Toast[]
  report: ConsequenceReport | null
  /** Phase 1: "תוצאות ההחלטה" - the deltas of the last major decision, shown as a non-blocking sheet */
  lastResult: ResultSheet | null
  dismissResult(): void
  init(): Promise<void>
  /** Commit a pure state→state function. On error the previous valid state is preserved. */
  act(fn: (s: GameState) => ActResult, opts?: { silent?: boolean }): boolean
  /** Commit an in-place edit applied to a cloned draft. */
  mutate(fn: (draft: GameState) => string | void, opts?: { silent?: boolean }): boolean
  apply(action: Action, message?: string): boolean
  /** Architect mode session (Phase 4): undo/redo over this session, scenarios and timeline branches */
  architect: { undo: number; redo: number; points: { label: string; date: string }[] }
  enterArchitect(): void
  exitArchitect(resume: boolean): void
  architectOp(operation: unknown, label?: string): boolean
  undo(): void
  redo(): void
  saveScenario(name: string): Promise<void>
  startFromScenario(id: string): Promise<void>
  branchFrom(index: number | 'now', name: string): Promise<void>
  compareWith(index: number): TimelineDiff | null
  toast(kind: Toast['kind'], text: string): void
  dismissToast(id: number): void
  setReport(r: ConsequenceReport | null): void
  saveNow(name?: string): Promise<boolean>
  refreshSaves(): Promise<void>
  loadSave(id: string): Promise<boolean>
  removeSave(id: string): Promise<void>
  /** delete the open game's save and start over from a fresh default world */
  deleteCurrent(): Promise<void>
  renameSave(id: string, name: string): Promise<void>
  startNew(name?: string, kind?: 'gov38' | 'blank'): Promise<void>
  startScenario(o: NewGameOptions): Promise<void>
  startCareer61(o: Start61): Promise<boolean>
  startWeekly(week: string): Promise<boolean>
  saveAs(name: string): Promise<void>
  duplicate(id: string): Promise<void>
  exportById(id: string): Promise<string | null>
  /** write a safety copy of a state (or the current one) into a rolling backup slot */
  backupNow(label: string, state?: GameState): Promise<void>
  exportJson(): string
  importJson(text: string): Promise<boolean>
}

let past: GameState[] = []; let future: GameState[] = []; let labels: string[] = []
let toastId = 0
let timer: ReturnType<typeof setTimeout> | null = null

export const useGame = create<Store>((set, get) => {
  const syncArch = () => set({ architect: { undo: past.length, redo: future.length, points: past.map((p, i) => ({ label: labels[i] ?? '', date: p.currentDate })) } })
  const scheduleAutosave = () => {
    set({ saveStatus: 'unsaved' })
    if (timer) clearTimeout(timer)
    const cfg = getAutosave(); if (!cfg.enabled) return
    timer = setTimeout(() => { void get().saveNow().then(() => rollBackup()) }, cfg.delayMs)
  }
  let lastBackupAt = 0; let slot = 0
  /** rolling automatic backups of the active world (at most one every 2 minutes) */
  const rollBackup = async () => {
    const cfg = getAutosave(); if (cfg.backups <= 0 || Date.now() - lastBackupAt < 120000) return
    lastBackupAt = Date.now(); const g = get().game
    try { await copyGame(g, `${g.id}-auto-${slot % cfg.backups}`, `${g.name} (גיבוי אוטומטי ${(slot % cfg.backups) + 1})`); slot++ } catch { /* backups are best-effort */ }
  }
  const safetyBackup = (prev: GameState, why: string) => { void copyGame(prev, `${prev.id}-backup-${why}`, `${prev.name} (לפני ${why})`).catch(() => undefined) }
  const fail = (e: unknown) => {
    const msg = e instanceof GameError || e instanceof SaveError ? e.message : e instanceof Error ? `שגיאה: ${e.message}` : 'שגיאה לא ידועה'
    get().toast('error', msg)
  }
  return {
    game: newGame('משחק חדש', randomSeed()), ready: false, lastResult: null, saveStatus: 'unsaved', lastSavedAt: null, saves: [], toasts: [], report: null,
    async init() {
      try {
        const id = lastId()
        if (id) { const g = await loadGame(id); set({ game: g, saveStatus: 'saved', lastSavedAt: new Date().toISOString() }) }
        else if (localStorage.getItem('israel-start') !== 'blank') set({ game: newDefaultGame('משחק חדש – הממשלה ה-38', randomSeed()) })
      } catch (e) { get().toast('error', `לא ניתן לטעון את השמירה האחרונה: ${e instanceof Error ? e.message : ''} – נפתח משחק חדש.`) }
      set({ ready: true }); void get().refreshSaves(); void requestPersistence()
    },
    act(fn, opts) {
      try {
        const prev = get().game
        const r = fn(clone(prev))
        const problems = checkConsistency(r.state)
        if (problems.length) throw new GameError(`הפעולה בוטלה – חוסר עקביות: ${problems[0]}`, 'INCONSISTENT')
        const cfg = getAutosave()
        if (cfg.beforeElection && prev.phase !== 'campaign' && r.state.phase === 'campaign') safetyBackup(prev, 'בחירות')
        if (cfg.beforeMajorEvent && r.state.currentEventId && r.state.currentEventId !== prev.currentEventId) { const ev = r.state.events.find(e => e.id === r.state.currentEventId); if (ev && (ev.severity === 'high' || ev.severity === 'critical')) safetyBackup(prev, 'אירוע מרכזי') }
        if (cfg.beforeIntervention && r.report?.overridden) safetyBackup(prev, 'התערבות כל-יכול')
        set({ game: r.state, report: r.report !== undefined ? r.report : get().report })
        { const cue = sfxCue(prev, r.state); if (cue) sfx(cue) }
        if (prev.architect?.active) { past.push(prev); if (past.length > 30) past.shift(); labels.push(r.message ?? 'פעולה'); if (labels.length > 30) labels.shift(); future = []; syncArch() }
        if (r.message && !opts?.silent) get().toast('success', r.message)
        scheduleAutosave(); return true
      } catch (e) { fail(e); return false }
    },
    architect: { undo: 0, redo: 0, points: [] },
    enterArchitect() { if (get().game.architect?.active) return; past = []; future = []; labels = []; get().apply({ type: 'ARCHITECT_ENTER' }); syncArch() },
    exitArchitect(resume) { get().apply({ type: 'ARCHITECT_EXIT', resume }); past = []; future = []; labels = []; syncArch() },
    architectOp(operation, label) { return get().apply({ type: 'ARCHITECT_OP', operation }, label ?? 'בוצע') },
    undo() { const prev = past.pop(); if (!prev || prev.id !== get().game.id) { past = []; future = []; syncArch(); return }; future.push(get().game); labels.pop(); set({ game: prev }); get().toast('info', 'בוטל'); scheduleAutosave(); syncArch() },
    redo() { const nxt = future.pop(); if (!nxt || nxt.id !== get().game.id) { future = []; syncArch(); return }; past.push(get().game); labels.push('חזרה'); set({ game: nxt }); get().toast('info', 'שוחזר'); scheduleAutosave(); syncArch() },
    async saveScenario(name) {
      try { const g = get().game; await copyGame({ ...g, architect: undefined }, `scn-${Date.now().toString(36)}`, name.trim() || `${g.name} – תרחיש`); await get().refreshSaves(); get().toast('success', 'התרחיש נשמר') } catch (e) { fail(e) }
    },
    async startFromScenario(id) {
      try {
        const src = await loadGame(id); const g: GameState = JSON.parse(JSON.stringify(src)); g.id = `game-${Date.now().toString(36)}`; g.name = `${src.name} (משחק)`; g.architect = undefined; g.settings.paused = false
        set({ game: g, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', 'נפתח משחק מתרחיש')
      } catch (e) { fail(e) }
    },
    compareWith(index) { const a = past[index]; return a ? diffTimelines(a, get().game) : null },
    async branchFrom(index, name) {
      try {
        const g = index === 'now' ? get().game : past[index]; if (!g) throw new GameError('נקודה לא קיימת.')
        const copy = await copyGame({ ...g, architect: undefined }, `game-${Date.now().toString(36)}`, name.trim() || `${g.name} (ענף חלופי)`); await get().refreshSaves(); get().toast('success', `נוצר ציר זמן חלופי: ${copy.name}`)
      } catch (e) { fail(e) }
    },
    apply(action, message) {
      const before = get().game
      const ok = get().act(s => ({ state: applyAction(s, action).world, message }), { silent: !message })
      if (ok && P1.results.majorActions.includes(action.type)) {
        const after = get().game; const rows = diffMetrics(metricsOf(before), metricsOf(after), after)
        const lastSeq = before.log?.length ? before.log[before.log.length - 1].seq : 0
        const why = after.log.filter(e => e.seq > lastSeq && (e.source === 'player' || e.source === 'system')).map(e => e.text).slice(-1)[0] ?? ''
        const causes = after.log.filter(e => e.seq > lastSeq).map(e => e.text).filter((x, i, a) => a.indexOf(x) === i).slice(-5)
        if (rows.length) set({ lastResult: { id: (get().lastResult?.id ?? 0) + 1, rows, why, causes } })
      }
      return ok
    },
    dismissResult() { set({ lastResult: null }) },
    mutate(fn, opts) {
      return get().act(s => { const msg = fn(s); return { state: s, message: typeof msg === 'string' ? msg : undefined } }, opts)
    },
    toast(kind, text) {
      const id = ++toastId
      set(s => ({ toasts: [...s.toasts.slice(-1), { id, kind, text }] }))
      setTimeout(() => get().dismissToast(id), kind === 'error' ? 7000 : 3500)
    },
    dismissToast(id) { set(s => ({ toasts: s.toasts.filter(t => t.id !== id) })) },
    setReport(r) { set({ report: r }) },
    async saveNow(name) {
      set({ saveStatus: 'saving' })
      try {
        const g = get().game
        await saveGame(g, name); rememberLast(g.id)
        if (name) set({ game: { ...g, name } })
        set({ saveStatus: 'saved', lastSavedAt: new Date().toISOString() }); void get().refreshSaves(); return true
      } catch (e) { set({ saveStatus: 'error' }); get().toast('error', `השמירה נכשלה: ${e instanceof Error ? e.message : ''}`); return false }
    },
    async refreshSaves() { try { set({ saves: await listSaves() }) } catch { set({ saves: [] }) } },
    async loadSave(id) {
      try { const g = await loadGame(id); set({ game: g, saveStatus: 'saved', report: g.lastReport }); rememberLast(id); get().toast('success', `נטען: ${g.name}`); return true }
      catch (e) { fail(e); return false }
    },
    async deleteCurrent() { const id = get().game.id; try { await deleteGame(id) } catch (e) { fail(e); return } set({ game: newDefaultGame('משחק חדש – הממשלה ה-38', randomSeed()), report: null, saveStatus: 'unsaved' }); await get().refreshSaves(); get().toast('success', 'הקריירה נמחקה') },
    async removeSave(id) { try { await deleteGame(id); await get().refreshSaves() } catch (e) { fail(e) } },
    async renameSave(id, name) {
      try { await renameGame(id, name); if (get().game.id === id) set({ game: { ...get().game, name } }); await get().refreshSaves() } catch (e) { fail(e) }
    },
    async startNew(name, kind = 'gov38') { const g = kind === 'blank' ? newGame(name ?? 'משחק חדש', randomSeed()) : newDefaultGame(name ?? 'משחק חדש – הממשלה ה-38', randomSeed()); set({ game: g, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', 'נפתח משחק חדש') },
    async startScenario(o) {
      const name = o.name?.trim() || (o.scenario === 'blank' ? 'בחירות 2026 – משחק חדש' : o.scenario === 'unity' ? 'ממשלת אחדות לאומית' : 'משחק חדש – הממשלה ה-38')
      const g = o.scenario === 'blank' ? newGame(name, randomSeed()) : newDefaultGame(name, randomSeed())
      if (o.scenario === 'blank') g.scenario = 'בחירות ריקות'
      if (o.scenario === 'unity') { try { applyPreset(g, 'unity'); formGovernmentDirect(g, { coalitionPartyIds: g.government.coalitionPartyIds, primeMinisterId: g.government.primeMinisterId }); g.scenario = 'ממשלת אחדות לאומית' } catch { /* keep the 38th government when the preset cannot be applied */ } }
      if (o.rosterMode && o.rosterMode !== 'real') applyRosterMode(g, o.rosterMode)
      if (o.consequential !== undefined) g.settings.simulateOverrides = o.consequential
      let g2 = g
      if (o.mode === 'career') g2 = applyAction(g, { type: 'CAREER61_START', name: o.characterName?.trim() || 'השחקן', opening: 'activist', background: 'activism', difficulty: 'normal' }).world
      if (o.mode === 'architect') g2 = applyAction(g, { type: 'ARCHITECT_ENTER' }).world
      Object.assign(g, g2)
      if (o.llm !== undefined) { const c = await loadNarrativeSettings(); await saveNarrativeSettings({ ...c, enabled: o.llm && !!c.apiKey }); if (o.llm && !c.apiKey) get().toast('info', 'שכבת הסיפור תופעל לאחר הזנת מפתח בהגדרות') }
      if (o.startDate && /^\d{4}-\d{2}-\d{2}$/.test(o.startDate)) g.currentDate = o.startDate
      if (o.difficulty) g.settings.difficulty = o.difficulty
      if (o.turnLength) g.settings.turnLength = o.turnLength
      if (o.autonomy && o.autonomy !== 'auto') for (const p of g.politicians) p.autonomy = o.autonomy
      set({ game: g, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', `נפתח עולם חדש: ${name}`)
    },
    async startCareer61(o) {
      try {
        const g = buildWorld(o.scenario ?? 'gov38', `קריירה – ${o.name.trim()}`, randomSeed())
        const w = applyAction(g, { type: 'CAREER61_START', ...o, name: o.name.trim() }).world
        past = []; future = []; labels = []
        set({ game: w, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', 'הקריירה התחילה. בהצלחה!'); return true
      } catch (e) { fail(e); return false }
    },
    async startWeekly(week) {
      try {
        const su = weeklySetup(week); const g = newDefaultGame(`אתגר ${week}`, su.seed)
        const parties = g.parties.filter(p => p.seats > 4 && p.kind !== 'faction').sort((a, b) => a.id.localeCompare(b.id))
        const partyId = su.opening === 'backbench' ? parties[su.partyPick % parties.length]?.id : undefined
        const w = applyAction(g, { type: 'CAREER61_START', name: 'המתמודד/ת', opening: su.opening, background: su.background, difficulty: su.difficulty, partyId, weekly: week }).world
        past = []; future = []; labels = []
        set({ game: w, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', `אתגר ${week} התחיל`); return true
      } catch (e) { fail(e); return false }
    },
    async saveAs(name) {
      try { const g = get().game; const id = `game-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; const copy = await copyGame(g, id, name.trim() || `${g.name} (עותק)`); rememberLast(id); set({ game: copy, saveStatus: 'saved' }); await get().refreshSaves(); get().toast('success', 'נשמר כעולם חדש ונפרד') } catch (e) { fail(e) }
    },
    async duplicate(id) {
      try { const src = id === get().game.id ? get().game : await loadGame(id); await copyGame(src, `game-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, `${src.name} (עותק)`); await get().refreshSaves(); get().toast('success', 'נוצר עותק עצמאי') } catch (e) { fail(e) }
    },
    async exportById(id) { try { return exportSave(id === get().game.id ? get().game : await loadGame(id), new Date().toISOString()) } catch (e) { fail(e); return null } },
    async backupNow(label, state) { try { const g = state ?? get().game; await copyGame(g, `${g.id}-backup-${label}`, `${g.name} (גיבוי: ${label})`); await get().refreshSaves() } catch (e) { fail(e) } },
    exportJson() { return exportSave(get().game, new Date().toISOString()) },
    async importJson(text) {
      try {
        let g = parseSaveFile(text)
        // an imported world must never overwrite an existing, different one
        if (await saveExists(g.id)) g = { ...g, id: `game-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: `${g.name} (יובא)` }
        set({ game: g, report: g.lastReport }); await get().saveNow(); get().toast('success', `יובא: ${g.name}`); return true
      } catch (e) { fail(e); return false }
    },
  }
})
// Playwright-only hook: inert unless a test sets `window.__IS_TEST__` before load (lets UI scripts seed career money / recognition)
if (typeof window !== 'undefined' && (window as unknown as { __IS_TEST__?: boolean }).__IS_TEST__) (window as unknown as { __game: typeof useGame }).__game = useGame
