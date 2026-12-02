import { registerSW } from 'virtual:pwa-register';
import { EMBEDDED } from './env';

export type PwaStatus = 'unsupported' | 'registering' | 'offline-ready' | 'error';
type Listener = (s: PwaStatus) => void;

let status: PwaStatus = !EMBEDDED && 'serviceWorker' in navigator ? 'registering' : 'unsupported';
const listeners = new Set<Listener>();

export function getPwaStatus() {
  return status;
}
export function onPwaStatus(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
function set(s: PwaStatus) {
  status = s;
  listeners.forEach((l) => l(s));
}

export function registerServiceWorker() {
  if (EMBEDDED || !('serviceWorker' in navigator) || import.meta.env.DEV) return;
  registerSW({
    immediate: true,
    onOfflineReady: () => set('offline-ready'),
    onRegisteredSW: (_url, reg) => {
      if (reg?.active) set('offline-ready');
    },
    onRegisterError: () => set('error'),
  });
}

/** Captured install prompt (Chromium/Android). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let deferred: BeforeInstallPromptEvent | null = null;
const installListeners = new Set<(can: boolean) => void>();
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as BeforeInstallPromptEvent;
  installListeners.forEach((l) => l(true));
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  installListeners.forEach((l) => l(false));
});
export function canInstall() {
  return deferred !== null;
}
export function onInstallAvailability(l: (can: boolean) => void) {
  installListeners.add(l);
  return () => installListeners.delete(l);
}
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const choice = await deferred.userChoice;
  deferred = null;
  installListeners.forEach((l) => l(false));
  return choice.outcome === 'accepted';
}
export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}
