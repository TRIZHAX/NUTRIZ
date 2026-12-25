import { ACTIVITY, DEFAULT_SETTINGS, GOALS } from '../calculations/engine';
import type { AppData, CalcSettings, Profile, Slot } from '../types';

export const SLOTS: Slot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/** Local calendar date as YYYY-MM-DD (toISOString would give the UTC day). */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const emptyData = (): AppData => ({
  profile: { weight: '', height: '', age: '', sex: 'unspecified', activity: 'moderate', goal: 'maintain' },
  calc: structuredClone(DEFAULT_SETTINGS),
  meals: [], progress: [], history: [], goalWeight: '',
});

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {});
const str = (v: unknown, max = 100) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const amount = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 100000 ? v : undefined);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T) => (allowed.includes(v as T) ? (v as T) : fallback);
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 5000).map(obj) : []);
const numbers = <T extends Record<string, number>>(v: unknown, base: T) =>
  Object.fromEntries(Object.entries(base).map(([k, d]) => [k, num(obj(v)[k], d)])) as T;
const macros = (o: Obj) => ({ calories: amount(o.calories) ?? 0, protein: amount(o.protein) ?? 0, carbs: amount(o.carbs) ?? 0, fat: amount(o.fat) ?? 0 });

/** Rebuilds data field by field, so unknown properties (including any API key) are dropped on load, import and export. */
export function sanitize(raw: unknown): AppData {
  const r = obj(raw), p = obj(r.profile), c = obj(r.calc), base = DEFAULT_SETTINGS;
  const goals = Object.keys(GOALS) as Profile['goal'][];
  const calc: CalcSettings = {
    method: pick(c.method, ['video', 'mifflin'], 'video'),
    dietPreset: pick(c.dietPreset, ['video', 'balanced', 'highProtein', 'lowCarb', 'keto', 'mediterranean', 'plantForward', 'custom'] as const, 'balanced'),
    calorieMultiplier: num(c.calorieMultiplier, base.calorieMultiplier),
    proteinMultiplier: num(c.proteinMultiplier, base.proteinMultiplier),
    fatDivisor: num(c.fatDivisor, base.fatDivisor),
    weeklyMultiplier: num(c.weeklyMultiplier, base.weeklyMultiplier),
    goalAdjust: numbers(c.goalAdjust, base.goalAdjust),
    mifflinAdjust: numbers(c.mifflinAdjust, base.mifflinAdjust),
    macroMode: pick(c.macroMode, ['formula', 'percent', 'grams'], 'formula'),
    percent: numbers(c.percent, base.percent),
    grams: numbers(c.grams, base.grams),
  };
  return {
    profile: {
      weight: str(p.weight, 8), height: str(p.height, 8), age: str(p.age, 8),
      sex: pick(p.sex, ['unspecified', 'female', 'male'], 'unspecified'),
      activity: pick(p.activity, Object.keys(ACTIVITY) as Profile['activity'][], 'moderate'),
      goal: pick(p.goal, goals, 'maintain'),
    },
    calc,
    meals: list(r.meals).filter((m) => isDate(m.date) && str(m.name)).map((m) => ({
      id: str(m.id, 40) || uid(), date: m.date as string, slot: pick(m.slot, SLOTS, 'Snacks'), name: str(m.name), estimate: m.estimate !== false, ...macros(m),
    })),
    progress: list(r.progress).filter((e) => isDate(e.date)).map((e) => ({
      id: str(e.id, 40) || uid(), date: e.date as string, weight: amount(e.weight), calories: amount(e.calories),
      protein: amount(e.protein), carbs: amount(e.carbs), fat: amount(e.fat),
    })),
    history: list(r.history).slice(0, 50).map((h) => ({
      id: str(h.id, 40) || uid(), at: str(h.at, 40), weight: num(h.weight, 0), method: pick(h.method, ['video', 'mifflin'], 'video'), dietPreset: pick(h.dietPreset, ['video', 'balanced', 'highProtein', 'lowCarb', 'keto', 'mediterranean', 'plantForward', 'custom'] as const, 'video'), goal: pick(h.goal, goals, 'maintain'), ...macros(h),
    })),
    goalWeight: str(r.goalWeight, 8),
  };
}

export const sumMacros = (items: { calories: number; protein: number; carbs: number; fat: number }[]) =>
  items.reduce((t, m) => ({ calories: t.calories + m.calories, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

export const fmt = (v: number, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d });
