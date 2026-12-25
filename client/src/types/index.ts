export type Sex = 'unspecified' | 'female' | 'male';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'very' | 'extreme';
export type Goal = 'lose' | 'maintain' | 'gain' | 'fitness';
export type Method = 'video' | 'mifflin';
export type MacroMode = 'formula' | 'percent' | 'grams';
export type DietPreset = 'video' | 'balanced' | 'highProtein' | 'lowCarb' | 'keto' | 'mediterranean' | 'plantForward' | 'custom';
export type Slot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snacks';

/** Raw form values are strings so partially typed input is never silently altered. */
export interface Profile { weight: string; height: string; age: string; sex: Sex; activity: Activity; goal: Goal }

export interface CalcSettings {
  method: Method;
  dietPreset: DietPreset;
  calorieMultiplier: number;
  proteinMultiplier: number;
  fatDivisor: number;
  weeklyMultiplier: number;
  goalAdjust: Record<Goal, number>;
  mifflinAdjust: Record<Goal, number>;
  macroMode: MacroMode;
  percent: { protein: number; fat: number; carbs: number };
  grams: { protein: number; fat: number; carbs: number };
}

export interface Macros { calories: number; protein: number; carbs: number; fat: number }
export interface MealEntry extends Macros { id: string; date: string; slot: Slot; name: string; estimate: boolean }
export interface ProgressEntry { id: string; date: string; weight?: number; calories?: number; protein?: number; carbs?: number; fat?: number }
export interface HistoryEntry extends Macros { id: string; at: string; weight: number; method: Method; dietPreset: DietPreset; goal: Goal }

export interface AppData {
  profile: Profile;
  calc: CalcSettings;
  meals: MealEntry[];
  progress: ProgressEntry[];
  history: HistoryEntry[];
  goalWeight: string;
}
