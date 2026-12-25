import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart as ChartIcon } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { inRange, type Range } from '../utils/progress';
import { tooltipStyle } from './nutrition';
import { Empty } from './ui';

const LABELS = { weight: 'Weight (kg)', calories: 'Calories (kcal)', protein: 'Protein (g)', carbs: 'Carbs (g)', fat: 'Fat (g)' };
export type Metric = keyof typeof LABELS;

export function RangeTabs({ value, onChange }: { value: Range; onChange(r: Range): void }) {
  return (
    <div className="flex gap-1" role="group" aria-label="Time range">
      {(['week', 'month', 'year'] as const).map((r) => (
        <button key={r} aria-pressed={value === r} className={`${value === r ? 'btn' : 'btn-ghost'} !px-2 !py-1 capitalize`} onClick={() => onChange(r)}>{r}</button>
      ))}
    </div>
  );
}

export default function ProgressChart({ metric = 'weight', range, height = 220 }: { metric?: Metric; range?: Range; height?: number }) {
  const { data } = useApp();
  const [own, setOwn] = useState<Range>('month');
  const active = range ?? own;
  const points = inRange(data.progress, active).filter((e) => e[metric] !== undefined);
  return (
    <div>
      {!range && <div className="mb-2 flex justify-end"><RangeTabs value={own} onChange={setOwn} /></div>}
      {!points.length ? (
        <Empty icon={ChartIcon} text={`No ${metric} entries in the past ${active}.`}><Link to="/progress" className="btn-ghost">Add an entry</Link></Empty>
      ) : (
        <div style={{ height }}>
          <ResponsiveContainer>
            <AreaChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
              <XAxis dataKey="date" stroke="var(--text)" fontSize={11} tickFormatter={(d: string) => d.slice(5)} />
              <YAxis stroke="var(--text)" fontSize={11} domain={metric === 'weight' ? ['dataMin - 1', 'dataMax + 1'] : [0, 'auto']} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey={metric} name={LABELS[metric]} stroke="var(--primary)" strokeWidth={2.5} fill="var(--primary)" fillOpacity={0.18} dot={{ r: 3 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
