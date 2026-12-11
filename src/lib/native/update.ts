/**
 * Mises à jour de l'application Android : chaque version est publiée sur GitHub
 * (Releases, étiquette android-<numéro>). L'app compare son numéro au dernier publié.
 */
import { useEffect, useState } from 'react';
import { isNative } from './platform';

const REPO = 'Kipenn/app-multifonction';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/multi.apk`;
/** Numéro de cette version (0 hors de l'app Android) */
export const APP_VERSION = Number(__APP_VERSION__) || 0;

let checked: Promise<number> | null = null;

/** Numéro de la dernière version publiée (0 si inconnu) */
function latest(): Promise<number> {
  checked ??= fetch(`https://api.github.com/repos/${REPO}/releases/latest`)
    .then((r) => (r.ok ? r.json() : null))
    .then((r: { tag_name?: string } | null) => Number(r?.tag_name?.replace('android-', '')) || 0)
    .catch(() => 0);
  return checked;
}

/** Numéro de la nouvelle version disponible, ou null */
export function useAppUpdate(): number | null {
  const [next, setNext] = useState<number | null>(null);
  useEffect(() => {
    if (!isNative || !APP_VERSION) return;
    latest().then((v) => v > APP_VERSION && setNext(v));
  }, []);
  return next;
}
