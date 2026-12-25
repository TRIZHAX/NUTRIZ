import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, SearchX } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Empty, PageTitle, Panel } from '../components/ui';
import { type Food, FOODS, sampleSource } from '../services/foods';
import type { Slot } from '../types';
import { SLOTS, today, uid } from '../utils/data';

export default function Foods() {
  const { data, update } = useApp();
  const [params, setParams] = useSearchParams();
  const [category, setCategory] = useState('All');
  const [slot, setSlot] = useState<Slot>('Lunch');
  const [added, setAdded] = useState('');
  const query = params.get('q') ?? '';
  const found = FOODS.filter((f) => (category === 'All' || f.category === category) && f.name.toLowerCase().includes(query.toLowerCase()));

  const add = (f: Food) => {
    update('meals', [...data.meals, { id: uid(), date: today(), slot, name: `${f.name} (${f.serving})`, estimate: !sampleSource.verified, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat }]);
    setAdded(`Added ${f.name} to today's ${slot.toLowerCase()}.`);
  };

  return (
    <>
      <PageTitle title="Food Database" sub={sampleSource.label} />
      <Panel>
        <div className="grid gap-2 sm:grid-cols-3">
          <input className="input" type="search" aria-label="Search food database" placeholder="Search food…" value={query} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
          <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {['All', ...new Set(FOODS.map((f) => f.category))].map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input" aria-label="Add to meal" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>{SLOTS.map((s) => <option key={s} value={s}>Add to {s}</option>)}</select>
        </div>
        <p role="status" className="mt-2 text-sm">{added}</p>
      </Panel>
      {!found.length && <Panel><Empty icon={SearchX} text="No foods match. You can enter it by hand in the Meal Planner." /></Panel>}
      <ul className="grid-gap sm:grid-cols-2 xl:grid-cols-3">
        {found.map((f) => (
          <li key={f.id} className="panel flex flex-col gap-2">
            <div><h2 className="font-semibold">{f.name}</h2><p className="muted text-xs">{f.category} · per {f.serving} · estimate</p></div>
            <dl className="grid grid-cols-4 text-center text-sm">
              {([['kcal', f.calories], ['Protein', f.protein], ['Carbs', f.carbs], ['Fat', f.fat]] as const).map(([k, v]) => <div key={k}><dt className="muted text-xs">{k}</dt><dd className="font-bold">{v}{k === 'kcal' ? '' : ' g'}</dd></div>)}
            </dl>
            <button className="btn-ghost mt-auto" onClick={() => add(f)} aria-label={`Add ${f.name}`}><Plus size={14} />Add to planner</button>
          </li>
        ))}
      </ul>
    </>
  );
}
