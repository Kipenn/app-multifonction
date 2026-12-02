import { useMemo, useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../lib/store';
import { addDays, formatShort, fromKey, todayKey, weekStart } from '../lib/dates';
import {
  bestStreak, countPostponed, currentStreak, dayResult, globalDaily, globalWeekly,
  periodProgress, successRate,
} from '../lib/stats';
import { goalLabel, pct } from '../lib/format';
import type { Entries, Habit } from '../lib/types';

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
        <p className="muted">Crée des habitudes et remplis-les pour voir ta progression ici.</p>
      </div>
    );
  }

  const rates = habits.map((h) => successRate(h, entries, days)).filter((r): r is number => r !== null);
  const avgRate = rates.length ? rates.reduce((a, b) => a + b, 0) / rates.length : null;
  const today = todayKey();
  const doneToday = habits.filter((h) => periodProgress(h, entries, today) >= h.target).length;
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

      <div className="kpis">
        <Kpi label="Assiduité" value={pct(avgRate)} sub={`sur ${days} jours`} />
        <Kpi label="Aujourd'hui" value={`${doneToday}/${habits.length}`} sub="objectifs" />
        <Kpi label="Meilleure série" value={`${best} j`} sub="en cours" />
        <Kpi
          label="Tendance"
          value={trend === null ? '—' : `${trend >= 0 ? '+' : ''}${Math.round(trend * 100)} pts`}
          sub="vs semaine dernière"
          tone={trend === null ? undefined : trend >= 0 ? 'ok' : 'bad'}
        />
      </div>

      <section className="card chart-card">
        <h3>Assiduité par semaine</h3>
        <ResponsiveContainer width="100%" height={180}>
          <AreaChart data={weeklyData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7c5cff" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#7c5cff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#252a35" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: '#8a90a0', fontSize: 10 }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fill: '#8a90a0', fontSize: 10 }} tickLine={false} axisLine={false} unit="%" />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} %`, 'Assiduité']} />
            <Area type="monotone" dataKey="score" stroke="#7c5cff" strokeWidth={2} fill="url(#g)" connectNulls />
          </AreaChart>
        </ResponsiveContainer>
      </section>

      {habits.some((h) => h.period === 'day') && (
        <section className="card chart-card">
          <h3>Habitudes quotidiennes réussies</h3>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
              <CartesianGrid stroke="#252a35" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8a90a0', fontSize: 10 }} interval="preserveStartEnd" tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={{ fill: '#8a90a0', fontSize: 10 }} tickLine={false} axisLine={false} unit="%" />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} %`, 'Réussi']} cursor={{ fill: '#ffffff10' }} />
              <Bar dataKey="score" radius={[3, 3, 0, 0]}>
                {dailyData.map((d, i) => (
                  <Cell key={i} fill={d.empty ? '#252a35' : d.score >= 100 ? '#3ddc97' : d.score >= 50 ? '#7c5cff' : '#ff6b6b'} />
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

const tooltipStyle = { background: '#1a1e27', border: '1px solid #2c3240', borderRadius: 8, fontSize: 12 };

function Kpi({ label, value, sub, tone }: { label: string; value: string; sub: string; tone?: 'ok' | 'bad' }) {
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value ${tone ?? ''}`}>{value}</div>
      <div className="kpi-sub">{sub}</div>
    </div>
  );
}

function HabitStats({ habit, entries, days }: { habit: Habit; entries: Entries; days: number }) {
  const unit = habit.period === 'day' ? 'j' : 'sem';
  return (
    <div className="card habit-stats" style={{ ['--c' as string]: habit.color }}>
      <div className="habit-main">
        <span className="emoji">{habit.emoji}</span>
        <div className="habit-info">
          <div className="habit-name">{habit.name}</div>
          <div className="habit-meta">{goalLabel(habit)}</div>
        </div>
        <div className="rate">{pct(successRate(habit, entries, days))}</div>
      </div>
      <div className="mini-stats">
        <div><b>{currentStreak(habit, entries)} {unit}</b><span>série</span></div>
        <div><b>{bestStreak(habit, entries)} {unit}</b><span>record</span></div>
        <div><b>{countPostponed(habit, entries, days)}</b><span>reports</span></div>
      </div>
      {habit.period === 'day' ? <Heatmap habit={habit} entries={entries} /> : <WeekBars habit={habit} entries={entries} />}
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
              else if (v > 0) cls += ' partial';
              else if (r === 'fail') cls += ' fail';
            }
            return <div key={d} className={cls} title={formatShort(d)} />;
          })}
        </div>
      ))}
    </div>
  );
}

function WeekBars({ habit, entries }: { habit: Habit; entries: Entries }) {
  const cur = weekStart(todayKey());
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(cur, -7 * (11 - i)));
  return (
    <div className="weekbars">
      {weeks.map((ws) => {
        const out = addDays(ws, 6) < habit.createdAt;
        const v = periodProgress(habit, entries, ws);
        const ratio = Math.min(1, v / habit.target);
        return (
          <div key={ws} className={`wb ${out ? 'out' : ''}`} title={`${formatShort(ws)} : ${v}/${habit.target}`}>
            <div className="wb-fill" style={{ height: `${ratio * 100}%`, opacity: ratio >= 1 ? 1 : 0.55 }} />
          </div>
        );
      })}
    </div>
  );
}
