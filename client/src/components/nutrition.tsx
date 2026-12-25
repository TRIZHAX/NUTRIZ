import { Beef, Droplet, Flame, TrendingDown, Wheat } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ACTIVITY, GOALS } from '../calculations/engine';
import { useApp, useTargets } from '../context/AppContext';
import type { Profile } from '../types';
import { fmt } from '../utils/data';
import { Field, Tip } from './ui';

export const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' };

export function StatCards() {
  const t = useTargets();
  const cards = [
    { label: 'Daily Calories', value: t && fmt(t.calories), unit: 'kcal / day', color: 'var(--primary)', icon: Flame, tip: 'Video method: body weight × calorie multiplier, plus any goal adjustment.' },
    { label: 'Protein', value: t && `${fmt(t.protein)} g`, unit: 'Daily target', color: 'var(--protein)', icon: Beef, tip: 'Body weight × protein multiplier. 4 kcal per gram.' },
    { label: 'Carbs', value: t && `${fmt(t.carbs)} g`, unit: 'Daily target', color: 'var(--carbs)', icon: Wheat, tip: 'Calories left after protein and fat, divided by 4.' },
    { label: 'Fat', value: t && `${fmt(t.fat)} g`, unit: 'Daily target', color: 'var(--fat)', icon: Droplet, tip: 'Calories ÷ fat divisor. 9 kcal per gram.' },
  ];
  return (
    <div className="grid-gap grid-cols-2 xl:grid-cols-4">
      {cards.map((c) => (
        <div key={c.label} className="panel flex items-center gap-3" style={{ borderColor: c.color, backgroundImage: `linear-gradient(120deg, color-mix(in srgb, ${c.color} 20%, transparent), transparent)` }}>
          <c.icon size={30} style={{ color: c.color }} className="hidden shrink-0 sm:block" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="flex items-center justify-between text-xs font-semibold uppercase">{c.label}<Tip text={c.tip} /></p>
            <p className="text-2xl font-bold" data-testid={`stat-${c.label}`}>{c.value || '—'}</p>
            <p className="muted text-xs">{c.unit}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProfileFields({ compact = false }: { compact?: boolean }) {
  const { data, update, outcome } = useApp();
  const p = data.profile;
  const errors = outcome.ok ? {} : outcome.errors;
  const set = (patch: Partial<Profile>) => update('profile', { ...p, ...patch });
  const input = (key: 'weight' | 'height' | 'age', label: string) => (
    <Field label={label} error={p[key] ? errors[key] : undefined}>
      {(a) => <input {...a} className="input" type="number" inputMode="decimal" min={0} value={p[key]} onChange={(e) => set({ [key]: e.target.value })} />}
    </Field>
  );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {input('weight', 'Weight (kg)')}
      {input('height', 'Height (cm)')}
      {input('age', 'Age')}
      {!compact && (
        <Field label="Sex (optional)">
          {(a) => <select {...a} className="input" value={p.sex} onChange={(e) => set({ sex: e.target.value as Profile['sex'] })}><option value="unspecified">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option></select>}
        </Field>
      )}
      <Field label="Activity level">
        {(a) => <select {...a} className="input" value={p.activity} onChange={(e) => set({ activity: e.target.value as Profile['activity'] })}>{Object.entries(ACTIVITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
      </Field>
      <Field label="Fitness goal">
        {(a) => <select {...a} className="input" value={p.goal} onChange={(e) => set({ goal: e.target.value as Profile['goal'] })}>{Object.entries(GOALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}
      </Field>
    </div>
  );
}

export function Results() {
  const { outcome, data } = useApp();
  if (!outcome.ok) {
    return (
      <div className="muted py-6 text-center text-sm">
        <p>{data.profile.weight ? 'Fix the highlighted values to see results.' : 'Enter your weight to see your targets.'}</p>
        {data.profile.weight && <ul className="mt-2 text-red-400">{Object.values(outcome.errors).map((e) => <li key={e}>{e}</li>)}</ul>}
      </div>
    );
  }
  const r = outcome.result;
  const rows = [
    { name: 'Protein', g: r.protein, pct: r.split.protein, color: 'var(--protein)' },
    { name: 'Fat', g: r.fat, pct: r.split.fat, color: 'var(--fat)' },
    { name: 'Carbs', g: r.carbs, pct: r.split.carbs, color: 'var(--carbs)' },
  ];
  return (
    <div className="stack">
      {r.warnings.map((w) => <p key={w} className="alert" role="alert">{w}</p>)}
      {r.feasible && (
        <>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="relative h-40 w-40">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={rows.map((x) => ({ name: x.name, value: Math.round(x.pct * 10) / 10 }))} dataKey="value" innerRadius={55} outerRadius={75} stroke="none" isAnimationActive={false}>
                    {rows.map((x) => <Cell key={x.name} fill={x.color} />)}
                  </Pie>
                  <Tooltip formatter={(v) => `${v}%`} contentStyle={tooltipStyle} itemStyle={{ color: 'var(--text)' }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><strong className="text-2xl">{fmt(r.calories)}</strong><span className="muted text-xs">kcal/day</span></div>
            </div>
            <ul className="space-y-2 text-sm">
              {rows.map((x) => (
                <li key={x.name} className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: x.color }} />{x.name}<strong>{fmt(x.g)} g</strong><span className="muted">{fmt(x.pct)}%</span></li>
              ))}
            </ul>
          </div>
          <div className="flex h-3 overflow-hidden rounded-full" role="img" aria-label="Calorie breakdown by macro">
            {rows.map((x) => <div key={x.name} style={{ width: `${x.pct}%`, background: x.color }} />)}
          </div>
          <div className="grid grid-cols-3 text-center text-xs">
            {rows.map((x) => <div key={x.name}><p className="muted">{x.name}</p><p className="font-semibold">{fmt(x.g * (x.name === 'Fat' ? 9 : 4))} kcal</p></div>)}
          </div>
        </>
      )}
      {r.weeklyLoss !== null && r.feasible && (
        <p className="flex items-center gap-2 rounded-lg border p-2 text-sm" style={{ borderColor: 'var(--border)' }}>
          <TrendingDown size={18} aria-hidden />Estimated weight loss: <strong>about {fmt(r.weeklyLoss, 2)} kg per week</strong>
          <Tip text="A fixed share of body weight. It is not predicted from your calorie deficit, and real results vary." />
        </p>
      )}
    </div>
  );
}

export const Disclaimer = () => <p className="muted text-xs">These formulas are general estimates, not individualized medical or nutritional prescriptions. Consult a doctor or registered dietitian before changing your diet.</p>;
