import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../lib/store';
import { addDays, formatMonth, formatShort, fromKey, todayKey, weekStart } from '../lib/dates';
import {
  bestStreak, countPostponed, currentStreak, dayResult, globalDaily, globalWeekly, goalMet, isAvoid,
  periodEnd, periodProgress, periodResult, periodStart, shiftPeriod, successRate,
} from '../lib/stats';
import { goalLabel, n, pct } from '../lib/format';
import type { Entries, Habit } from '../lib/types';
import { HabitIcon } from '../lib/icons';

const RANGES = [
  { label: '7 j', days: 7 },
  { label: '30 j', days: 30 },
  { label: '90 j', days: 90 },
];

export default function StatsScreen() {
  const habits = useStore((s) => s.habits).filter((h) => !h.archived);
  const entries = useStore((s) => s.entries);
  const [days, setDays] = useState(30);

  const weekly = useMemo(() => globalWeekly(habits, entries, 12), [habits, entries]);
  const daily = useMemo(() => globalDaily(habits, entries, days), [habits, entries, days]);

  if (habits.length === 0) {
    return (
      <div className="screen">
        <header className="screen-header"><h1>Progression</h1></header>
        <p className="text-2">Crée des habitudes et remplis-les pour voir ta progression ici</p>
      </div>
    );
  }

  const rates = habits.map((h) => successRate(h, entries, days)).filter((r): r is number => r !== null);
  const avgRate = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
  const today = todayKey();
  const doneToday = habits.filter((h) => goalMet(h, periodProgress(h, entries, today))).length;
  const best = Math.max(0, ...habits.filter((h) => h.period === 'day').map((h) => currentStreak(h, entries)));
  const lastWeek = weekly[weekly.length - 2]?.score;
  const thisWeek = weekly[weekly.length - 1]?.score;
  const trend = lastWeek != null && thisWeek != null ? thisWeek - lastWeek : null;

  const weeklyData = weekly.map((w) => ({ label: formatShort(w.week), score: w.score === null ? null : Math.round(w.score * 100) }));
  const dailyData = daily.map((d) => ({
    label: days <= 7 ? fromKey(d.date).toLocaleDateString('fr-FR', { weekday: 'short' }) : formatShort(d.date),
    score: d.score === null ? 0 : Math.round(d.score * 100),
    empty: d.score === null,
  }));

  return (
    <div className="screen">
      <header className="screen-header">
        <h1>Progression</h1>
        <div className="segmented small">
          {RANGES.map((r) => (
            <button key={r.days} className={days === r.days ? 'sel' : ''} onClick={() => setDays(r.days)}>{r.label}</button>
          ))}
        </div>
      </header>

      <section className="card summary">
        <div className="summary-main">
          <span className="text-2 small">Assiduité sur {days} jours</span>
          <span className="big num">{pct(avgRate)}</span>
          {trend !== null && (
            <span className={`small num ${trend >= 0 ? 'pos' : 'neg'}`}>
              {trend >= 0 ? '+' : '−'}{Math.abs(Math.round(trend * 100))} pts par rapport à la semaine dernière
            </span>
          )}
        </div>
        <dl className="summary-side">
          <div><dt>Aujourd’hui</dt><dd className="num">{doneToday}/{habits.length}</dd></div>
          <div><dt>Meilleure série</dt><dd className="num">{best} j</dd></div>
        </dl>
      </section>

      <section className="card chart-card">
        <h3>Assiduité par semaine</h3>
        <ResponsiveContainer width="100%" height={192}>
          <AreaChart data={weeklyData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <CartesianGrid stroke={C.grid} vertical={false} />
            <XAxis dataKey="label" tick={axisTick} interval="preserveStartEnd" tickLine={false} axisLine={false} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={axisTick} tickLine={false} axisLine={false} unit="%" />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: C.text2 }} formatter={(v) => [`${v} %`, 'Assiduité']} />
            <Area type="monotone" dataKey="score" stroke={C.accent} strokeWidth={2} fill={C.accent} fillOpacity={0.12} connectNulls isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </section>

      {habits.some((h) => h.period === 'day') && (
        <section className="card chart-card">
          <h3>Habitudes quotidiennes réussies</h3>
          <p className="text-3 small legend"><span className="key key-accent" /> toutes réussies <span className="key key-mid" /> en partie</p>
          <ResponsiveContainer width="100%" height={144}>
            <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid stroke={C.grid} vertical={false} />
              <XAxis dataKey="label" tick={axisTick} interval="preserveStartEnd" tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={axisTick} tickLine={false} axisLine={false} unit="%" />
              <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: C.text2 }} formatter={(v) => [`${v} %`, 'Réussi']} cursor={{ fill: 'rgba(239,233,222,.04)' }} />
              <Bar dataKey="score" radius={[2, 2, 0, 0]} isAnimationActive={false}>
                {dailyData.map((d, i) => (
                  <Cell key={i} fill={d.empty ? C.raised : d.score >= 100 ? C.accent : C.mid} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      <h2 className="section-title">Par habitude</h2>
      <div className="list">
        {habits.map((h) => (
          <HabitStats key={h.id} habit={h} entries={entries} days={days} />
        ))}
      </div>
    </div>
  );
}

/** Couleurs de graphique, reprises de la palette (styles.css). */
const C = { accent: '#d6a04a', mid: '#4a453e', raised: '#262421', grid: 'rgba(239,233,222,.06)', text2: '#aaa398', text3: '#8a847a' };
const axisTick = { fill: C.text3, fontSize: 12 };
const tooltipStyle = { background: '#262421', border: '1px solid rgba(239,233,222,.08)', borderRadius: 8, fontSize: 13, color: '#efe9de' };

function HabitStats({ habit, entries, days }: { habit: Habit; entries: Entries; days: number }) {
  const unit = habit.period === 'day' ? 'j' : habit.period === 'week' ? 'sem' : 'mois';
  const avoid = isAvoid(habit);
  return (
    <div className="card habit-stats" style={{ ['--c' as string]: habit.color }}>
      <div className="habit-main">
        <span className="icon-box"><HabitIcon name={habit.icon} /></span>
        <div className="habit-info">
          <div className="habit-name">{habit.name}</div>
          <div className="habit-meta">{goalLabel(habit)}</div>
        </div>
        <div className="rate num">{pct(successRate(habit, entries, days))}</div>
      </div>
      <dl className="mini-stats">
        <div><dt>Série</dt><dd className="num">{currentStreak(habit, entries)} {unit}</dd></div>
        <div><dt>Record</dt><dd className="num">{bestStreak(habit, entries)} {unit}</dd></div>
        {!avoid && <div><dt>Reports</dt><dd className="num">{countPostponed(habit, entries, days)}</dd></div>}
      </dl>
      {habit.period === 'day' ? <Heatmap habit={habit} entries={entries} /> : <PeriodBars habit={habit} entries={entries} />}
    </div>
  );
}

/** Grille type « contributions » : 16 dernières semaines, une colonne par semaine. */
function Heatmap({ habit, entries }: { habit: Habit; entries: Entries }) {
  const today = todayKey();
  const start = addDays(weekStart(today), -7 * 15);
  const cols = Array.from({ length: 16 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  return (
    <div className="heatmap">
      {cols.map((col, i) => (
        <div key={i} className="hm-col">
          {col.map((d) => {
            let cls = 'hm-cell';
            if (d > today || d < habit.createdAt) cls += ' out';
            else {
              const r = dayResult(habit, entries, d);
              const v = periodProgress(habit, entries, d);
              if (r === 'success') cls += ' ok';
              else if (r === 'postponed') cls += ' post';
              else if (v > 0 && !isAvoid(habit)) cls += ' partial';
              else if (r === 'fail') cls += ' fail';
            }
            return <div key={d} className={cls} title={formatShort(d)} />;
          })}
        </div>
      ))}
    </div>
  );
}

/** Une barre par période (12 dernières semaines ou 12 derniers mois). */
function PeriodBars({ habit, entries }: { habit: Habit; entries: Entries }) {
  const cur = periodStart(habit.period, todayKey());
  const periods = Array.from({ length: 12 }, (_, i) => shiftPeriod(habit.period, cur, i - 11));
  const avoid = isAvoid(habit);
  return (
    <div className="weekbars">
      {periods.map((ps) => {
        const out = periodEnd(habit.period, ps) < habit.createdAt;
        const v = periodProgress(habit, entries, ps);
        const r = periodResult(habit, entries, ps);
        // À éviter : barre pleine si la limite est tenue, contour rouge si elle est dépassée
        const ratio = avoid ? (r === 'fail' ? 0 : r === 'success' ? 1 : 0) : Math.min(1, v / habit.target);
        const label = habit.period === 'month' ? formatMonth(ps) : formatShort(ps);
        return (
          <div key={ps} className={`wb ${out ? 'out' : ''} ${avoid && r === 'fail' ? 'fail' : ''}`} title={`${label} : ${n(v)}/${n(habit.target)}`}>
            <div className={`wb-fill ${ratio >= 1 ? 'full' : ''}`} style={{ height: `${ratio * 100}%` }} />
          </div>
        );
      })}
    </div>
  );
}
