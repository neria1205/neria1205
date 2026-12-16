import { create } from 'zustand'
import type { ConsequenceReport, GameState, SaveMeta } from '../types'
import { GameError } from '../types'
import { newGame } from '../engine/init'
import { newDefaultGame } from '../engine/scenario38'
import { checkConsistency } from '../engine/coalition'
import { clone } from '../utils/misc'
import { deleteGame, lastId, listSaves, loadGame, rememberLast, renameGame, saveGame } from './persistence'
import { exportSave, parseSaveFile, SaveError } from '../engine/validate'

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
  init(): Promise<void>
  /** Commit a pure state→state function. On error the previous valid state is preserved. */
  act(fn: (s: GameState) => ActResult, opts?: { silent?: boolean }): boolean
  /** Commit an in-place edit applied to a cloned draft. */
  mutate(fn: (draft: GameState) => string | void, opts?: { silent?: boolean }): boolean
  toast(kind: Toast['kind'], text: string): void
  dismissToast(id: number): void
  setReport(r: ConsequenceReport | null): void
  saveNow(name?: string): Promise<boolean>
  refreshSaves(): Promise<void>
  loadSave(id: string): Promise<boolean>
  removeSave(id: string): Promise<void>
  renameSave(id: string, name: string): Promise<void>
  startNew(name?: string, kind?: 'gov38' | 'blank'): Promise<void>
  exportJson(): string
  importJson(text: string): Promise<boolean>
}

let toastId = 0
let timer: ReturnType<typeof setTimeout> | null = null

export const useGame = create<Store>((set, get) => {
  const scheduleAutosave = () => {
    set({ saveStatus: 'unsaved' })
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { void get().saveNow() }, 500)
  }
  const fail = (e: unknown) => {
    const msg = e instanceof GameError || e instanceof SaveError ? e.message : e instanceof Error ? `שגיאה: ${e.message}` : 'שגיאה לא ידועה'
    get().toast('error', msg)
  }
  return {
    game: newGame(), ready: false, saveStatus: 'unsaved', lastSavedAt: null, saves: [], toasts: [], report: null,
    async init() {
      try {
        const id = lastId()
        if (id) { const g = await loadGame(id); set({ game: g, saveStatus: 'saved', lastSavedAt: new Date().toISOString() }) }
        else if (localStorage.getItem('israel-start') !== 'blank') set({ game: newDefaultGame('משחק חדש – הממשלה ה-38') })
      } catch (e) { get().toast('error', `לא ניתן לטעון את השמירה האחרונה: ${e instanceof Error ? e.message : ''} – נפתח משחק חדש.`) }
      set({ ready: true }); void get().refreshSaves()
    },
    act(fn, opts) {
      try {
        const prev = get().game
        const r = fn(clone(prev))
        const problems = checkConsistency(r.state)
        if (problems.length) throw new GameError(`הפעולה בוטלה – חוסר עקביות: ${problems[0]}`, 'INCONSISTENT')
        set({ game: r.state, report: r.report !== undefined ? r.report : get().report })
        if (r.message && !opts?.silent) get().toast('success', r.message)
        scheduleAutosave(); return true
      } catch (e) { fail(e); return false }
    },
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
    async removeSave(id) { try { await deleteGame(id); await get().refreshSaves() } catch (e) { fail(e) } },
    async renameSave(id, name) {
      try { await renameGame(id, name); if (get().game.id === id) set({ game: { ...get().game, name } }); await get().refreshSaves() } catch (e) { fail(e) }
    },
    async startNew(name, kind = 'gov38') { const g = kind === 'blank' ? newGame(name ?? 'משחק חדש') : newDefaultGame(name ?? 'משחק חדש – הממשלה ה-38'); set({ game: g, report: null, saveStatus: 'unsaved' }); await get().saveNow(); get().toast('success', 'נפתח משחק חדש') },
    exportJson() { return exportSave(get().game) },
    async importJson(text) {
      try {
        const g = parseSaveFile(text)
        set({ game: g, report: g.lastReport }); await get().saveNow(); get().toast('success', `יובא: ${g.name}`); return true
      } catch (e) { fail(e); return false }
    },
  }
})
