const NBSP = '\u00a0';

/** 82.5 -> « 82,5 » */
export const kg = (v: number) => v.toLocaleString('fr-FR', { maximumFractionDigits: 2 }).replace(/\s/g, NBSP);

/** 125 -> « 2:05 » */
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};

/** Durée lisible : « 1 h 05 », « 48 min » */
export const duration = (ms: number) => {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min}${NBSP}min`;
  return `${Math.floor(min / 60)}${NBSP}h${NBSP}${String(min % 60).padStart(2, '0')}`;
};

/** « 80 kg × 5 », « 1:00 », « 10 kg · 0:45 » selon le type d'exercice */
export const setLabel = (s: { kg: number; reps: number; sec?: number }, timed = false) => {
  if (!timed) return `${kg(s.kg)}${NBSP}kg × ${s.reps}`;
  const t = clock(s.sec ?? 0);
  return s.kg ? `${kg(s.kg)}${NBSP}kg · ${t}` : t;
};
