import { ACTIVITY, GOALS, type CalcOutcome } from '../calculations/engine';
import type { AppData } from '../types';
import { fmt, sumMacros, today } from '../utils/data';

/** The standard PDF fonts only cover Latin-1, so other symbols are mapped. */
const latin = (s: string) => s.replace(/−/g, '-').replace(/[^\x20-\xff]/g, '?');

export async function exportReport(data: AppData, outcome: CalcOutcome) {
  if (!outcome.ok || !outcome.result.feasible) throw new Error('Enter valid details in the calculator before exporting a report.');
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const r = outcome.result, p = data.profile;
  let y = 18;
  const line = (text: string, size = 11, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    for (const part of doc.splitTextToSize(latin(text), 180) as string[]) {
      if (y > 282) { doc.addPage(); y = 18; }
      doc.text(part, 15, y);
      y += size * 0.5;
    }
  };
  const heading = (t: string) => { y += 4; line(t, 13, true); y += 1; };

  line('NUTRIX AI - Nutrition Report', 18, true);
  line(`Generated ${today()}. Train Smart. Eat Better.`);
  heading('Profile');
  line(`Weight ${p.weight} kg | Height ${p.height || '-'} cm | Age ${p.age || '-'} | ${ACTIVITY[p.activity].label} | ${GOALS[p.goal]}`);
  line(`Method: ${data.calc.method === 'video' ? 'Weight-multiplier (video-inspired)' : 'Mifflin-St Jeor (alternative)'}`);
  heading('Daily targets');
  line(`Calories ${fmt(r.calories)} kcal | Protein ${fmt(r.protein)} g | Carbs ${fmt(r.carbs)} g | Fat ${fmt(r.fat)} g`);
  if (r.weeklyLoss !== null) line(`Estimated weight loss: about ${fmt(r.weeklyLoss, 2)} kg per week`);
  heading('How it was calculated');
  r.steps.forEach((s) => line(`${s.label}: ${s.formula}`, 10));
  r.warnings.forEach((w) => line(`Note: ${w}`, 10));
  const meals = data.meals.filter((m) => m.date === today());
  if (meals.length) {
    heading("Today's meals (values may be estimates)");
    meals.forEach((m) => line(`${m.slot}: ${m.name} - ${fmt(m.calories)} kcal, P ${fmt(m.protein)} / C ${fmt(m.carbs)} / F ${fmt(m.fat)} g`, 10));
    const t = sumMacros(meals);
    line(`Total: ${fmt(t.calories)} kcal, P ${fmt(t.protein)} / C ${fmt(t.carbs)} / F ${fmt(t.fat)} g`, 10, true);
  }
  y += 6;
  line('These figures are general estimates, not individualized medical or nutritional prescriptions.', 9);
  doc.save(`nutrix-report-${today()}.pdf`);
}
