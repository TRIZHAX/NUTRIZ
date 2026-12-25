import { Info } from 'lucide-react';
import { Disclaimer } from '../components/nutrition';
import { PageTitle, Panel } from '../components/ui';

export default function About() {
  return (
    <>
      <PageTitle title="About NUTRIX AI" sub="Train Smart. Eat Better." />
      <Panel title="What it does" icon={Info}>
        <div className="space-y-2 text-sm">
          <p>A personal fitness and nutrition dashboard: daily calorie and macro estimates, meal planning, progress tracking and an optional AI assistant using your own API key.</p>
          <p><strong>Video-inspired method:</strong> calories = weight × 28; protein = weight × 2.2 g; fat = calories ÷ 36 g; carbs = remaining calories ÷ 4; weekly loss estimate = weight × 0.007 kg.</p>
          <p><strong>Alternative method:</strong> Mifflin-St Jeor resting energy × an activity factor. The two are never mixed. Diet-style presets include balanced, high-protein, lower-carb, ketogenic-style, Mediterranean-style and plant-forward macro distributions. These are adjustable illustrations, not medical diet prescriptions.</p>
          <p>Food values come from a small sample dataset and are approximations.</p>
          <Disclaimer />
        </div>
      </Panel>
    </>
  );
}
