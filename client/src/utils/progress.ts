import type { ProgressEntry } from '../types';
import { today } from './data';

export type Range = 'week' | 'month' | 'year';

export function inRange(entries: ProgressEntry[], range: Range, now = new Date()) {
  const start = new Date(now);
  if (range === 'week') start.setDate(start.getDate() - 6);
  else if (range === 'month') start.setDate(start.getDate() - 29);
  else start.setDate(start.getDate() - 364);
  const from = today(start), to = today(now);
  return entries.filter((e) => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date));
}

/** Percentage of the way from the first logged weight to the goal weight. */
export function goalProgress(entries: ProgressEntry[], goal: number) {
  const weights = entries.filter((e) => e.weight !== undefined).sort((a, b) => a.date.localeCompare(b.date)).map((e) => e.weight!);
  if (!weights.length || !(goal > 0)) return null;
  const start = weights[0], current = weights[weights.length - 1];
  const percent = start === goal ? (current === goal ? 100 : 0) : Math.min(100, Math.max(0, ((start - current) / (start - goal)) * 100));
  return { start, current, goal, percent };
}
