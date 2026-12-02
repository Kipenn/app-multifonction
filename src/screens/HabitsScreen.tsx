import { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Download, Plus, Upload } from 'lucide-react';
import { HABIT_COLORS, HabitIcon, ICON_NAMES } from '../lib/icons';
import { useStore } from '../lib/store';
import { goalLabel, n } from '../lib/format';
import type { Habit, HabitKind, Period } from '../lib/types';
import Stepper from '../components/Stepper';


type Draft = Omit<Habit, 'id' | 'createdAt' | 'archived'>;

const emptyDraft = (): Draft => ({
  name: '',
  icon: ICON_NAMES[0],
  color: HABIT_COLORS[0],
  kind: 'check',
  period: 'day',
  goal: 'atLeast',
  target: 1,
  step: 1,
  unit: '',
});

export default function HabitsScreen() {
  const habits = useStore((s) => s.habits);
  const { addHabit, updateHabit, deleteHabit, moveHabit } = useStore();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);

  const save = () => {
    if (!editing || !editing.draft.name.trim()) return;
    const d = editing.draft;
    const min = d.goal === 'atMost' ? 0 : 1;
    const draft = { ...d, name: d.name.trim(), target: Math.max(min, d.target), step: Math.max(1, d.step ?? 1) };
    if (editing.id) updateHabit(editing.id, draft);
    else addHabit(draft);
    setEditing(null);
  };

  const active = habits.filter((h) => !h.archived);
  const archived = habits.filter((h) => h.archived);

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Habitudes</h1>
        <button className="btn primary" onClick={() => setEditing({ id: null, draft: emptyDraft() })}>
          <Plus size={16} strokeWidth={1.5} /> Nouvelle
        </button>
      </header>

      {active.length === 0 && <p className="text-2">Crée une habitude pour commencer le suivi</p>}

      <div className="list">
        {active.map((h, i) => (
          <div key={h.id} className="card habit-manage" style={{ ['--c' as string]: h.color }}>
            <span className="icon-box"><HabitIcon name={h.icon} /></span>
            <span className="dot" />
            <div className="habit-info" onClick={() => setEditing({ id: h.id, draft: { ...h } })}>
              <div className="habit-name">{h.name}</div>
              <div className="habit-meta">{goalLabel(h)}</div>
            </div>
            <div className="reorder">
              <button disabled={i === 0} onClick={() => moveHabit(h.id, -1)} aria-label="Monter"><ChevronUp size={16} strokeWidth={1.5} /></button>
              <button disabled={i === active.length - 1} onClick={() => moveHabit(h.id, 1)} aria-label="Descendre"><ChevronDown size={16} strokeWidth={1.5} /></button>
            </div>
          </div>
        ))}
      </div>

      {archived.length > 0 && (
        <>
          <h2 className="section-title">Archivées</h2>
          <div className="list">
            {archived.map((h) => (
              <div key={h.id} className="card habit-manage archived">
                <span className="icon-box"><HabitIcon name={h.icon} /></span>
                <div className="habit-info">
                  <div className="habit-name">{h.name}</div>
                </div>
                <button className="chip" onClick={() => updateHabit(h.id, { archived: false })}>Restaurer</button>
              </div>
            ))}
          </div>
        </>
      )}

      <DataSection />

      {editing && (
        <Editor
          draft={editing.draft}
          isNew={!editing.id}
          onChange={(draft) => setEditing({ ...editing, draft })}
          onCancel={() => setEditing(null)}
          onSave={save}
          onArchive={() => { if (editing.id) updateHabit(editing.id, { archived: true }); setEditing(null); }}
          onDelete={() => {
            if (editing.id && confirm('Supprimer définitivement cette habitude et tout son historique ?')) {
              deleteHabit(editing.id);
              setEditing(null);
            }
          }}
        />
      )}
    </div>
  );
}

type Preset = { label: string; period: Period; target: number };
const PRESETS: Preset[] = [
  { label: 'Tous les jours', period: 'day', target: 1 },
  { label: '1 fois par semaine', period: 'week', target: 1 },
  { label: '2 fois', period: 'week', target: 2 },
  { label: '3 fois', period: 'week', target: 3 },
  { label: '1 fois par mois', period: 'month', target: 1 },
];
const AVOID_PRESETS: Preset[] = [
  { label: 'Jamais', period: 'day', target: 0 },
  { label: 'Au plus 1 fois par semaine', period: 'week', target: 1 },
  { label: 'Au plus 1 fois par mois', period: 'month', target: 1 },
];
const STEPS = [1, 10, 100, 500, 1000];

