import { create } from 'zustand';
import {
  ACTIONS,
  type Command,
  type CoalitionParty,
  type GameState,
  type Id,
  type PlayerConfig,
  type SavePayload,
  type StepResult,
  createGame,
  replay,
  step,
  BALANCE,
  legalActions,
} from '@ipg/engine';
import { content } from '@ipg/content';
import { AUTO_SLOTS, MANUAL_SLOTS, writeSlot, readSlot, exportFile, importText } from './persist';

export type Screen = 'start' | 'create' | 'game' | 'summary' | 'explore' | 'coalition';
export type Tab = 'dashboard' | 'actions' | 'people' | 'knesset' | 'more';
export type MoreTab = 'polls' | 'news' | 'settings';
export interface Settings {
  theme: 'dark' | 'light';
  textSize: 'small' | 'medium' | 'large';
  motion: 'fast' | 'slow' | 'off';
  routine: 'none' | 'branch_activity' | 'rest';
  dev: boolean;
}
export interface Snapshot {
  tu: number;
  energy: number;
  money: number;
  funds: number;
  pc: number;
  recruited: number;
  activists: number;
  recognition: number;
  week: number;
}
export interface WeeklyReport {
  before: Snapshot;
  after: Snapshot;
  events: StepResult['events'];
  weeks: number;
}

interface Store {
  screen: Screen;
  tab: Tab;
  moreTab: MoreTab;
  state: GameState | null;
  config: PlayerConfig | null;
  commands: Command[];
  settings: Settings;
  report: WeeklyReport | null;
  actionResult: { summaryHe: string; tier?: string; chance?: number; actionId: string } | null;
  errorText: string | null;
  selectedChar: Id | null;
  night: 'primaries' | 'election' | null;
  skipNote: string | null;
  actionPreset: { actionId: string; targetId?: string } | null;
  coalitionParties: CoalitionParty[] | null;
  openCoalition: (p: CoalitionParty[]) => void;
  go: (s: Screen) => void;
  setTab: (t: Tab) => void;
  setMore: (t: MoreTab) => void;
  selectChar: (id: Id | null) => void;
  clearError: () => void;
  newGame: (cfg: PlayerConfig) => void;
  dispatch: (cmd: Command) => StepResult | undefined;
  endWeek: () => void;
  skip: () => void;
  closeReport: () => void;
  closeNight: () => void;
  clearActionResult: () => void;
  setSettings: (p: Partial<Settings>) => void;
  saveManual: (n: number) => Promise<void>;
  loadSlot: (slot: string) => Promise<boolean>;
  importFromText: (t: string) => Promise<boolean>;
  doExport: () => void;
  rewind: (commandCount: number) => void;
  preset: (actionId: string, targetId?: string) => void;
}

const snap = (s: GameState): Snapshot => {
  const p = s.characters[s.playerId]!;
  const rec = Object.values(p.publicImage.recognition);
  return {
    tu: p.resources.tu,
    energy: p.resources.energy,
    money: p.resources.money,
    funds: p.resources.campaignFunds,
    pc: p.resources.politicalCapital,
    recruited: p.resources.recruitedMembers,
    activists: p.resources.activists,
    recognition: rec.reduce((a, b) => a + b, 0) / rec.length,
    week: s.clock.week,
  };
};

function loadSettings(): Settings {
  const d: Settings = {
    theme: 'dark',
    textSize: 'medium',
    motion: 'fast',
    routine: 'branch_activity',
    dev: false,
  };
  try {
    return {
      ...d,
      ...(JSON.parse(localStorage.getItem('ipg.settings') ?? '{}') as Partial<Settings>),
    };
  } catch {
    return d;
  }
}

let autoIdx = 0;
function autosave(get: () => Store): void {
  const { state, config, commands } = get();
  if (!state || !config) return;
  void writeSlot(AUTO_SLOTS[autoIdx++ % AUTO_SLOTS.length]!, { state, config, commands });
}

