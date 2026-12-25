import { useState } from 'react';
import { History, LineChart, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useApp, useTargets } from '../context/AppContext';
import { Empty, Field, PageTitle, Panel, useConfirm } from '../components/ui';
import ProgressChart, { type Metric, RangeTabs } from '../components/ProgressChart';
import { goalProgress, inRange, type Range } from '../utils/progress';
import { fmt, today, uid } from '../utils/data';

const KEYS = ['weight', 'calories', 'protein', 'carbs', 'fat'] as const;
const LABEL = { weight: 'Weight (kg)', calories: 'Calories', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)' };
const blank = () => ({ id: '', date: today(), weight: '', calories: '', protein: '', carbs: '', fat: '' });

export default function Progress() {
  const { data, update } = useApp();
  const targets = useTargets();
  const confirm = useConfirm();
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [range, setRange] = useState<Range>('week');
  const [metric, setMetric] = useState<Metric>('weight');
  const period = inRange(data.progress, range);
  const goal = goalProgress(data.progress, Number(data.goalWeight));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.date || form.date > today()) return setError('Choose a date that is not in the future.');
    const values = Object.fromEntries(KEYS.map((k) => [k, form[k] === '' ? undefined : Number(form[k])])) as Record<(typeof KEYS)[number], number | undefined>;
    if (KEYS.every((k) => values[k] === undefined)) return setError('Fill in at least one value.');
    if (values.weight !== undefined && !(values.weight >= 30 && values.weight <= 300)) return setError('Weight must be between 30 and 300 kg.');
    if (KEYS.slice(1).some((k) => values[k] !== undefined && !(values[k]! >= 0 && values[k]! <= 20000))) return setError('Calories and macros must be between 0 and 20,000.');
    // One entry per day: saving a new entry for an existing date merges into it.
    const same = data.progress.find((p) => p.date === form.date && p.id !== form.id);
    const defined = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
    const entry = { ...(form.id ? {} : same), ...(form.id ? values : defined), id: form.id || same?.id || uid(), date: form.date };
    update('progress', [...data.progress.filter((p) => p.id !== entry.id && p.date !== entry.date), entry]);
    setForm(blank());
    setError('');
  };
  const average = (k: (typeof KEYS)[number]) => {
    const v = period.flatMap((p) => (p[k] === undefined ? [] : [p[k]!]));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };

  return (
    <>
      <PageTitle title="Progress Tracker" sub="Only what you enter is shown here." />
      <Panel title="Trend" icon={LineChart} actions={
        <div className="flex flex-wrap gap-2">
          <select className="input !w-auto" aria-label="Metric" value={metric} onChange={(e) => setMetric(e.target.value as Metric)}>{KEYS.map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}</select>
          <RangeTabs value={range} onChange={setRange} />
        </div>}>
        <ProgressChart metric={metric} range={range} height={280} />
      </Panel>
      <div className="grid-gap items-start lg:grid-cols-2">
        <Panel title={`Past ${range}: daily averages`} icon={Target}>
          <ul className="space-y-2 text-sm">
            {KEYS.slice(1).map((k) => {
              const avg = average(k);
              const target = targets?.[k as 'calories' | 'protein' | 'carbs' | 'fat'];
              return (
                <li key={k}>
                  <div className="flex justify-between"><span>{LABEL[k]}</span><span>{avg === null ? '—' : fmt(avg)}{target ? ` / ${fmt(target)}` : ''}</span></div>
                  {avg !== null && target ? <progress className="h-2 w-full" style={{ accentColor: 'var(--primary)' }} max={target} value={avg} aria-label={`${k} against target`} /> : null}
                </li>
              );
            })}
          </ul>
          <hr className="my-3" style={{ borderColor: 'var(--border)' }} />
          <Field label="Goal weight (kg)">{(a) => <input {...a} className="input" type="number" min={30} max={300} step="any" value={data.goalWeight} onChange={(e) => update('goalWeight', e.target.value)} />}</Field>
          {data.goalWeight && !(Number(data.goalWeight) >= 30 && Number(data.goalWeight) <= 300) ? <p className="mt-1 text-xs text-red-400">Goal weight must be between 30 and 300 kg.</p>
            : goal ? (
              <div className="mt-2 text-sm">
                <p>Start {goal.start} kg → now {goal.current} kg → goal {goal.goal} kg</p>
                <progress className="h-3 w-full" style={{ accentColor: 'var(--carbs)' }} max={100} value={goal.percent} aria-label="Goal progress" />
                <p><strong>{fmt(goal.percent)}%</strong> of the way</p>
              </div>
            ) : <p className="muted mt-2 text-sm">Set a goal weight and log a weight to track goal progress.</p>}
        </Panel>
        <Panel title={form.id ? 'Edit entry' : 'Add entry'} icon={Plus}>
          <form onSubmit={save} className="space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date">{(a) => <input {...a} className="input" type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />}</Field>
              {KEYS.map((k) => <Field key={k} label={LABEL[k]}>{(a) => <input {...a} className="input" type="number" min={0} step="any" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}</Field>)}
            </div>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            <div className="flex gap-2">
              <button className="btn">{form.id ? 'Save changes' : 'Add entry'}</button>
              {form.id && <button type="button" className="btn-ghost" onClick={() => setForm(blank())}>Cancel</button>}
            </div>
          </form>
        </Panel>
      </div>
      <Panel title="History" icon={History}>
        {!data.progress.length ? <Empty icon={History} text="No entries yet. Add your first one above." /> : (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead><tr className="text-left">{['Date', ...KEYS.map((k) => LABEL[k]), 'Actions'].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead>
              <tbody>
                {[...data.progress].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (
                  <tr key={p.id} className="border-t" style={{ borderColor: 'var(--border)' }}>
                    <td className="p-2">{p.date}</td>
                    {KEYS.map((k) => <td key={k} className="p-2">{p[k] ?? '—'}</td>)}
                    <td className="flex gap-1 p-2">
                      <button className="btn-ghost" aria-label={`Edit ${p.date}`} onClick={() => setForm({ id: p.id, date: p.date, ...(Object.fromEntries(KEYS.map((k) => [k, p[k]?.toString() ?? ''])) as Record<(typeof KEYS)[number], string>) })}><Pencil size={14} /></button>
                      <button className="btn-ghost" aria-label={`Delete ${p.date}`} onClick={() => confirm(`Delete the entry for ${p.date}?`, () => update('progress', data.progress.filter((x) => x.id !== p.id)))}><Trash2 size={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
