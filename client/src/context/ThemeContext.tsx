import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { applyTheme, fromPreset, parseTheme, type Theme, withMode } from '../themes/themes';

const STORE = 'nutrix.theme';
function load(): Theme | null {
  try { return parseTheme(JSON.parse(localStorage.getItem(STORE) ?? 'null')); } catch { return null; }
}

interface Ctx {
  theme: Theme;          // what is on screen (draft preview included)
  saved: Theme;          // last applied theme
  dirty: boolean;
  remember: boolean;
  preview(t: Theme): void;
  apply(): void;
  revert(): void;
  commit(t: Theme): void; // apply immediately, used by quick switchers
  toggleMode(): void;
  setRemember(v: boolean): void;
  restoreDefault(): void;
}
const C = createContext<Ctx>(null!);
export const useTheme = () => useContext(C);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load);
  const [saved, setSaved] = useState<Theme>(initial ?? fromPreset('Default Blue'));
  const [draft, setDraft] = useState<Theme | null>(null);
  const [remember, setRemember] = useState(initial !== null);
  const theme = draft ?? saved;

  useEffect(() => applyTheme(theme, document.documentElement), [theme]);
  useEffect(() => {
    try {
      if (remember) localStorage.setItem(STORE, JSON.stringify(saved));
      else localStorage.removeItem(STORE);
    } catch { /* storage unavailable */ }
  }, [saved, remember]);

  const commit = (t: Theme) => { setSaved(t); setDraft(null); };
  return (
    <C.Provider value={{
      theme, saved, dirty: draft !== null, remember, setRemember, commit,
      preview: setDraft,
      apply: () => draft && commit(draft),
      revert: () => setDraft(null),
      toggleMode: () => commit(withMode(theme, theme.mode === 'dark' ? 'light' : 'dark')),
      restoreDefault: () => commit(fromPreset('Default Blue', { ...saved, glass: true, glow: true, animations: true, density: 'comfortable' })),
    }}>{children}</C.Provider>
  );
}
