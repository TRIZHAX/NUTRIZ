import { useState } from 'react';
import { BookOpen, Calculator, Download, History, PieChart, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Disclaimer, ProfileFields, Results, StatCards } from '../components/nutrition';
import { Empty, Field, NumberInput, PageTitle, Panel, useConfirm } from '../components/ui';
import { DEFAULT_SETTINGS, DIET_PRESETS, GOALS } from '../calculations/engine';
import type { CalcSettings, MacroMode } from '../types';
import { emptyData, fmt, uid } from '../utils/data';
import { exportReport } from '../services/report';

export default function CalculatorPage() {
  const { data, update, outcome } = useApp();
  const confirm = useConfirm();
  const [message, setMessage] = useState('');
  const s = data.calc;
  const errors = outcome.ok ? {} : outcome.errors;
  const set = (patch: Partial<CalcSettings>) => update('calc', { ...s, ...patch });
  const video = s.method === 'video';
  const adjustKey = video ? 'goalAdjust' : 'mifflinAdjust';

  const num = (label: string, value: number, onChange: (v: number) => void, error?: string, step = 'any') => (
    <Field label={label} error={error}>{(a) => <NumberInput {...a} step={step} value={value} onChange={onChange} />}</Field>
  );
  const record = () => {
    if (!outcome.ok) return setMessage('Please fix the values first. ' + Object.values(outcome.errors).join(' '));
    const r = outcome.result;
    if (!r.feasible) return setMessage('These targets are impossible, so they were not saved.');
    update('history', [{ id: uid(), at: new Date().toISOString(), weight: r.weight, method: s.method, dietPreset: s.dietPreset, goal: data.profile.goal, calories: r.calories, protein: r.protein, carbs: r.carbs, fat: r.fat }, ...data.history].slice(0, 50));
    setMessage('Saved to calculation history.');
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <PageTitle title="Nutrition Calculator" sub="Results update as you type. Press Calculate to keep a record." />
      <StatCards />
      <div className="grid-gap items-start lg:grid-cols-2">
        <div className="stack">
          <Panel title="Your details" icon={Calculator}>
            <form onSubmit={(e) => { e.preventDefault(); record(); }} noValidate>
              <ProfileFields />
              {video && <p className="muted mt-3 text-xs">The video method uses body weight only. Height, age, sex and activity do not change its numbers.</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button className="btn"><Calculator size={16} />Calculate</button>
                <button type="button" className="btn-ghost" onClick={() => { update('profile', emptyData().profile); setMessage(''); }}><RotateCcw size={16} />Reset</button>
                <button type="button" className="btn-ghost" onClick={() => exportReport(data, outcome).catch((e: Error) => setMessage(e.message))}><Download size={16} />Export PDF</button>
              </div>
              {message && <p role="status" className="mt-2 text-sm">{message}</p>}
            </form>
          </Panel>
          <Panel title="Calculation settings" icon={SlidersHorizontal} actions={<button className="btn-ghost" onClick={() => update('calc', structuredClone(DEFAULT_SETTINGS))}>Restore defaults</button>}>
            <div className="stack">
              <Field label="Method">
                {(a) => (
                  <select {...a} className="input" value={s.method} onChange={(e) => set({ method: e.target.value as CalcSettings['method'] })}>
                    <option value="video">Video-inspired (body weight × multiplier)</option>
                    <option value="mifflin">Alternative: Mifflin-St Jeor</option>
                  </select>
                )}
              </Field>
              <p className="muted text-xs">{video
                ? 'A quick rule of thumb based only on weight.'
                : 'A different formula using weight, height, age, sex and activity. It replaces the calorie step only; the macro rules below still apply.'}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {video && num('Calorie multiplier (kcal per kg)', s.calorieMultiplier, (v) => set({ calorieMultiplier: v }), errors.calorieMultiplier)}
                {num(`Goal adjustment for ${GOALS[data.profile.goal]} (kcal)`, s[adjustKey][data.profile.goal], (v) => set({ [adjustKey]: { ...s[adjustKey], [data.profile.goal]: v } }), errors.goalAdjust)}
                {num('Weekly loss multiplier', s.weeklyMultiplier, (v) => set({ weeklyMultiplier: v }), errors.weeklyMultiplier, '0.001')}
              </div>
              <Field label="Diet style">
                {(a) => (
                  <select {...a} className="input" value={s.dietPreset} onChange={(e) => { const dietPreset = e.target.value as CalcSettings['dietPreset']; set({ dietPreset, macroMode: dietPreset === 'video' ? 'formula' : 'percent', percent: dietPreset === 'custom' ? s.percent : { ...DIET_PRESETS[dietPreset].percent } }); }}>
                    {Object.entries(DIET_PRESETS).map(([key, preset]) => <option key={key} value={key}>{preset.label}</option>)}
                  </select>
                )}
              </Field>
              <p className="muted text-xs">{DIET_PRESETS[s.dietPreset].description} {s.dietPreset !== 'video' && 'These percentages are configurable estimates, not a prescribed diet plan.'}</p>
              <Field label="Macro distribution">
                {(a) => (
                  <select {...a} className="input" value={s.macroMode} onChange={(e) => { const macroMode = e.target.value as MacroMode; set({ macroMode, dietPreset: macroMode === 'formula' ? 'video' : s.dietPreset === 'video' ? 'balanced' : s.dietPreset }); }}>
                    <option value="formula">Video formula multipliers</option>
                    <option value="percent">Diet preset / custom percentages</option>
                    <option value="grams">Custom gram targets</option>
                  </select>
                )}
              </Field>
              <div className="grid gap-3 sm:grid-cols-3">
                {s.macroMode === 'formula' && <>
                  {num('Protein (g per kg)', s.proteinMultiplier, (v) => set({ proteinMultiplier: v }), errors.proteinMultiplier, '0.1')}
                  {num('Fat divisor (kcal ÷)', s.fatDivisor, (v) => set({ fatDivisor: v }), errors.fatDivisor)}
                </>}
                {s.macroMode !== 'formula' && (['protein', 'fat', 'carbs'] as const).map((k) => (
                  <div key={k} className="capitalize">
                    {num(`${k} (${s.macroMode === 'percent' ? '%' : 'g'})`, s[s.macroMode as 'percent' | 'grams'][k], (v) => set({ [s.macroMode]: { ...s[s.macroMode as 'percent' | 'grams'], [k]: v }, ...(s.macroMode === 'percent' ? { dietPreset: 'custom' as const } : {}) }))}
                  </div>
                ))}
              </div>
              {(errors.percent || errors.grams) && <p role="alert" className="text-sm text-red-400">{errors.percent || errors.grams}</p>}
            </div>
          </Panel>
        </div>
        <div className="stack" id="results">
          <Panel title="Your results" icon={PieChart}><Results /></Panel>
          <Panel title="How this was calculated" icon={BookOpen}>
            {outcome.ok ? (
              <ol className="space-y-2 text-sm">
                {outcome.result.steps.map((step, i) => <li key={step.label}><strong>{i + 1}. {step.label}</strong><br /><code className="muted break-words">{step.formula}</code></li>)}
              </ol>
            ) : <Empty icon={BookOpen} text="Enter your details to see each step." />}
          </Panel>
          <Panel title="Calculation history" icon={History} actions={data.history.length > 0 && <button className="btn-ghost" onClick={() => confirm('Delete all calculation history?', () => update('history', []))}>Clear</button>}>
            {data.history.length ? (
              <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
                {data.history.map((h) => (
                  <li key={h.id} className="rounded-lg border p-2" style={{ borderColor: 'var(--border)' }}>
                    <p className="muted text-xs">{new Date(h.at).toLocaleString()} · {h.weight} kg · {GOALS[h.goal]} · {h.method === 'video' ? 'Video method' : 'Mifflin-St Jeor'} · {DIET_PRESETS[h.dietPreset].label}</p>
                    {fmt(h.calories)} kcal · P {fmt(h.protein)} g · C {fmt(h.carbs)} g · F {fmt(h.fat)} g
                  </li>
                ))}
              </ul>
            ) : <Empty icon={History} text="No saved calculations yet." />}
          </Panel>
        </div>
      </div>
      <Disclaimer />
    </>
  );
}
