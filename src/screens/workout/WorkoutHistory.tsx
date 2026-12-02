import { useState } from 'react';
import { useWorkout } from '../../lib/workout/store';
import { doneSets, volume } from '../../lib/workout/ops';
import { duration, kg, setLabel } from '../../lib/workout/format';

const longDate = (t: number) => {
  const s = new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function WorkoutHistory() {
  const history = useWorkout((s) => s.history);
  const deleteSession = useWorkout((s) => s.deleteSession);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="screen">
      <header className="screen-header"><h1>Historique</h1></header>

      {history.length === 0 && <p className="text-2 empty-hint">Les séances terminées s’affichent ici</p>}

      <div className="list">
        {history.map((s) => {
          const isOpen = open === s.id;
          return (
            <div key={s.id} className="card hist-card">
              <button className="hist-head" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen}>
                <div className="habit-name">{s.name}</div>
                <div className="habit-meta num">
                  <span>{longDate(s.startedAt)}</span>
                  <span>{duration((s.endedAt ?? s.startedAt) - s.startedAt)}</span>
                  <span>{doneSets(s.exercises)} séries</span>
                  <span>{kg(volume(s.exercises))} kg</span>
                </div>
              </button>

              {isOpen && (
                <div className="hist-detail">
                  {s.exercises.map((e) => {
                    let no = 0;
                    return (
                      <div key={e.id} className="hist-ex">
                        <div className="accent-text">{e.name}</div>
                        {e.sessionNote && <div className="text-3 small">{e.sessionNote}</div>}
                        <ol className="hist-sets num">
                          {e.sets.map((x) => {
                            if (x.type === 'normal') no += 1;
                            const tag = x.type === 'warmup' ? 'É' : x.type === 'drop' ? 'D' : no;
                            return (
                              <li key={x.id}>
                                <span className={x.type === 'warmup' ? 'accent-text' : 'text-3'}>{tag}</span>
                                {setLabel(x, e.kind === 'time')}
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    );
                  })}
                  <button className="link danger" onClick={() => { if (confirm('Supprimer cette séance de l’historique ?')) deleteSession(s.id); }}>
                    Supprimer cette séance
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
