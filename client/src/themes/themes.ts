export const COLOR_KEYS = ['primary', 'secondary', 'accent', 'background', 'card', 'border', 'text', 'button', 'protein', 'fat', 'carbs', 'sidebar'] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];
export type Colors = Record<ColorKey, string>;
export const COLOR_LABELS: Colors = {
  primary: 'Primary', secondary: 'Secondary', accent: 'Accent', background: 'Background', card: 'Card background', border: 'Border',
  text: 'Text', button: 'Button', protein: 'Chart: protein', fat: 'Chart: fat', carbs: 'Chart: carbs', sidebar: 'Sidebar active',
};

export interface Theme {
  preset: string;
  mode: 'dark' | 'light';
  colors: Colors;
  glass: boolean;
  glow: boolean;
  animations: boolean;
  density: 'comfortable' | 'compact';
}

const make = (primary: string, secondary: string, accent: string, background: string, card: string, border: string): Colors => ({
  primary, secondary, accent, background, card, border, text: '#e8eefc', button: primary,
  protein: '#38bdf8', fat: '#fb9d4b', carbs: '#22d3a0', sidebar: primary,
});
const LIGHT_BASE = { background: '#f2f5fb', card: '#ffffff', border: '#d5ddec', text: '#14203a' };

export const PRESETS: { name: string; mode: 'dark' | 'light'; colors: Colors }[] = [
  { name: 'Default Blue', mode: 'dark', colors: make('#2563eb', '#7c3aed', '#22d3ee', '#050b1a', '#0c1630', '#1f3361') },
  { name: 'Cyber Blue', mode: 'dark', colors: make('#0284c7', '#2563eb', '#00e5ff', '#020d18', '#071b2e', '#0e4a6e') },
  { name: 'Purple', mode: 'dark', colors: make('#7c3aed', '#c026d3', '#a78bfa', '#0b0618', '#170d2e', '#3b2370') },
  { name: 'Neon', mode: 'dark', colors: make('#c026d3', '#4f46e5', '#39ff88', '#07040f', '#120a22', '#4a1d6b') },
  { name: 'Ocean', mode: 'dark', colors: make('#0e7490', '#1d4ed8', '#2dd4bf', '#031316', '#082329', '#13505c') },
  { name: 'Green Tech', mode: 'dark', colors: make('#15803d', '#0f766e', '#4ade80', '#04110a', '#0a2014', '#18492c') },
  { name: 'Sunset', mode: 'dark', colors: make('#c2410c', '#be185d', '#fbbf24', '#150a07', '#25110d', '#5c2a1c') },
  { name: 'Rose', mode: 'dark', colors: make('#e11d48', '#9333ea', '#fb7185', '#14060c', '#240c17', '#5b1c34') },
  { name: 'Midnight', mode: 'dark', colors: make('#4f46e5', '#334155', '#818cf8', '#020308', '#0a0d17', '#1e2438') },
  { name: 'Light Professional', mode: 'light', colors: { ...make('#1d4ed8', '#6d28d9', '#0369a1', '', '', ''), ...LIGHT_BASE, protein: '#0284c7', fat: '#c2410c', carbs: '#047857' } },
];

export const fromPreset = (name: string, current?: Theme): Theme => {
  const p = PRESETS.find((x) => x.name === name) ?? PRESETS[0];
  return {
    glass: true, glow: true, animations: true, density: 'comfortable', ...current,
    preset: p.name, mode: p.mode, colors: { ...p.colors },
  };
};

/** Switching mode swaps the neutral colours and keeps the accent colours. */
export function withMode(theme: Theme, mode: Theme['mode']): Theme {
  if (theme.mode === mode) return theme;
  const preset = PRESETS.find((x) => x.name === theme.preset) ?? PRESETS[0];
  const source = mode === 'light' ? LIGHT_BASE : preset.mode === 'dark' ? preset.colors : PRESETS[0].colors;
  const { background, card, border, text } = source;
  return { ...theme, mode, colors: { ...theme.colors, background, card, border, text } };
}

export const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
export const readableOn = (bg: string) => (contrast(bg, '#ffffff') >= contrast(bg, '#000000') ? '#ffffff' : '#000000');

/** Returns the text colour actually used, replacing unreadable choices with black or white. */
export function safeText({ text, card, background }: Colors) {
  if (contrast(text, card) >= 4.5 && contrast(text, background) >= 4.5) return text;
  return readableOn(card);
}

/** Shades a colour toward black or white until it is legible as text on the given background. */
export function legible(color: string, bg: string) {
  const target = readableOn(bg);
  let out = color;
  for (let t = 0.1; contrast(out, bg) < 4.5 && t <= 1; t += 0.1) {
    out = '#' + [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * (1 - t) + parseInt(target.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  }
  return out;
}

export function applyTheme(theme: Theme, root: HTMLElement) {
  const c = theme.colors;
  for (const key of COLOR_KEYS) root.style.setProperty(`--${key}`, c[key]);
  const text = safeText(c);
  root.style.setProperty('--text', text);
  // Page background must stay readable too.
  if (contrast(text, c.background) < 4.5) root.style.setProperty('--background', c.card);
  root.style.setProperty('--accent', legible(c.accent, c.card));
  root.style.setProperty('--on-button', readableOn(c.button));
  root.style.setProperty('--on-sidebar', readableOn(c.sidebar));
  root.dataset.mode = theme.mode;
  root.dataset.glass = String(theme.glass);
  root.dataset.glow = String(theme.glow);
  root.dataset.animations = String(theme.animations);
  root.dataset.density = theme.density;
  root.style.colorScheme = theme.mode;
}

export function parseTheme(raw: unknown): Theme | null {
  const t = raw as Partial<Theme> | null;
  if (!t || typeof t !== 'object' || !t.colors || !COLOR_KEYS.every((k) => isHex(t.colors![k]))) return null;
  return {
    preset: PRESETS.some((p) => p.name === t.preset) ? t.preset! : PRESETS[0].name,
    mode: t.mode === 'light' ? 'light' : 'dark',
    colors: Object.fromEntries(COLOR_KEYS.map((k) => [k, t.colors![k]])) as Colors,
    glass: t.glass !== false, glow: t.glow !== false, animations: t.animations !== false,
    density: t.density === 'compact' ? 'compact' : 'comfortable',
  };
}
