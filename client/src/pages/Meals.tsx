import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Apple, Pencil, Plus, Trash2, Utensils } from 'lucide-react';
import { useApp, useTargets } from '../context/AppContext';
import { Field, PageTitle, Panel, useConfirm } from '../components/ui';
import type { Slot } from '../types';
import { fmt, SLOTS, sumMacros, today, uid } from '../utils/data';

const blank = { id: '', slot: 'Breakfast' as Slot, name: '', calories: '', protein: '', carbs: '', fat: '', estimate: true };
const NUMS = ['calories', 'protein', 'carbs', 'fat'] as const;

export default function Meals() {
  const { data, update } = useApp();
  const targets = useTargets();
  const confirm = useConfirm();
  const [date, setDate] = useState(today());
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const day = data.meals.filter((m) => m.date === date);
  const total = sumMacros(day);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return setError('Choose a date.');
    if (!form.name.trim()) return setError('Enter a food name.');
    const values = Object.fromEntries(NUMS.map((k) => [k, form[k] === '' ? 0 : Number(form[k])])) as Record<(typeof NUMS)[number], number>;
    if (form.calories === '' || NUMS.some((k) => !(values[k] >= 0 && values[k] <= 10000))) return setError('Calories are required, and all values must be between 0 and 10,000.');
    const entry = { id: form.id || uid(), date, slot: form.slot, name: form.name.trim(), estimate: form.estimate, ...values };
    update('meals', form.id ? data.meals.map((m) => (m.id === form.id ? entry : m)) : [...data.meals, entry]);
    setForm({ ...blank, slot: form.slot });
    setError('');
  };

  return (
    <>
      <PageTitle title="Meal Planner" sub="Values marked “estimate” are approximations, not verified nutrition facts." />
      <div className="grid-gap items-start lg:grid-cols-[1fr_20rem]">
        <div className="stack">
          <Panel title="Daily summary" icon={Utensils} actions={<input aria-label="Plan date" type="date" className="input !w-auto" value={date} onChange={(e) => { setDate(e.target.value); setForm(blank); }} />}>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {NUMS.map((k) => (
                <div key={k}>
                  <p className="muted text-xs capitalize">{k}</p>
                  <p className="text-xl font-bold" data-testid={`total-${k}`}>{fmt(total[k], 1)}{k === 'calories' ? '' : ' g'}</p>
                  {targets && <>
                    <p className="muted text-xs">of {fmt(targets[k])}</p>
                    <progress className="h-2 w-full" style={{ accentColor: 'var(--primary)' }} max={targets[k] || 1} value={total[k]} aria-label={`${k} progress`} />
                  </>}
                </div>
              ))}
            </div>
          </Panel>
          {SLOTS.map((slot) => {
            const items = day.filter((m) => m.slot === slot);
            return (
              <Panel key={slot} title={slot} actions={<span className="muted text-sm">{fmt(sumMacros(items).calories)} kcal</span>}>
                {!items.length && <p className="muted text-sm">Nothing planned.</p>}
                <ul className="space-y-2">
                  {items.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2 text-sm" style={{ borderColor: 'var(--border)' }}>
                      <div className="min-w-0">
                        <strong className="break-words">{m.name}</strong> {m.estimate && <span className="rounded border px-1 text-[10px]" style={{ borderColor: 'var(--border)' }}>estimate</span>}
                        <p className="muted text-xs">{fmt(m.calories)} kcal · P {fmt(m.protein, 1)} g · C {fmt(m.carbs, 1)} g · F {fmt(m.fat, 1)} g</p>
                      </div>
                      <div className="flex gap-1">
                        <button className="btn-ghost" aria-label={`Edit ${m.name}`} onClick={() => setForm({ id: m.id, slot: m.slot, name: m.name, calories: String(m.calories), protein: String(m.protein), carbs: String(m.carbs), fat: String(m.fat), estimate: m.estimate })}><Pencil size={14} /></button>
                        <button className="btn-ghost" aria-label={`Remove ${m.name}`} onClick={() => confirm(`Remove ${m.name}?`, () => update('meals', data.meals.filter((x) => x.id !== m.id)))}><Trash2 size={14} /></button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
        </div>
        <Panel title={form.id ? 'Edit meal' : 'Add a meal'} icon={Plus} className="lg:sticky lg:top-4">
          <form onSubmit={save} className="space-y-3" noValidate>
            <Field label="Meal">{(a) => <select {...a} className="input" value={form.slot} onChange={(e) => setForm({ ...form, slot: e.target.value as Slot })}>{SLOTS.map((s) => <option key={s}>{s}</option>)}</select>}</Field>
            <Field label="Food name">{(a) => <input {...a} className="input" maxLength={100} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />}</Field>
            <div className="grid grid-cols-2 gap-2">
              {NUMS.map((k) => (
                <Field key={k} label={k === 'calories' ? 'Calories' : `${k[0].toUpperCase()}${k.slice(1)} (g)`}>
                  {(a) => <input {...a} className="input" type="number" min={0} step="any" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}
                </Field>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.estimate} onChange={(e) => setForm({ ...form, estimate: e.target.checked })} />These values are estimates</label>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button className="btn">{form.id ? 'Save changes' : 'Add meal'}</button>
              {form.id && <button type="button" className="btn-ghost" onClick={() => setForm(blank)}>Cancel</button>}
              <Link className="btn-ghost" to="/foods"><Apple size={14} />Food database</Link>
            </div>
          </form>
        </Panel>
      </div>
    </>
  );
}
