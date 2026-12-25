import { createContext, type ReactNode, useContext, useRef, useState } from 'react';
import { type Credentials, PROVIDERS, streamChat } from '../services/ai';
import { useApp, useTargets } from './AppContext';
import { uid } from '../utils/data';
import { DIET_PRESETS, GOALS } from '../calculations/engine';

export interface Message { id: string; role: 'user' | 'assistant'; content: string; at: number; error?: string }
const blank: Credentials = { provider: 'gemini', model: PROVIDERS.gemini.model, endpoint: '', key: '' };

interface Ctx {
  creds: Credentials;
  connected: boolean;
  setCreds(c: Credentials): void;
  setConnected(v: boolean): void;
  clearCreds(): void;
  messages: Message[];
  busy: boolean;
  share: boolean;
  setShare(v: boolean): void;
  send(text: string): void;
  retry(): void;
  stop(): void;
  clearChat(): void;
}
const C = createContext<Ctx>(null!);
export const useAi = () => useContext(C);

/** The API key lives only in this React state: nothing here touches browser storage, so a refresh forgets it. */
export function AiProvider({ children }: { children: ReactNode }) {
  const { data } = useApp();
  const targets = useTargets();
  const [creds, setCredsState] = useState<Credentials>(blank);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(false);
  const abort = useRef<AbortController | null>(null);

  async function run(history: Message[]) {
    const reply: Message = { id: uid(), role: 'assistant', content: '', at: Date.now() };
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setMessages([...history, reply]);
    const patch = (p: (m: Message) => Partial<Message>) => setMessages((all) => all.map((m) => (m.id === reply.id ? { ...m, ...p(m) } : m)));
    const context = share && targets ? {
      weightKg: targets.weight, calories: Math.round(targets.calories), proteinG: Math.round(targets.protein),
      carbsG: Math.round(targets.carbs), fatG: Math.round(targets.fat), goal: GOALS[data.profile.goal],
      method: data.calc.method === 'video' ? 'weight-multiplier estimate' : 'Mifflin-St Jeor estimate',
      dietStyle: DIET_PRESETS[data.calc.dietPreset].label,
    } : undefined;
    // Failed exchanges are left out of what is sent to the provider.
    const sent = history.filter((m, i) => !m.error && m.content && !(m.role === 'user' && history[i + 1]?.error))
      .slice(-30).map(({ role, content }) => ({ role, content }));
    while (sent[0]?.role === 'assistant') sent.shift();
    try {
      await streamChat(creds, sent, context, controller.signal, (t) => patch((m) => ({ content: m.content + t })));
    } catch (e) {
      patch(() => ({ error: controller.signal.aborted ? 'Stopped.' : (e as Error).message }));
    } finally {
      if (abort.current === controller) { setBusy(false); abort.current = null; }
    }
  }

  const stop = () => abort.current?.abort();
  return (
    <C.Provider value={{
      creds, connected, messages, busy, share, setShare, setConnected, stop,
      setCreds: (c) => { setCredsState(c); if (c.key !== creds.key || c.model !== creds.model || c.provider !== creds.provider || c.endpoint !== creds.endpoint) setConnected(false); },
      clearCreds: () => { stop(); setCredsState((c) => ({ ...c, key: '' })); setConnected(false); },
      send: (text) => {
        if (!busy && connected && text.trim()) void run([...messages, { id: uid(), role: 'user', content: text.trim(), at: Date.now() }]);
      },
      retry: () => { if (!busy && connected && messages.at(-1)?.error) void run(messages.slice(0, -1)); },
      clearChat: () => { stop(); abort.current = null; setBusy(false); setMessages([]); },
    }}>{children}</C.Provider>
  );
}
