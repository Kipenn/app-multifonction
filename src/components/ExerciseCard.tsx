import { Fragment, useState } from 'react';
import { ArrowDown, ArrowUp, Check, Ellipsis, Minus, Play, Plus, Square, Trash2 } from 'lucide-react';
import NumInput from './NumInput';
import DurationInput from './DurationInput';
import RestBar from './RestBar';
import { useWorkout } from '../lib/workout/store';
import { addSet, DEFAULT_HOLD, isTimed, patchSet, rankInType, removeSet } from '../lib/workout/ops';
import { clock, setLabel } from '../lib/workout/format';
import type { ExerciseKind, RestTimer, SetType, WExercise, WSet } from '../lib/workout/types';

const TYPE_LABEL: Record<SetType, string> = { warmup: 'Échauffement', normal: 'Normale', drop: 'Dégressive' };

/** Passe un exercice en reps ou en durée, en donnant une durée par défaut aux séries */
const setKind = (e: WExercise, kind: ExerciseKind): WExercise => ({
  ...e,
  kind,
  sets: kind === 'time' ? e.sets.map((x) => ({ ...x, sec: x.sec || DEFAULT_HOLD })) : e.sets,
});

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
  /** Série chronométrée en cours */
  work?: RestTimer | null;
  onStartWork?: (setId: string) => void;
}

export default function ExerciseCard(p: Props) {
  const { exercise: ex, mode, onChange } = p;
  const session = mode === 'session';
  const [menu, setMenu] = useState(false);
  const [openSet, setOpenSet] = useState<string | null>(null);

  const timed = isTimed(ex);
  let normalNo = 0;

  const copyPrev = (s: WSet, prev?: WSet) =>
    prev && onChange((x) => patchSet(x, s.id, timed ? { kg: prev.kg, sec: prev.sec } : { kg: prev.kg, reps: prev.reps }));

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
            <span className="text-2">Mesure</span>
            <div className="segmented small">
              <button className={!timed ? 'sel' : ''} onClick={() => onChange((x) => setKind(x, 'reps'))}>Reps</button>
              <button className={timed ? 'sel' : ''} onClick={() => onChange((x) => setKind(x, 'time'))}>Durée</button>
            </div>
          </div>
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
          <span>{timed ? 'Durée' : 'Reps'}</span>
          {session && <span aria-label="Validée"><Check size={14} strokeWidth={2} /></span>}
        </div>

        {ex.sets.map((s, i) => {
          const warm = s.type === 'warmup';
          const drop = s.type === 'drop';
          if (s.type === 'normal') normalNo += 1;
          const prev = session ? prevFor(s.id) : undefined;
          const restHere = session && p.rest?.exerciseId === ex.id && p.rest.setId === s.id;
          const workHere = session && p.work?.exerciseId === ex.id && p.work.setId === s.id;
          const next = ex.sets[i + 1];
          const label = warm ? 'É' : drop ? 'D' : normalNo;
          return (
            <Fragment key={s.id}>
              <div className={`set-row ${s.done ? 'done' : ''} ${workHere ? 'running' : ''}`}>
                <button
                  className={`set-no num ${s.type}`}
                  onClick={() => setOpenSet(openSet === s.id ? null : s.id)}
                  aria-label={warm ? 'Série d’échauffement, options' : drop ? 'Série dégressive, options' : `Série ${normalNo}, options`}
                >
                  {label}
                </button>
                {session && (
                  <button
                    className="set-prev num"
                    disabled={!prev || s.done}
                    onClick={() => copyPrev(s, prev)}
                    aria-label={prev ? `Reprendre ${setLabel(prev, timed)}` : 'Pas de séance précédente'}
                  >
                    {prev ? setLabel(prev, timed) : '—'}
                  </button>
                )}
                <NumInput
                  decimal
                  label="Charge en kg"
                  value={s.kg}
                  placeholder={prev ? String(prev.kg).replace('.', ',') : '0'}
                  onChange={(v) => onChange((x) => patchSet(x, s.id, { kg: v }))}
                />
                {timed ? (
                  <DurationInput
                    label="Durée"
                    value={s.sec ?? 0}
                    placeholder={prev?.sec ? clock(prev.sec) : '0:00'}
                    onChange={(v) => onChange((x) => patchSet(x, s.id, { sec: v }))}
                  />
                ) : (
                  <NumInput
                    label="Répétitions"
                    value={s.reps}
                    placeholder={prev ? String(prev.reps) : '0'}
                    onChange={(v) => onChange((x) => patchSet(x, s.id, { reps: v }))}
                  />
                )}
                {session && (timed && !s.done ? (
                  <button
                    className={`case set-check ${workHere ? 'running' : ''}`}
                    disabled={!workHere && !s.sec && !prev?.sec}
                    onClick={() => {
                      if (workHere) { useWorkout.getState().completeWork(true); return; }
                      if (!s.sec && prev?.sec) copyPrev(s, prev);
                      p.onStartWork?.(s.id);
                    }}
                    aria-label={workHere ? 'Arrêter et valider' : 'Lancer le chrono'}
                  >
                    {workHere ? <Square size={16} strokeWidth={2} /> : <Play size={18} strokeWidth={2} />}
                  </button>
                ) : (
                  <button
                    className={`case set-check ${s.done ? 'on' : ''}`}
                    onClick={() => {
                      // Série vide : reprendre la valeur précédente avant de valider
                      if (!s.done && !timed && prev && !s.kg && !s.reps) copyPrev(s, prev);
                      p.onToggle?.(s.id);
                    }}
                    aria-pressed={s.done}
                    aria-label="Valider la série"
                  >
                    <Check size={20} strokeWidth={2} />
                  </button>
                ))}
              </div>

              {openSet === s.id && (
                <div className="set-menu">
                  {(['warmup', 'normal', 'drop'] as SetType[]).map((t) => (
                    <button key={t} className={`chip ${s.type === t ? 'chip-sel' : ''}`} onClick={() => { onChange((x) => patchSet(x, s.id, { type: t })); setOpenSet(null); }}>
                      {TYPE_LABEL[t]}
                    </button>
                  ))}
                  <button className="chip chip-missed" onClick={() => { onChange((x) => removeSet(x, s.id)); setOpenSet(null); }}>
                    <Trash2 size={16} strokeWidth={1.5} /> Supprimer
                  </button>
                  {drop && <p className="text-3 small set-menu-hint">Enchaînée avec la série du dessus, sans repos entre les deux</p>}
                </div>
              )}

              {workHere && p.work ? (
                <RestBar rest={p.work} variant="work" />
              ) : restHere && p.rest ? (
                <RestBar rest={p.rest} />
              ) : next?.type === 'drop' ? (
                <div className="drop-link small">sans repos</div>
              ) : (
                session && ex.restSec > 0 && next && <div className="rest-line num"><span>{clock(ex.restSec)}</span></div>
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
