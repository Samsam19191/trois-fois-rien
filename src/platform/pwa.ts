import { useEffect, useState } from 'preact/hooks';

let waiting: ServiceWorker | null = null;
let accepted = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/**
 * True for a new version waiting behind an older one, false for the very first install. Looking at the page's
 * controller instead is not enough: a busy phone can report "installed" after the first version has taken control.
 */
export function isUpdate(reg: Pick<ServiceWorkerRegistration, 'active'>, sw: ServiceWorker): boolean {
  return sw.state === 'installed' && !!reg.active && reg.active !== sw;
}

function watchInstalling(reg: ServiceWorkerRegistration, sw: ServiceWorker | null) {
  if (!sw) return;
  const check = () => {
    if (isUpdate(reg, sw)) {
      waiting = sw;
      emit();
    }
  };
  sw.addEventListener('statechange', check);
  check();
}

function track(reg: ServiceWorkerRegistration) {
  // An update may already be waiting, or installing, by the time registration resolves.
  watchInstalling(reg, reg.waiting);
  watchInstalling(reg, reg.installing);
  reg.addEventListener('updatefound', () => watchInstalling(reg, reg.installing));
}

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // Only reload when the player asked for it: never in the middle of a game.
    if (!accepted) return;
    accepted = false;
    window.location.reload();
  });
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
    .then((reg) => {
      track(reg);
      // Look for a new version whenever the app comes back to the foreground.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') void reg.update().catch(() => undefined);
      });
    })
    .catch(() => undefined);
}

export function applyUpdate(): void {
  if (!waiting) return;
  if (waiting.state !== 'installed') {
    // Another tab already switched to it, so control won't change again: just load it.
    window.location.reload();
    return;
  }
  accepted = true;
  waiting.postMessage('skipWaiting');
}

export function useUpdateAvailable(): boolean {
  const [, setN] = useState(0);
  useEffect(() => {
    const l = () => setN((n) => n + 1);
    listeners.add(l);
    // The update may have been found between the first render and this effect, with nobody listening yet.
    if (waiting) l();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return waiting !== null;
}
