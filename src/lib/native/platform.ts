import { Capacitor } from '@capacitor/core';

/** Vrai dans l'application Android (Capacitor), faux dans le navigateur et la PWA */
export const isNative = Capacitor.isNativePlatform();

/** Ouvre un écran de l'app (même chemin que le clic sur une notification web) */
export function openView(view: string) {
  window.dispatchEvent(new CustomEvent('multi-open', { detail: view }));
}
