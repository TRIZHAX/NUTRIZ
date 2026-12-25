export interface Food { id: string; name: string; category: string; serving: string; calories: number; protein: number; carbs: number; fat: number }

/** Implement this interface to plug in a verified external food database. */
export interface FoodSource { label: string; verified: boolean; list(): Food[] }

const rows: [string, string, string, number, number, number, number][] = [
  ['Grilled chicken breast', 'Protein', '100 g', 165, 31, 0, 3.6],
  ['Canned tuna in water', 'Protein', '100 g', 115, 26, 0, 1],
  ['Whole egg', 'Protein', '1 large (50 g)', 72, 6.3, 0.4, 4.8],
  ['Grilled bangus (milkfish)', 'Protein', '100 g', 190, 26, 0, 9],
  ['Lean ground beef', 'Protein', '100 g', 215, 26, 0, 12],
  ['Firm tofu', 'Protein', '100 g', 120, 13, 3, 7],
  ['Cooked white rice', 'Grains', '1 cup (158 g)', 205, 4.3, 45, 0.4],
  ['Cooked brown rice', 'Grains', '1 cup (195 g)', 218, 4.5, 46, 1.6],
  ['Oatmeal (dry oats)', 'Grains', '40 g', 150, 5, 27, 3],
  ['Cooked quinoa', 'Grains', '1 cup (185 g)', 222, 8, 39, 3.6],
  ['Whole wheat bread', 'Grains', '1 slice', 80, 4, 14, 1],
  ['Sweet potato, boiled', 'Vegetables', '150 g', 115, 2, 27, 0.2],
  ['Mixed vegetables', 'Vegetables', '1 cup', 80, 4, 16, 0.5],
  ['Broccoli', 'Vegetables', '1 cup (90 g)', 31, 2.5, 6, 0.3],
  ['Green salad', 'Vegetables', '1 bowl', 35, 2, 7, 0.3],
  ['Banana', 'Fruits', '1 medium', 105, 1.3, 27, 0.4],
  ['Apple', 'Fruits', '1 medium', 95, 0.5, 25, 0.3],
  ['Mango', 'Fruits', '1 cup', 99, 1.4, 25, 0.6],
  ['Low-fat milk', 'Dairy', '1 cup (240 ml)', 102, 8, 12, 2.4],
  ['Plain Greek yogurt', 'Dairy', '170 g', 100, 17, 6, 0.7],
  ['Whey protein powder', 'Dairy', '1 scoop (30 g)', 120, 24, 3, 1.5],
  ['Protein smoothie (banana + whey)', 'Meals', '1 glass', 330, 33, 42, 4],
  ['Grilled chicken with rice and veggies', 'Meals', '1 plate', 480, 45, 55, 8],
  ['Tuna salad with quinoa', 'Meals', '1 bowl', 410, 35, 40, 12],
  ['Oatmeal bowl with fruits', 'Meals', '1 bowl', 350, 10, 66, 6],
  ['Almonds', 'Snacks', '28 g', 164, 6, 6, 14],
  ['Peanut butter', 'Snacks', '1 tbsp', 95, 3.5, 3.5, 8],
];

export const sampleSource: FoodSource = {
  label: 'Built-in sample dataset (approximate values, not verified)',
  verified: false,
  list: () => rows.map(([name, category, serving, calories, protein, carbs, fat], i) => ({ id: `s${i}`, name, category, serving, calories, protein, carbs, fat })),
};
export const FOODS = sampleSource.list();
export const SUGGESTIONS = ['Grilled chicken with rice and veggies', 'Tuna salad with quinoa', 'Protein smoothie (banana + whey)', 'Oatmeal bowl with fruits'].map((n) => FOODS.find((f) => f.name === n)!);