function Editor(props: {
  draft: Draft;
  isNew: boolean;
  onChange: (d: Draft) => void;
  onCancel: () => void;
  onSave: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const { draft: d, onChange } = props;
  const set = (patch: Partial<Draft>) => onChange({ ...d, ...patch });
  const avoid = d.goal === 'atMost';
  const step = d.kind === 'count' ? d.step ?? 1 : 1;
  const presets = avoid ? AVOID_PRESETS : PRESETS;

  return (
    <div className="sheet-backdrop" onClick={props.onCancel}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{props.isNew ? 'Nouvelle habitude' : 'Modifier'}</h2>

        <label className="field">
          <span>Nom</span>
          <input autoFocus value={d.name} placeholder="Boire de l’eau" onChange={(e) => set({ name: e.target.value })} />
        </label>

        <div className="field">
          <span>Icône</span>
          <div className="icon-grid">
            {ICON_NAMES.map((name) => (
              <button key={name} className={`icon-opt ${d.icon === name ? 'sel' : ''}`} onClick={() => set({ icon: name })} aria-label={name} aria-pressed={d.icon === name}>
                <HabitIcon name={name} />
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Couleur</span>
          <div className="color-row">
            {HABIT_COLORS.map((c) => (
              <button key={c} className={`color-opt ${d.color === c ? 'sel' : ''}`} style={{ background: c }} onClick={() => set({ color: c })} aria-label={c} />
            ))}
          </div>
        </div>

        <div className="field">
          <span>Type de suivi</span>
          <div className="segmented">
            {([['check', 'Fait / pas fait'], ['count', 'Quantité']] as [HabitKind, string][]).map(([k, l]) => (
              <button key={k} className={d.kind === k ? 'sel' : ''} onClick={() => set({ kind: k })}>{l}</button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Sens</span>
          <div className="segmented">
            <button className={!avoid ? 'sel' : ''} onClick={() => set({ goal: 'atLeast', target: Math.max(1, d.target) })}>À prendre</button>
            <button className={avoid ? 'sel' : ''} onClick={() => set({ goal: 'atMost', target: d.kind === 'check' ? 0 : d.target })}>À éviter</button>
          </div>
        </div>

        <div className="field">
          <span>{avoid ? 'Limite' : 'Objectif'}</span>
          {d.kind === 'check' && (
            <div className="preset-row">
              {presets.map((p) => (
                <button
                  key={p.label}
                  className={`chip ${d.period === p.period && d.target === p.target ? 'chip-sel' : ''}`}
                  onClick={() => set({ period: p.period, target: p.target })}
                >{p.label}</button>
              ))}
            </div>
          )}
          <div className="goal-row">
            <span>{avoid ? 'Au plus' : 'Au moins'}</span>
            <Stepper className="target-stepper" min={avoid ? 0 : 1} step={step} value={d.target} onChange={(v) => set({ target: v })} />
            {d.kind === 'count' ? (
              <input className="unit" placeholder="verres, pages, km" value={d.unit ?? ''} onChange={(e) => set({ unit: e.target.value })} />
            ) : (
              <span>fois</span>
            )}
            <span>par</span>
            <select value={d.period} onChange={(e) => set({ period: e.target.value as Period })}>
              <option value="day">jour</option>
              <option value="week">semaine</option>
              <option value="month">mois</option>
            </select>
          </div>
        </div>

        {d.kind === 'count' && (
          <div className="field">
            <span>Pas du compteur</span>
            <div className="goal-row">
              <Stepper className="target-stepper" min={1} value={d.step ?? 1} onChange={(v) => set({ step: v })} />
              <div className="preset-row">
                {STEPS.map((v) => (
                  <button key={v} className={`chip ${(d.step ?? 1) === v ? 'chip-sel' : ''}`} onClick={() => set({ step: v })}>{n(v)}</button>
                ))}
              </div>
            </div>
            <p className="text-3 small">Chaque appui sur + ajoute {n(d.step ?? 1)}{' '}{d.unit || 'fois'}</p>
          </div>
        )}

        <div className="sheet-actions">
          <button className="btn" onClick={props.onCancel}>Annuler</button>
          <button className="btn primary" disabled={!d.name.trim()} onClick={props.onSave}>Enregistrer</button>
        </div>

        {!props.isNew && (
          <div className="sheet-danger">
            <button className="link" onClick={props.onArchive}>Archiver</button>
            <button className="link danger" onClick={props.onDelete}>Supprimer</button>
          </div>
        )}
      </div>
    </div>
  );
}

function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const importData = useStore((s) => s.importData);

  const exportData = () => {
    const { habits, entries } = useStore.getState();
    const blob = new Blob([JSON.stringify({ version: 1, habits, entries }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `habitudes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const onFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (!Array.isArray(data.habits) || typeof data.entries !== 'object') throw new Error();
      if (confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')) importData(data);
    } catch {
      alert('Fichier de sauvegarde invalide.');
    }
  };

  return (
    <>
      <h2 className="section-title">Données</h2>
      <p className="text-2 small data-note">Tes données sont stockées sur cet appareil uniquement. Pense à faire une sauvegarde de temps en temps.</p>
      <div className="preset-row">
        <button className="chip" onClick={exportData}><Download size={16} strokeWidth={1.5} /> Exporter</button>
        <button className="chip" onClick={() => fileRef.current?.click()}><Upload size={16} strokeWidth={1.5} /> Importer</button>
        <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      </div>
    </>
  );
}
