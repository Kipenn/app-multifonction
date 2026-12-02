import { Fragment, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Ellipsis, Minus, Plus, Trash2 } from 'lucide-react';
import NumInput from './NumInput';
import RestBar from './RestBar';
import { addSet, patchSet, rankInType, removeSet } from '../lib/workout/ops';
import { clock, setLabel } from '../lib/workout/format';
import type { RestTimer, WExercise } from '../lib/workout/types';

export const NAMES_LIST_ID = 'exercise-names';

interface Props {
  exercise: WExercise;
  /** session = on coche les séries ; template = on règle le modèle */
  mode: 'session' | 'template';
  isFirst: boolean;
  isLast: boolean;
  onChange: (fn: (e: WExercise) => WExercise) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
  /** Dernière exécution du même exercice (colonne Précédent) */
  previous?: WExercise;
  onToggle?: (setId: string) => void;
  rest?: RestTimer | null;
}

export default function ExerciseCard(p: Props) {
  const { exercise: ex, mode, onChange } = p;
  const session = mode === 'session';
  const [menu, setMenu] = useState(false);
  const [openSet, setOpenSet] = useState<string | null>(null);

  let normalNo = 0;

  const prevFor = (setId: string) => {
    if (!p.previous) return undefined;
    const s = ex.sets.find((x) => x.id === setId)!;
    return p.previous.sets.filter((x) => x.type === s.type)[rankInType(ex, setId)];
  };

  return (
    <section className="card ex-card">
      <header className="ex-head">
        {session ? (
          <h2 className="ex-name">{ex.name}</h2>
        ) : (
          <input
            className="ex-name-input"
            value={ex.name}
            list={NAMES_LIST_ID}
            placeholder="Nom de l’exercice"
            aria-label="Nom de l’exercice"
            onChange={(e) => onChange((x) => ({ ...x, name: e.target.value }))}
          />
        )}
        <button className={`icon-btn ${menu ? 'on' : ''}`} onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Options de l’exercice">
          <Ellipsis size={18} strokeWidth={1.5} />
        </button>
      </header>

      {menu && (
        <div className="ex-menu">
          <div className="ex-menu-rest">
            <span className="text-2">Repos</span>
            <div className="stepper">
              <button onClick={() => onChange((x) => ({ ...x, restSec: Math.max(0, x.restSec - 15) }))} disabled={ex.restSec <= 0} aria-label="Moins 15 secondes">
                <Minus size={16} strokeWidth={1.5} />
              </button>
              <span className="stepper-val num">{ex.restSec ? clock(ex.restSec) : 'Aucun'}</span>
              <button onClick={() => onChange((x) => ({ ...x, restSec: x.restSec + 15 }))} aria-label="Plus 15 secondes">
                <Plus size={16} strokeWidth={1.5} />
              </button>
            </div>
          </div>
          <div className="ex-menu-actions">
            <button className="chip" disabled={p.isFirst} onClick={() => p.onMove(-1)}><ArrowUp size={16} strokeWidth={1.5} /> Monter</button>
            <button className="chip" disabled={p.isLast} onClick={() => p.onMove(1)}><ArrowDown size={16} strokeWidth={1.5} /> Descendre</button>
            <button className="chip chip-missed" onClick={() => { if (confirm(`Retirer « ${ex.name || 'cet exercice'} » ?`)) p.onRemove(); }}>
              <Trash2 size={16} strokeWidth={1.5} /> Retirer
            </button>
          </div>
        </div>
      )}

      {session ? (
        ex.note && <p className="ex-note">{ex.note}</p>
      ) : (
        <textarea
          className="ex-note-input"
          rows={1}
          value={ex.note ?? ''}
          placeholder="Consigne (facultatif)"
          onChange={(e) => onChange((x) => ({ ...x, note: e.target.value || undefined }))}
        />
      )}

      {session && (
        <input
          className="ex-session-note"
          value={ex.sessionNote ?? ''}
          placeholder="Note pour cette séance"
          aria-label="Note pour cette séance"
          onChange={(e) => onChange((x) => ({ ...x, sessionNote: e.target.value || undefined }))}
        />
      )}

      <div className={`set-grid ${session ? '' : 'tpl'}`}>
        <div className="set-head">
          <span>Série</span>
          {session && <span>Précédent</span>}
          <span>Kg</span>
          <span>Reps</span>
          {session && <span aria-label="Validée"><Check size={14} strokeWidth={2} /></span>}
        </div>

        {ex.sets.map((s, i) => {
          const warm = s.type === 'warmup';
          if (!warm) normalNo += 1;
          const prev = session ? prevFor(s.id) : undefined;
          const restHere = session && p.rest?.exerciseId === ex.id && p.rest.setId === s.id;
          const isLastSet = i === ex.sets.length - 1;
          return (
            <Fragment key={s.id}>
              <div className={`set-row ${s.done ? 'done' : ''}`}>
                <button
                  className={`set-no num ${warm ? 'warm' : ''}`}
                  onClick={() => setOpenSet(openSet === s.id ? null : s.id)}
                  aria-label={warm ? 'Série d’échauffement, options' : `Série ${normalNo}, options`}
                >
                  {warm ? 'É' : normalNo}
                </button>
                {session && (
                  <button
                    className="set-prev num"
                    disabled={!prev || s.done}
                    onClick={() => prev && onChange((x) => patchSet(x, s.id, { kg: prev.kg, reps: prev.reps }))}
                    aria-label={prev ? `Reprendre ${setLabel(prev.kg, prev.reps)}` : 'Pas de séance précédente'}
                  >
                    {prev ? setLabel(prev.kg, prev.reps) : '—'}
                  </button>
                )}
                <NumInput
                  decimal
                  label="Charge en kg"
                  value={s.kg}
                  placeholder={prev ? String(prev.kg).replace('.', ',') : '0'}
                  onChange={(v) => onChange((x) => patchSet(x, s.id, { kg: v }))}
                />
                <NumInput
                  label="Répétitions"
                  value={s.reps}
                  placeholder={prev ? String(prev.reps) : '0'}
                  onChange={(v) => onChange((x) => patchSet(x, s.id, { reps: v }))}
                />
                {session && (
                  <button
                    className={`case set-check ${s.done ? 'on' : ''}`}
                    onClick={() => {
                      // Série vide : reprendre la valeur précédente avant de valider
                      if (!s.done && prev && !s.kg && !s.reps) onChange((x) => patchSet(x, s.id, { kg: prev.kg, reps: prev.reps }));
                      p.onToggle?.(s.id);
                    }}
                    aria-pressed={s.done}
                    aria-label="Valider la série"
                  >
                    <Check size={20} strokeWidth={2} />
                  </button>
                )}
              </div>

              {openSet === s.id && (
                <div className="set-menu">
                  <button className={`chip ${warm ? 'chip-sel' : ''}`} onClick={() => { onChange((x) => patchSet(x, s.id, { type: 'warmup' })); setOpenSet(null); }}>Échauffement</button>
                  <button className={`chip ${!warm ? 'chip-sel' : ''}`} onClick={() => { onChange((x) => patchSet(x, s.id, { type: 'normal' })); setOpenSet(null); }}>Normale</button>
                  <button className="chip chip-missed" onClick={() => { onChange((x) => removeSet(x, s.id)); setOpenSet(null); }}>
                    <Trash2 size={16} strokeWidth={1.5} /> Supprimer
                  </button>
                </div>
              )}

              {restHere && p.rest ? (
                <RestBar rest={p.rest} />
              ) : (
                session && ex.restSec > 0 && !isLastSet && <div className="rest-line num"><span>{clock(ex.restSec)}</span></div>
              )}
            </Fragment>
          );
        })}
      </div>

      <button className="btn add-set" onClick={() => onChange(addSet)}>
        <Plus size={16} strokeWidth={1.5} /> Ajouter une série
      </button>
    </section>
  );
}