export const useStore = create<Store>((set, get) => ({
  screen: 'start',
  tab: 'dashboard',
  moreTab: 'polls',
  state: null,
  config: null,
  commands: [],
  settings: loadSettings(),
  report: null,
  actionResult: null,
  errorText: null,
  selectedChar: null,
  night: null,
  skipNote: null,
  actionPreset: null,
  coalitionParties: null,
  openCoalition: (coalitionParties) => set({ coalitionParties, screen: 'coalition' }),
  go: (screen) => set({ screen }),
  setTab: (tab) => set({ tab, selectedChar: null }),
  setMore: (moreTab) => set({ moreTab }),
  selectChar: (selectedChar) => set({ selectedChar }),
  clearError: () => set({ errorText: null }),
  clearActionResult: () => set({ actionResult: null }),
  preset: (actionId, targetId) =>
    set({
      actionPreset: { actionId, ...(targetId ? { targetId } : {}) },
      tab: 'actions',
      selectedChar: null,
    }),
  newGame: (base) => {
    const cfg = { ...base, createdAt: new Date().toISOString() };
    set({
      state: createGame(cfg),
      config: cfg,
      commands: [],
      screen: 'game',
      tab: 'dashboard',
      report: null,
      night: null,
      errorText: null,
    });
  },
  dispatch: (cmd) => {
    const s = get().state;
    if (!s) return undefined;
    const r = step(s, cmd);
    if (r.errors.length) {
      set({ errorText: r.errors[0]!.reasonHe });
      return r;
    }
    const cmds = [...get().commands, cmd];
    const outcome = r.events.find((e) => e.payload['actionId'] && e.type !== 'action_cost');
    set({
      state: r.state,
      commands: cmds,
      errorText: null,
      ...(cmd.type === 'PLAYER_ACTION' && outcome
        ? {
            actionResult: {
              summaryHe: String(outcome.payload['summaryHe'] ?? ''),
              actionId: String(outcome.payload['actionId']),
              ...(outcome.payload['tier'] ? { tier: String(outcome.payload['tier']) } : {}),
              ...(typeof outcome.payload['chance'] === 'number'
                ? { chance: outcome.payload['chance'] as number }
                : {}),
            },
          }
        : {}),
    });
    return r;
  },
  endWeek: () => {
    const s = get().state;
    if (!s) return;
    const before = snap(s);
    const r = get().dispatch({ type: 'END_WEEK' });
    if (!r || r.errors.length) return;
    const after = r.state;
    const night = r.events.some((e) => e.type === 'election_result')
      ? 'election'
      : r.events.some(
            (e) =>
              e.type === 'primaries_result' &&
              e.payload['partyId'] === after.characters[after.playerId]?.partyId,
          )
        ? 'primaries'
        : null;
    set({
      report: {
        before,
        after: snap(after),
        events: r.events.filter((e) => e.visibility !== 'hidden'),
        weeks: 1,
      },
      night,
    });
    autosave(get);
    if (after.done) set({ screen: 'game' });
  },
  skip: () => {
    const start = get().state;
    if (!start) return;
    const before = snap(start);
    let s = start;
    let cmds = get().commands;
    let events: StepResult['events'] = [];
    const routine = get().settings.routine;
    let reason = 'limit';
    const nextMilestone = (st: GameState): boolean => {
      const w = st.clock.week + 1;
      return (
        w === BALANCE.centralCommitteeWeek ||
        w === BALANCE.branchChairWeek ||
        Object.values(st.clock.primariesWeek).includes(w) ||
        w >= st.clock.electionWeek
      );
    };
    for (let i = 0; i < 60; i++) {
      if (Object.keys(s.pendingDecisions).length) {
        reason = 'decision';
        break;
      }
      if (s.done) {
        reason = 'election';
        break;
      }
      if (routine !== 'none') {
        const legal = legalActions(s).find((a) => a.actionId === routine);
        if (legal) {
          const r = step(s, {
            type: 'PLAYER_ACTION',
            actionId: legal.actionId,
            params: legal.params,
          });
          if (!r.errors.length) {
            s = r.state;
            cmds = [
              ...cmds,
              { type: 'PLAYER_ACTION', actionId: legal.actionId, params: legal.params },
            ];
          }
        }
      }
      const r = step(s, { type: 'END_WEEK' });
      if (r.errors.length) {
        reason = 'error';
        break;
      }
      s = r.state;
      cmds = [...cmds, { type: 'END_WEEK' }];
      events = events.concat(r.events.filter((e) => e.visibility !== 'hidden'));
      if (
        r.events.some(
          (e) =>
            e.type === 'election_result' ||
            (e.type === 'primaries_result' &&
              e.payload['partyId'] === s.characters[s.playerId]?.partyId),
        )
      ) {
        reason = 'election';
        break;
      }
      if (s.characters[s.playerId]!.resources.energy < BALANCE.energy.low) {
        reason = 'energy';
        break;
      }
      if (Object.keys(s.pendingDecisions).length) {
        reason = 'decision';
        break;
      }
      if (nextMilestone(s)) {
        reason = 'milestone';
        break;
      }
    }
    const night = events.some((e) => e.type === 'election_result')
      ? 'election'
      : events.some(
            (e) =>
              e.type === 'primaries_result' &&
              e.payload['partyId'] === s.characters[s.playerId]?.partyId,
          )
        ? 'primaries'
        : null;
    set({
      state: s,
      commands: cmds,
      report: { before, after: snap(s), events, weeks: s.clock.week - before.week },
      night,
      skipNote: reason,
    });
    autosave(get);
  },
  closeReport: () => set({ report: null }),
  closeNight: () =>
    set((st) => ({ night: null, ...(st.state?.done ? { screen: 'summary' as const } : {}) })),
  setSettings: (p) => {
    const settings = { ...get().settings, ...p };
    try {
      localStorage.setItem('ipg.settings', JSON.stringify(settings));
    } catch {
      /* ignore */
    }
    set({ settings });
  },
  saveManual: async (n) => {
    const { state, config, commands } = get();
    if (state && config) await writeSlot(MANUAL_SLOTS[n]!, { state, config, commands });
  },
  loadSlot: async (slot) => {
    try {
      const p = await readSlot(slot);
      if (!p) return false;
      set({
        state: p.state,
        config: p.config,
        commands: p.commands,
        screen: p.state.done ? 'summary' : 'game',
        tab: 'dashboard',
        report: null,
        night: null,
        errorText: null,
      });
      return true;
    } catch (e) {
      set({ errorText: (e as { reasonHe?: string }).reasonHe ?? String(e) });
      return false;
    }
  },
  importFromText: async (text) => {
    try {
      const p: SavePayload = await importText(text);
      set({
        state: p.state,
        config: p.config,
        commands: p.commands,
        screen: 'game',
        tab: 'dashboard',
        report: null,
        night: null,
        errorText: null,
      });
      return true;
    } catch (e) {
      set({ errorText: (e as { reasonHe?: string }).reasonHe ?? String(e) });
      return false;
    }
  },
  rewind: (n) => {
    const { config, commands } = get();
    if (!config) return;
    const kept = commands.slice(0, n);
    set({
      state: replay(config, kept),
      commands: kept,
      report: null,
      night: null,
      actionResult: null,
      errorText: null,
      screen: 'game',
    });
  },
  doExport: () => {
    const { state, config, commands } = get();
    if (state && config) exportFile({ state, config, commands });
  },
}));

export { ACTIONS, content };
