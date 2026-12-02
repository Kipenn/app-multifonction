import { useNow } from '../lib/useNow';
import { useWorkout } from '../lib/workout/store';
import { clock } from '../lib/workout/format';
import type { RestTimer } from '../lib/workout/types';

/** Barre de repos qui se vide, avec −15 s / +15 s / Passer. */
export default function RestBar({ rest }: { rest: RestTimer }) {
  const now = useNow(250);
  const adjustRest = useWorkout((s) => s.adjustRest);
  const clearRest = useWorkout((s) => s.clearRest);
  const left = Math.max(0, (rest.endsAt - now) / 1000);
  const ratio = Math.min(1, left / rest.durationSec);

  return (
    <div className="rest-active" role="timer" aria-label={`Repos, ${clock(Math.ceil(left))} restantes`}>
      <div className="rest-bar">
        <div className="rest-fill" style={{ transform: `scaleX(${ratio})` }} />
        <span className="rest-time num">{clock(Math.ceil(left))}</span>
      </div>
      <div className="rest-ctrl">
        <button className="chip" onClick={() => adjustRest(-15)}>−15 s</button>
        <button className="chip" onClick={() => adjustRest(15)}>+15 s</button>
        <button className="chip" onClick={clearRest}>Passer</button>
      </div>
    </div>
  );
}
