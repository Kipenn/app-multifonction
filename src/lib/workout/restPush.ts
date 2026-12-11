/**
 * Notification système à la fin du repos et des séries chronométrées,
 * même téléphone verrouillé : la page ne peut pas sonner en veille, c'est donc
 * le service de rappels qui envoie une notification à l'heure exacte.
 *
 * À chaque changement de chrono, on envoie au service la liste complète
 * des minuteurs à venir (liste vide = tout annuler).
 */
import { currentSubscription, deviceId, post, pushSupported } from '../push';
import { useWorkout } from './store';
import { isNative } from '../native/platform';
import { restsAfter } from './ops';
import { clock, setLabel } from './format';
import type { Session, WExercise } from './types';

const TAG = 'workout-timer';

interface Timer { at: number; title: string; body?: string; tag: string }

/** Prochaine série à faire, pour le texte de la notification */
function nextSet(active: Session | null, exerciseId: string, setId: string): string {
  if (!active) return '';
  const list = active.exercises;
  const i = list.findIndex((e) => e.id === exerciseId);
  if (i < 0) return '';
  const e = list[i];
  const after = e.sets.slice(e.sets.findIndex((x) => x.id === setId) + 1).find((x) => !x.done);
  if (after) return `À toi : ${e.name} · ${setLabel(after, e.kind === 'time')}`;
  const next: WExercise | undefined = list.slice(i + 1).find((x) => x.sets.some((y) => !y.done));
  return next ? `Exercice suivant : ${next.name}` : 'Dernière série faite, bravo';
}

export function timersFor(s: ReturnType<typeof useWorkout.getState>): Timer[] {
  const out: Timer[] = [];
  if (s.work) {
    const e = s.active?.exercises.find((x) => x.id === s.work!.exerciseId);
    const rests = e ? restsAfter(e, s.work.setId) : false;
    out.push({
      at: s.work.endsAt,
      title: 'Série terminée',
      body: e ? `${e.name}${rests ? ` · repos ${clock(e.restSec)}` : ''}` : undefined,
      tag: TAG,
    });
    if (e && rests) {
      out.push({ at: s.work.endsAt + e.restSec * 1000, title: 'Repos terminé', body: nextSet(s.active, e.id, s.work.setId), tag: TAG });
    }
  } else if (s.rest) {
    out.push({ at: s.rest.endsAt, title: 'Repos terminé', body: nextSet(s.active, s.rest.exerciseId, s.rest.setId), tag: TAG });
  }
  return out.filter((t) => t.at > Date.now() + 1000);
}

export function startRestPush(): void {
  if (isNative || !pushSupported()) return;
  let last = '[]';
  let timer: ReturnType<typeof setTimeout> | undefined;

  const send = async (timers: Timer[]) => {
    if (!(await currentSubscription())) return;
    // En cas d'échec, nouvel essai au prochain changement
    await post('/timers', { deviceId: deviceId(), timers }).catch(() => { last = ''; });
  };

  useWorkout.subscribe((s, prev) => {
    if (s.rest === prev.rest && s.work === prev.work) return;
    const timers = timersFor(s);
    const key = JSON.stringify(timers.map((t) => t.at));
    if (key === last) return;
    last = key;
    clearTimeout(timer);
    timer = setTimeout(() => void send(timers), 300);
  });
}
