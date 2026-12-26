import { create } from 'zustand'
import { go } from '../utils/useRoute'
/** Which character the chat page shows. UI-only; not part of the game state. */
export const useChatSel = create<{ id: string | null; set(id: string | null): void }>(set => ({ id: null, set: id => set({ id }) }))
export function openChat(id: string) { useChatSel.getState().set(id); go('chat') }
