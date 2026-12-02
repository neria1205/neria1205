import { createContext, useContext } from 'react';
import type { AppData } from '../types';
import type { Outcome } from '../engine/actions';
import type { StorageService } from '../storage/storage';
import type { SoundKind } from '../lib/sound';

export type ToastKind = 'info' | 'xp' | 'success' | 'error';
export interface Toast {
  id: number;
  text: string;
  kind: ToastKind;
}

export type Updater = (data: AppData, now: Date) => AppData | Outcome;

export interface AppContextValue {
  data: AppData;
  readOnly: boolean;
  /** Applies a pure transition and persists immediately. Returns the outcome. */
  apply: (fn: Updater) => Outcome;
  /** Replaces all data (restore/reset). */
  replaceData: (data: AppData) => void;
  toast: (text: string, kind?: ToastKind) => void;
  sound: (kind: SoundKind) => void;
  storage: StorageService;
  /** Messages produced when loading saved data (repairs etc.). */
  loadMessages: string[];
  dismissLoadMessages: () => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const v = useContext(AppContext);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
