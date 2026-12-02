import { useEffect } from 'react';
import { useWorkout } from './store';
import { restOver } from './alert';

/**
 * Surveille la fin du repos et des séries chronométrées quel que soit l'onglet affiché.
 * Au retour d'arrière-plan bien après la fin, pas de bip tardif : on efface seulement.
 */
export function useRestAlarm() {
  const endsAt = useWorkout((s) => s.rest?.endsAt);
  const clearRest = useWorkout((s) => s.clearRest);

  useEffect(() => {
    if (!endsAt) return;
    const fire = () => {
      if (Date.now() - endsAt < 5000) restOver();
      clearRest();
    };
    const t = setTimeout(fire, Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(t);
  }, [endsAt, clearRest]);

  // Fin d'une série chronométrée (gainage…) : bip, série validée, repos lancé
  const workEnds = useWorkout((s) => s.work?.endsAt);
  const completeWork = useWorkout((s) => s.completeWork);
  useEffect(() => {
    if (!workEnds) return;
    const t = setTimeout(() => {
      if (Date.now() - workEnds < 5000) restOver();
      completeWork();
    }, Math.max(0, workEnds - Date.now()));
    return () => clearTimeout(t);
  }, [workEnds, completeWork]);
}
