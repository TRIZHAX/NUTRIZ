import { describe, expect, it } from 'vitest';
import { calculate, DEFAULT_SETTINGS } from './engine';
import { emptyData, sanitize } from '../utils/data';
import { contrast, PRESETS, readableOn, safeText, withMode, fromPreset } from '../themes/themes';

const profile = (p = {}) => ({ ...emptyData().profile, weight: '70', height: '170', age: '20', goal: 'lose' as const, ...p });
const ok = (o: ReturnType<typeof calculate>) => { if (!o.ok) throw new Error(JSON.stringify(o.errors)); return o.result; };

describe('video method', () => {
  it('matches the formulas for 70 kg', () => {
    const r = ok(calculate(profile(), DEFAULT_SETTINGS));
    expect(r.calories).toBe(1960);
    expect(r.protein).toBeCloseTo(154);
    expect(r.fat).toBeCloseTo(1960 / 36);
    expect(r.carbs).toBeCloseTo((1960 - 616 - 490) / 4);
    expect(r.weeklyLoss).toBeCloseTo(0.49);
    expect(r.split.protein + r.split.fat + r.split.carbs).toBeCloseTo(100);
  });
  it('flags negative carbohydrates', () => {
    const r = ok(calculate(profile(), { ...DEFAULT_SETTINGS, calorieMultiplier: 15, proteinMultiplier: 4 }));
    expect(r.feasible).toBe(false);
    expect(r.carbs).toBeLessThan(0);
    expect(r.warnings[0]).toMatch(/impossible/);
  });
  it('rejects bad input', () => {
    for (const weight of ['', 'abc', '-5', '1000']) expect(calculate(profile({ weight }), DEFAULT_SETTINGS).ok).toBe(false);
    expect(calculate(profile(), { ...DEFAULT_SETTINGS, fatDivisor: NaN }).ok).toBe(false);
    expect(calculate(profile(), { ...DEFAULT_SETTINGS, macroMode: 'percent', percent: { protein: 50, fat: 30, carbs: 30 } }).ok).toBe(false);
  });
  it('never applies a deficit or loss estimate under 18', () => {
    const r = ok(calculate(profile({ age: '15' }), { ...DEFAULT_SETTINGS, method: 'mifflin' }));
    const base = (10 * 70 + 6.25 * 170 - 5 * 15 - 78) * 1.55;
    expect(r.calories).toBeCloseTo(base);
    expect(r.weeklyLoss).toBeNull();
  });
});

describe('diet presets', () => {
  it('calculates selected preset macro percentages', () => {
    const r = ok(calculate(profile({ goal: 'maintain' }), { ...DEFAULT_SETTINGS, dietPreset: 'highProtein', macroMode: 'percent' }));
    expect(r.protein * 4 / r.calories * 100).toBeCloseTo(35);
    expect(r.fat * 9 / r.calories * 100).toBeCloseTo(25);
    expect(r.carbs * 4 / r.calories * 100).toBeCloseTo(40);
  });
  it('keeps the video method available as its own preset', () => {
    const r = ok(calculate(profile(), { ...DEFAULT_SETTINGS, dietPreset: 'video', macroMode: 'formula' }));
    expect(r.protein).toBeCloseTo(154);
  });
});

describe('alternative method', () => {
  it('uses Mifflin-St Jeor, activity and goal', () => {
    const r = ok(calculate(profile({ sex: 'male' }), { ...DEFAULT_SETTINGS, method: 'mifflin' }));
    expect(r.calories).toBeCloseTo((700 + 1062.5 - 100 + 5) * 1.55 - 500);
  });
});

describe('data and themes', () => {
  it('drops unknown fields such as API keys', () => {
    const dirty = { ...emptyData(), apiKey: 'sk-secret', profile: { ...profile(), key: 'sk-secret' } };
    expect(JSON.stringify(sanitize(dirty))).not.toContain('sk-secret');
  });
  it('keeps every preset readable in both modes', () => {
    for (const p of PRESETS) for (const mode of ['dark', 'light'] as const) {
      const { colors } = withMode(fromPreset(p.name), mode);
      expect(contrast(safeText(colors), colors.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(readableOn(colors.button), colors.button)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
