import type { Activity, CalcSettings, Goal, Macros, Profile } from '../types';

export const KCAL = { protein: 4, carbs: 4, fat: 9 } as const;
export const ACTIVITY: Record<Activity, { label: string; factor: number }> = {
  sedentary: { label: 'Sedentary', factor: 1.2 },
  light: { label: 'Lightly Active', factor: 1.375 },
  moderate: { label: 'Moderately Active', factor: 1.55 },
  very: { label: 'Very Active', factor: 1.725 },
  extreme: { label: 'Extremely Active', factor: 1.9 },
};
export const GOALS: Record<Goal, string> = { lose: 'Lose Weight', maintain: 'Maintain Weight', gain: 'Gain Muscle', fitness: 'General Fitness' };

export const DIET_PRESETS = {
  video: { label: 'Original video formula', description: 'Uses the exact weight-based protein and fat formulas from the reference video.', percent: { protein: 0, fat: 0, carbs: 0 } },
  balanced: { label: 'Balanced', description: 'A flexible distribution across all three macros.', percent: { protein: 25, fat: 30, carbs: 45 } },
  highProtein: { label: 'High Protein', description: 'Higher protein share; useful for users prioritizing protein intake.', percent: { protein: 35, fat: 25, carbs: 40 } },
  lowCarb: { label: 'Lower Carb', description: 'Reduces carbohydrate share while retaining moderate fat and protein.', percent: { protein: 30, fat: 40, carbs: 30 } },
  keto: { label: 'Ketogenic-style', description: 'Very low carbohydrate preset. Not suitable for everyone; seek clinical advice when relevant.', percent: { protein: 20, fat: 70, carbs: 10 } },
  mediterranean: { label: 'Mediterranean-style', description: 'A flexible macro illustration; the pattern emphasizes food quality, not fixed macro percentages.', percent: { protein: 20, fat: 35, carbs: 45 } },
  plantForward: { label: 'Plant-forward', description: 'A plant-forward macro illustration; prioritize varied legumes, grains, vegetables, nuts and seeds.', percent: { protein: 20, fat: 30, carbs: 50 } },
  custom: { label: 'Custom', description: 'Set your own macro percentages.', percent: { protein: 30, fat: 25, carbs: 45 } },
} as const;

export const DEFAULT_SETTINGS: CalcSettings = {
  method: 'video',
  dietPreset: 'video',
  calorieMultiplier: 28,
  proteinMultiplier: 2.2,
  fatDivisor: 36,
  weeklyMultiplier: 0.007,
  goalAdjust: { lose: 0, maintain: 0, gain: 0, fitness: 0 },
  mifflinAdjust: { lose: -500, maintain: 0, gain: 300, fitness: 0 },
  macroMode: 'formula',
  percent: { protein: 30, fat: 25, carbs: 45 },
  grams: { protein: 140, fat: 60, carbs: 220 },
};

export const LIMITS = {
  weight: [30, 300], height: [100, 250], age: [13, 100],
  calorieMultiplier: [15, 60], proteinMultiplier: [0.5, 4], fatDivisor: [18, 90], weeklyMultiplier: [0, 0.015],
} as const;

export interface CalcResult extends Macros {
  feasible: boolean;
  weight: number;
  split: { protein: number; carbs: number; fat: number };
  weeklyLoss: number | null;
  warnings: string[];
  steps: { label: string; formula: string }[];
}
export type CalcOutcome = { ok: true; result: CalcResult } | { ok: false; errors: Record<string, string> };

const n = (v: number, d = 0) => v.toLocaleString('en-US', { maximumFractionDigits: d });

function range(errors: Record<string, string>, key: string, value: number, [min, max]: readonly [number, number], label: string) {
  if (!Number.isFinite(value) || value < min || value > max) errors[key] = `${label} must be between ${min} and ${max}.`;
}

