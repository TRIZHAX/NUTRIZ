import { useEffect, useRef, useState } from 'react';
import { Eye, Palette, Pipette, SlidersHorizontal } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { PageTitle, Panel, Toggle } from '../components/ui';
import { COLOR_KEYS, COLOR_LABELS, type ColorKey, fromPreset, isHex, PRESETS, safeText, type Theme, withMode } from '../themes/themes';

function ColorField({ name, value, onChange }: { name: ColorKey; value: string; onChange(v: string): void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const label = COLOR_LABELS[name];
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex gap-2">
        <input type="color" aria-label={`${label} picker`} className="h-9 w-10 shrink-0 cursor-pointer rounded bg-transparent" value={value} onChange={(e) => onChange(e.target.value)} />
        <input className="input font-mono" aria-label={`${label} HEX`} maxLength={7} value={text} aria-invalid={!isHex(text)}
          onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setText(v); if (isHex(v)) onChange(v.toLowerCase()); }}
          onBlur={() => setText(value)} />
      </div>
    </div>
  );
}

export default function ThemeSettings() {
  const { theme, dirty, preview, apply, revert, remember, setRemember, restoreDefault } = useTheme();
  // Leaving the page discards a preview that was not applied.
  const revertRef = useRef(revert);
  revertRef.current = revert;
  useEffect(() => () => revertRef.current(), []);
  const set = (patch: Partial<Theme>) => preview({ ...theme, ...patch });

  return (
    <>
      <PageTitle title="Theme Settings" sub="Changes preview across the whole app instantly. Apply to keep them." />
      <div className="panel sticky top-2 z-10 flex flex-wrap items-center gap-2" style={{ background: 'var(--card)' }}>
        <button className="btn" disabled={!dirty} onClick={apply}>Apply</button>
        <button className="btn-ghost" disabled={!dirty} onClick={revert}>Reset</button>
        <button className="btn-ghost" onClick={restoreDefault}>Restore default theme</button>
        <span role="status" className="muted text-sm">{dirty ? 'Previewing unapplied changes' : 'All changes applied'}</span>
      </div>
      <Panel title="Preset themes" icon={Palette}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {PRESETS.map((p) => (
            <button key={p.name} aria-pressed={theme.preset === p.name} onClick={() => preview(fromPreset(p.name, theme))} className="cursor-pointer rounded-xl border-2 p-3 text-left text-sm font-semibold"
              style={{ background: p.colors.card, color: p.colors.text, borderColor: theme.preset === p.name ? p.colors.accent : p.colors.border }}>
              <span className="mb-2 flex gap-1">{[p.colors.primary, p.colors.secondary, p.colors.accent].map((c) => <span key={c} className="h-4 w-4 rounded-full" style={{ background: c }} />)}</span>
              {p.name}
            </button>
          ))}
        </div>
      </Panel>
      <div className="grid-gap items-start lg:grid-cols-[2fr_1fr]">
        <Panel title="Custom colors" icon={Pipette}>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {COLOR_KEYS.map((k) => <ColorField key={k} name={k} value={theme.colors[k]} onChange={(v) => {
              const colors = { ...theme.colors, [k]: v };
              // Button and sidebar colours follow Primary until they are customised separately.
              if (k === 'primary') for (const linked of ['button', 'sidebar'] as const) if (theme.colors[linked] === theme.colors.primary) colors[linked] = v;
              set({ colors });
            }} />)}
          </div>
          {safeText(theme.colors) !== theme.colors.text && <p role="alert" className="alert mt-3">That text color is hard to read on these backgrounds, so a readable one is being used instead.</p>}
        </Panel>
        <div className="stack">
          <Panel title="Appearance" icon={SlidersHorizontal}>
            <div className="mb-2 flex gap-2" role="group" aria-label="Mode">
              {(['dark', 'light'] as const).map((m) => <button key={m} aria-pressed={theme.mode === m} className={`${theme.mode === m ? 'btn' : 'btn-ghost'} flex-1 capitalize`} onClick={() => preview(withMode(theme, m))}>{m} mode</button>)}
            </div>
            <Toggle label="Glass effect" checked={theme.glass} onChange={(glass) => set({ glass })} />
            <Toggle label="Background glow" checked={theme.glow} onChange={(glow) => set({ glow })} />
            <Toggle label="Animations" checked={theme.animations} onChange={(animations) => set({ animations })} />
            <div className="my-2 flex gap-2" role="group" aria-label="Layout density">
              {(['comfortable', 'compact'] as const).map((d) => <button key={d} aria-pressed={theme.density === d} className={`${theme.density === d ? 'btn' : 'btn-ghost'} flex-1 capitalize`} onClick={() => set({ density: d })}>{d}</button>)}
            </div>
            <Toggle label="Save theme on this device" checked={remember} onChange={setRemember} />
          </Panel>
          <Panel title="Live preview" icon={Eye}>
            <p className="mb-2 text-sm">Sample text with <span style={{ color: 'var(--accent)' }}>accent</span>.</p>
            <button className="btn mb-2" type="button">Button</button>
            <div className="mb-2 rounded-lg px-3 py-1.5 text-sm" style={{ background: 'var(--sidebar)', color: 'var(--on-sidebar)' }}>Active sidebar item</div>
            <div className="flex h-3 overflow-hidden rounded-full"><div className="w-1/3" style={{ background: 'var(--protein)' }} /><div className="w-1/4" style={{ background: 'var(--fat)' }} /><div className="flex-1" style={{ background: 'var(--carbs)' }} /></div>
            <div className="mt-2 h-2 rounded-full" style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }} />
          </Panel>
        </div>
      </div>
    </>
  );
}
