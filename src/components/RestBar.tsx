import { useNow } from '../lib/useNow';
import { useWorkout } from '../lib/workout/store';
import { clock } from '../lib/workout/format';
import type { RestTimer } from '../lib/workout/types';

/**
 * Barre qui se vide. rest = repos (−15 s / +15 s / Passer) ;
 * work = série chronométrée en cours (Arrêter valide la durée tenue).
 */
export default function RestBar({ rest, variant = 'rest' }: { rest: RestTimer; variant?: 'rest' | 'work' }) {
  const now = useNow(250);
  const adjustRest = useWorkout((s) => s.adjustRest);
  const clearRest = useWorkout((s) => s.clearRest);
  const completeWork = useWorkout((s) => s.completeWork);
  const left = Math.max(0, (rest.endsAt - now) / 1000);
  const ratio = Math.min(1, left / rest.durationSec);
  const work = variant === 'work';

  return (
    <div className={`rest-active ${work ? 'work' : ''}`} role="timer" aria-label={`${work ? 'Effort' : 'Repos'}, ${clock(Math.ceil(left))} restantes`}>
      <div className="rest-bar">
        <div className="rest-fill" style={{ transform: `scaleX(${ratio})` }} />
        <span className="rest-time num">{work ? 'Tiens bon · ' : ''}{clock(Math.ceil(left))}</span>
      </div>
      <div className="rest-ctrl">
        {work ? (
          <button className="chip" onClick={() => completeWork(true)}>Arrêter et valider</button>
        ) : (
          <>
            <button className="chip" onClick={() => adjustRest(-15)}>−15 s</button>
            <button className="chip" onClick={() => adjustRest(15)}>+15 s</button>
            <button className="chip" onClick={clearRest}>Passer</button>
          </>
        )}
      </div>
    </div>
  );
}