export function calculate(profile: Profile, s: CalcSettings): CalcOutcome {
  const errors: Record<string, string> = {};
  const weight = Number(profile.weight || NaN);
  const height = Number(profile.height || NaN);
  const age = Number(profile.age || NaN);
  const mifflin = s.method === 'mifflin';

  range(errors, 'weight', weight, LIMITS.weight, 'Weight (kg)');
  // The video method only uses body weight, so height and age are validated only when filled in.
  if (mifflin || profile.height) range(errors, 'height', height, LIMITS.height, 'Height (cm)');
  if (mifflin || profile.age) range(errors, 'age', age, LIMITS.age, 'Age');
  range(errors, 'proteinMultiplier', s.proteinMultiplier, LIMITS.proteinMultiplier, 'Protein multiplier');
  range(errors, 'fatDivisor', s.fatDivisor, LIMITS.fatDivisor, 'Fat divisor');
  range(errors, 'weeklyMultiplier', s.weeklyMultiplier, LIMITS.weeklyMultiplier, 'Weekly multiplier');
  if (!mifflin) range(errors, 'calorieMultiplier', s.calorieMultiplier, LIMITS.calorieMultiplier, 'Calorie multiplier');
  const adjustments = mifflin ? s.mifflinAdjust : s.goalAdjust;
  range(errors, 'goalAdjust', adjustments[profile.goal], [-1000, 1000], 'Goal adjustment (kcal)');
  if (Object.keys(errors).length) return { ok: false, errors };

  const warnings: string[] = [];
  const steps: CalcResult['steps'] = [];
  const minor = profile.age !== '' && age < 18;

  let base: number;
  if (mifflin) {
    const constant = profile.sex === 'male' ? 5 : profile.sex === 'female' ? -161 : -78;
    const bmr = 10 * weight + 6.25 * height - 5 * age + constant;
    const factor = ACTIVITY[profile.activity].factor;
    base = bmr * factor;
    steps.push({ label: 'Resting energy (Mifflin-St Jeor)', formula: `10 × ${n(weight, 1)} + 6.25 × ${n(height, 1)} − 5 × ${age} ${constant < 0 ? '−' : '+'} ${Math.abs(constant)} = ${n(bmr)} kcal` });
    steps.push({ label: 'Activity', formula: `${n(bmr)} × ${factor} (${ACTIVITY[profile.activity].label}) = ${n(base)} kcal` });
    if (profile.sex === 'unspecified') warnings.push('Sex not specified: the midpoint of the male and female constants was used.');
  } else {
    base = weight * s.calorieMultiplier;
    steps.push({ label: 'Base calories', formula: `${n(weight, 1)} kg × ${s.calorieMultiplier} = ${n(base)} kcal` });
  }

  let adjust = adjustments[profile.goal];
  if (minor && adjust < 0) {
    adjust = 0;
    warnings.push('No calorie reduction is applied under age 18. Please talk to a doctor or dietitian about weight goals.');
  }
  const calories = base + adjust;
  if (adjust) steps.push({ label: 'Goal adjustment', formula: `${n(base)} ${adjust < 0 ? '−' : '+'} ${n(Math.abs(adjust))} = ${n(calories)} kcal` });
  if (minor) warnings.push('These formulas were written for adults and may not suit a growing body.');

  let protein: number, fat: number, carbs: number;
  if (s.macroMode === 'percent') {
    const selected = s.dietPreset === 'custom' ? s.percent : DIET_PRESETS[s.dietPreset].percent;
    const { protein: p, fat: f, carbs: c } = selected;
    if ([p, f, c].some((v) => !(v >= 0)) || Math.abs(p + f + c - 100) > 0.01)
      return { ok: false, errors: { percent: 'Macro percentages must be 0 or more and total exactly 100%.' } };
    protein = (calories * p) / 100 / 4;
    fat = (calories * f) / 100 / 9;
    carbs = (calories * c) / 100 / 4;
    const dietLabel = DIET_PRESETS[s.dietPreset].label;
    steps.push({ label: `${dietLabel} macro split`, formula: `Protein ${p}% ÷ 4, Fat ${f}% ÷ 9, Carbs ${c}% ÷ 4 of ${n(calories)} kcal` });
  } else if (s.macroMode === 'grams') {
    ({ protein, fat, carbs } = s.grams);
    if ([protein, fat, carbs].some((v) => !(v >= 0 && v <= 1500)))
      return { ok: false, errors: { grams: 'Each macro target must be between 0 and 1500 g.' } };
    const total = protein * 4 + carbs * 4 + fat * 9;
    steps.push({ label: 'Custom grams', formula: `${protein} × 4 + ${carbs} × 4 + ${fat} × 9 = ${n(total)} kcal` });
    if (Math.abs(total - calories) > 50) warnings.push(`Your custom grams add up to ${n(total)} kcal, but the calorie target is ${n(calories)} kcal.`);
  } else {
    protein = weight * s.proteinMultiplier;
    fat = calories / s.fatDivisor;
    carbs = (calories - protein * 4 - fat * 9) / 4;
    steps.push(
      { label: 'Protein', formula: `${n(weight, 1)} kg × ${s.proteinMultiplier} = ${n(protein, 1)} g` },
      { label: 'Protein calories', formula: `${n(protein, 1)} g × 4 = ${n(protein * 4)} kcal` },
      { label: 'Fat', formula: `${n(calories)} ÷ ${s.fatDivisor} = ${n(fat, 1)} g` },
      { label: 'Fat calories', formula: `${n(fat, 1)} g × 9 = ${n(fat * 9)} kcal` },
      { label: 'Carbohydrate calories', formula: `${n(calories)} − ${n(protein * 4)} − ${n(fat * 9)} = ${n(carbs * 4)} kcal` },
      { label: 'Carbohydrates', formula: `${n(carbs * 4)} ÷ 4 = ${n(carbs, 1)} g` },
    );
  }

  const feasible = carbs >= 0;
  if (!feasible) warnings.unshift('These settings are impossible: protein and fat alone exceed the calorie target. Lower a multiplier or raise calories.');
  if (calories < 1200) warnings.push('This target is below 1,200 kcal a day. Do not follow it without medical supervision.');
  if (s.dietPreset === 'keto') warnings.push('Ketogenic-style eating is restrictive and is not appropriate for everyone. Seek advice from a registered dietitian or clinician, especially if you have a medical condition or take medication.');
  if (s.dietPreset === 'highProtein' && protein / weight > 2.2) warnings.push('This protein target is above 2.2 g/kg. A higher target is not automatically better; consider individual needs and medical guidance.');

  let weeklyLoss: number | null = null;
  if (profile.goal === 'lose' && !minor) {
    weeklyLoss = weight * s.weeklyMultiplier;
    steps.push({ label: 'Weekly weight-loss estimate', formula: `${n(weight, 1)} kg × ${s.weeklyMultiplier} = ${n(weeklyLoss, 2)} kg` });
  }

  const macroKcal = protein * 4 + Math.max(carbs, 0) * 4 + fat * 9;
  const pct = (kcal: number) => (feasible && macroKcal ? (kcal / macroKcal) * 100 : 0);
  return {
    ok: true,
    result: {
      feasible, weight, calories, protein, fat, carbs, weeklyLoss, warnings, steps,
      split: { protein: pct(protein * 4), fat: pct(fat * 9), carbs: pct(carbs * 4) },
    },
  };
}
