import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { calculate, type CalcOutcome } from '../calculations/engine';
import type { AppData } from '../types';
import { emptyData, sanitize } from '../utils/data';

const STORE = 'nutrix.data';
function load(): AppData | null {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch { return null; }
}

interface Ctx {
  data: AppData;
  outcome: CalcOutcome;
  persist: boolean;
  setPersist(v: boolean): void;
  update<K extends keyof AppData>(key: K, value: AppData[K]): void;
  replace(d: AppData): void;
  clear(): void;
  storageError: boolean;
}
const C = createContext<Ctx>(null!);
export const useApp = () => useContext(C);

export function AppProvider({ children }: { children: ReactNode }) {
  const [initial] = useState(load);
  const [data, setData] = useState<AppData>(initial ?? emptyData);
  const [persist, setPersist] = useState(initial !== null);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    try {
      if (persist) localStorage.setItem(STORE, JSON.stringify(data));
      else localStorage.removeItem(STORE);
      setStorageError(false);
    } catch { setStorageError(true); }
  }, [data, persist]);

  const outcome = useMemo(() => calculate(data.profile, data.calc), [data.profile, data.calc]);
  return (
    <C.Provider value={{
      data, outcome, persist, setPersist, storageError,
      update: (key, value) => setData((d) => ({ ...d, [key]: value })),
      replace: setData,
      clear: () => { setData(emptyData()); setPersist(false); },
    }}>{children}</C.Provider>
  );
}

/** Calculator result only when it describes a possible set of targets. */
export function useTargets() {
  const { outcome } = useApp();
  return outcome.ok && outcome.result.feasible ? outcome.result : null;
}
