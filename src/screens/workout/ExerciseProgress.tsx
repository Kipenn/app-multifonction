import { useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, Trophy } from 'lucide-react';
import { useWorkout } from '../../lib/workout/store';
import { allProgress, METRIC_LABEL, METRIC_UNIT, record, type ExerciseProgress as Progress, type Metric } from '../../lib/workout/progress';
import { clock, kg, setLabel } from '../../lib/workout/format';
import { C, axisTick, tooltipStyle } from '../../lib/chart';

const shortDate = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

const fmt = (m: Metric, v: number) => {
  const u = METRIC_UNIT[m];
  if (u === 's') return clock(v);
  return u === 'kg' ? `${kg(v)} kg` : `${v} reps`;
};

/** Onglet Progrès : un exercice par ligne avec son record, puis la courbe de l'exercice choisi. */
export default function ExerciseProgress() {
  const history = useWorkout((s) => s.history);
  const list = useMemo(() => allProgress(history), [history]);
  const [open, setOpen] = useState<string | null>(null);
  const current = list.find((p) => p.key === open);

  if (current) return <Detail p={current} onBack={() => setOpen(null)} />;

  return (
    <div className="screen">
      <header className="screen-header"><h1>Progrès</h1></header>
      {list.length === 0 && <p className="text-2 empty-hint">Termine une séance pour suivre la progression de chaque exercice ici</p>}
      <div className="list">
        {list.map((p) => {
          const m = p.metrics[0];
          const rec = record(p, m);
          const last = p.points[p.points.length - 1];
          return (
            <button key={p.key} className="card prog-row" onClick={() => setOpen(p.key)}>
              <div className="habit-info">
                <div className="habit-name">{p.name}</div>
                <div className="habit-meta">
                  <span>{p.points.length} séance{p.points.length > 1 ? 's' : ''}</span>
                  <span>Dernière le {shortDate(last.t)}</span>
                </div>
              </div>
              {rec && (
                <div className="prog-rec">
                  <span className="text-3 small">{METRIC_LABEL[m]}</span>
                  <span className="num">{fmt(m, rec.value)}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Detail({ p, onBack }: { p: Progress; onBack: () => void }) {
  const [metric, setMetric] = useState<Metric>(p.metrics[0]);
  const m = p.metrics.includes(metric) ? metric : p.metrics[0];
  const data = p.points.map((x) => ({ label: shortDate(x.t), v: x.values[m] }));
  const first = p.points.find((x) => x.values[m] > 0)?.values[m] ?? 0;
  const lastV = p.points[p.points.length - 1].values[m];
  const diff = lastV - first;
  const timed = p.type === 'timed';

  return (
    <div className="screen">
      <header className="screen-header">
        <button className="icon-btn" onClick={onBack} aria-label="Retour aux exercices"><ChevronLeft size={18} strokeWidth={1.5} /></button>
        <h1 className="prog-title">{p.name}</h1>
      </header>

      {p.metrics.length > 1 && (
        <div className="segmented small prog-metrics" role="radiogroup" aria-label="Mesure">
          {p.metrics.map((x) => (
            <button key={x} role="radio" aria-checked={x === m} className={x === m ? 'sel' : ''} onClick={() => setMetric(x)}>{METRIC_LABEL[x]}</button>
          ))}
        </div>
      )}

      <section className="card chart-card">
        <h3>{METRIC_LABEL[m]} par séance</h3>
        {p.points.length > 1 && first > 0 && (
          <p className={`small num ${diff >= 0 ? 'pos' : 'neg'}`}>
            {diff >= 0 ? '+' : '−'}{fmt(m, Math.abs(Math.round(diff * 10) / 10))} depuis le {shortDate(p.points[0].t)}
          </p>
        )}
        {p.points.length < 2 && <p className="text-3 small">La courbe apparaît à partir de deux séances</p>}
        <ResponsiveContainer width="100%" height={208}>
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} interval="preserveStartEnd" tickLine={false} axisLine={false} />
            <YAxis tick={axisTick} tickLine={false} axisLine={false} domain={['auto', 'auto']} tickFormatter={(v: number) => (METRIC_UNIT[m] === 's' ? clock(v) : kg(v))} />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: C.text2 }} formatter={(v) => [fmt(m, Number(v)), METRIC_LABEL[m]]} />
            <Area type="monotone" dataKey="v" stroke={C.accent} strokeWidth={2} fill={C.accent} fillOpacity={0.12} dot={{ r: 3, fill: C.accent, strokeWidth: 0 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
        {m === 'e1rm' && <p className="text-3 small">Charge que tu pourrais soulever une fois, estimée d’après ta meilleure série (formule d’Epley)</p>}
      </section>

      <h2 className="section-title">Records</h2>
      <dl className="card mini-stats prog-records">
        {p.metrics.map((x) => {
          const r = record(p, x);
          return (
            <div key={x}>
              <dt>{METRIC_LABEL[x]}</dt>
              <dd className="num">{r ? fmt(x, r.value) : '—'}</dd>
              {r && <dd className="text-3 small">{shortDate(r.t)}</dd>}
            </div>
          );
        })}
      </dl>

      <h2 className="section-title">Dernières séances</h2>
      <div className="card prog-hist">
        {[...p.points].reverse().slice(0, 8).map((x) => {
          const isRec = record(p, m)?.t === x.t;
          return (
            <div key={x.sessionId} className="prog-hist-row num">
              <span className="text-2">{shortDate(x.t)}</span>
              <span>{x.best ? setLabel(x.best, timed) : ''}</span>
              <span className="prog-hist-v">{isRec && <Trophy size={14} strokeWidth={1.5} className="accent-text" aria-label="Record" />} {fmt(m, x.values[m])}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
