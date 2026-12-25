import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Calculator, CupSoda, Download, Drumstick, Fish, LineChart, type LucideIcon, Soup, Utensils, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { Disclaimer, ProfileFields, Results, StatCards } from '../components/nutrition';
import { Panel } from '../components/ui';
import Chat from '../components/Chat';
import ProgressChart from '../components/ProgressChart';
import { fromPreset, PRESETS } from '../themes/themes';
import { GOALS } from '../calculations/engine';
import { SUGGESTIONS } from '../services/foods';
import { exportReport } from '../services/report';
import { fmt, sumMacros, today } from '../utils/data';

const ICONS: LucideIcon[] = [Drumstick, Fish, CupSoda, Soup];

export default function Dashboard() {
  const { data, outcome } = useApp();
  const { theme, commit } = useTheme();
  const [error, setError] = useState('');
  const eaten = sumMacros(data.meals.filter((m) => m.date === today()));
  const report = () => { setError(''); exportReport(data, outcome).catch((e: Error) => setError(e.message)); };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Welcome to <span style={{ color: 'var(--accent)' }}>NUTRIX AI</span></h1>
          <p className="muted text-sm">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          <p className="text-sm">Goal: <strong>{GOALS[data.profile.goal]}</strong>{data.goalWeight && ` (target ${data.goalWeight} kg)`}. Logged today: {fmt(eaten.calories)} kcal</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick theme switcher">
          {PRESETS.map((p) => (
            <button key={p.name} title={p.name} aria-label={`Use ${p.name} theme`} aria-pressed={theme.preset === p.name} onClick={() => commit(fromPreset(p.name, theme))}
              className="swatch h-7 w-7 cursor-pointer rounded-full border-2" style={{ background: p.mode === 'light' ? '#e8edf7' : p.colors.primary, borderColor: theme.preset === p.name ? 'var(--text)' : 'transparent' }} />
          ))}
        </div>
      </div>
      <StatCards />
      <div className="grid-gap items-start md:grid-cols-2 xl:grid-cols-3">
        <Panel title="Nutrition Calculator" icon={Calculator} actions={<Link className="btn-ghost" to="/calculator">Full calculator</Link>}>
          <ProfileFields compact />
        </Panel>
        <Panel title="Your Results" icon={LineChart}><Results /></Panel>
        <Panel title="AI Nutrition Assistant" icon={Bot} className="md:col-span-2 xl:col-span-1" actions={<Link className="btn-ghost" to="/assistant">Open</Link>}>
          <Chat preview />
        </Panel>
      </div>
      <div className="grid-gap items-start xl:grid-cols-[1.4fr_1.2fr_.8fr]">
        <Panel title="Meal Suggestions" icon={Utensils} actions={<Link className="btn-ghost" to="/foods">View all</Link>}>
          <ul className="grid grid-cols-2 gap-2">
            {SUGGESTIONS.map((f, i) => {
              const Icon = ICONS[i];
              return (
                <li key={f.id} className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex h-16 items-center justify-center" style={{ background: 'linear-gradient(135deg, color-mix(in srgb, var(--primary) 45%, transparent), color-mix(in srgb, var(--secondary) 45%, transparent))' }}><Icon size={28} /></div>
                  <Link to={`/foods?q=${encodeURIComponent(f.name)}`} className="block p-2 text-xs"><strong>{f.name}</strong><span className="muted block">about {f.calories} kcal</span></Link>
                </li>
              );
            })}
          </ul>
        </Panel>
        <Panel title="Your Progress" icon={LineChart}><ProgressChart /></Panel>
        <Panel title="Quick Actions" icon={Zap}>
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-1">
            <Link className="btn-ghost" to="/calculator"><Calculator size={16} />Calculate nutrition</Link>
            <Link className="btn-ghost" to="/meals"><Utensils size={16} />Plan meals</Link>
            <Link className="btn-ghost" to="/assistant"><Bot size={16} />Ask AI</Link>
            <Link className="btn-ghost" to="/progress"><LineChart size={16} />View progress</Link>
            <button className="btn" onClick={report}><Download size={16} />Export report</button>
          </div>
          {error && <p role="alert" className="alert mt-2">{error}</p>}
        </Panel>
      </div>
      <Disclaimer />
    </>
  );
}
