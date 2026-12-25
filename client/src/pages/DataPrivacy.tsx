import { useState, useSyncExternalStore } from 'react';
import { Database, Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { useAi } from '../context/AiContext';
import { PageTitle, Panel, Toggle, useConfirm } from '../components/ui';
import { PROVIDERS } from '../services/ai';
import { sanitize, today } from '../utils/data';
import { parseTheme } from '../themes/themes';

export default function DataPrivacy() {
  const { data, persist, setPersist, replace, clear, update } = useApp();
  const { saved, commit, remember, setRemember, restoreDefault } = useTheme();
  const { clearCreds, clearChat, creds, connected, messages } = useAi();
  const online = useSyncExternalStore(
    (notify) => { addEventListener('online', notify); addEventListener('offline', notify); return () => { removeEventListener('online', notify); removeEventListener('offline', notify); }; },
    () => navigator.onLine,
  );
  const bytes = (persist ? new Blob([JSON.stringify(data)]).size : 0) + (remember ? new Blob([JSON.stringify(saved)]).size : 0);
  const status: [string, string][] = [
    ['Storage mode', 'Local only: this browser on this device'],
    ['Saved data location', `Browser storage for ${location.origin}`],
    ['Saved data size', bytes ? `about ${(bytes / 1024).toFixed(1)} KB` : 'Nothing saved'],
    ['Database and cache', 'None. NUTRIX AI creates no database, media or cache files.'],
    ['AI provider', connected ? `${PROVIDERS[creds.provider].label}: messages you send leave this computer` : 'Not connected'],
    ['API key', creds.key ? `In memory only (${creds.key.length >= 12 ? `ends in ${creds.key.slice(-4)}` : 'hidden'})` : 'None entered. Keys are never stored.'],
    ['Network', online ? 'Online' : 'Offline (AI will not work)'],
  ];
  const records = [
    { key: 'meals', label: 'Meals', count: data.meals.length },
    { key: 'progress', label: 'Progress entries', count: data.progress.length },
    { key: 'history', label: 'Calculations', count: data.history.length },
  ] as const;
  const confirm = useConfirm();
  const [message, setMessage] = useState('');

  const download = () => {
    const blob = new Blob([JSON.stringify({ app: 'nutrix-ai', version: 1, data: sanitize(data), theme: saved }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `nutrix-data-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  async function load(file?: File) {
    if (!file) return;
    try {
      if (file.size > 3_000_000) throw new Error();
      const json = JSON.parse(await file.text());
      if (json?.app !== 'nutrix-ai') throw new Error();
      confirm('Replace your current data with the imported file?', () => {
        replace(sanitize(json.data));
        const theme = parseTheme(json.theme);
        if (theme) commit(theme);
        setMessage('Data imported.');
      });
    } catch { setMessage('That file is not a valid NUTRIX AI export.'); }
  }

  return (
    <>
      <PageTitle title="Privacy & Storage" sub="Guest Mode: no account and no database." />
      <Panel title="Status" icon={Database}>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[12rem_1fr]">
          {status.map(([k, v]) => <div key={k} className="contents"><dt className="font-semibold">{k}</dt><dd className="muted min-w-0 break-words" data-testid={`status-${k}`}>{v}</dd></div>)}
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          {records.map((r) => (
            <button key={r.key} className="btn-ghost" disabled={!r.count} onClick={() => confirm(`Delete all ${r.label.toLowerCase()} (${r.count})? This cannot be undone.`, () => update(r.key, []))}><Trash2 size={14} />{r.label} ({r.count})</button>
          ))}
          <button className="btn-ghost" disabled={!messages.length} onClick={() => confirm('Clear the AI conversation?', clearChat)}><Trash2 size={14} />Chat messages ({messages.length})</button>
        </div>
        {connected && <p className="alert mt-3">{PROVIDERS[creds.provider].label} may process or retain what you send under its own privacy policy.</p>}
      </Panel>
      <div className="grid-gap items-start lg:grid-cols-2">
        <Panel title="Saving" icon={Database}>
          <Toggle label="Save preferences, meals, progress and history on this device" checked={persist} onChange={setPersist} />
          <Toggle label="Save theme on this device" checked={remember} onChange={setRemember} />
          <p className="muted mt-2 text-sm">Saved data stays in this browser, unencrypted, so avoid saving on a shared computer. Turning saving off removes the stored copy.</p>
          <table className="mt-3 w-full text-sm">
            <tbody>
              <tr><th className="text-left">Temporary (gone on refresh)</th><td>API key, connection, chat{!persist && ', your entries'}{!remember && ', theme'}</td></tr>
              <tr><th className="text-left">Saved on this device</th><td>{[persist && 'profile, settings, meals, progress, history', remember && 'theme'].filter(Boolean).join(', ') || 'Nothing'}</td></tr>
            </tbody>
          </table>
        </Panel>
        <Panel title="Your data" icon={Download}>
          <div className="flex flex-wrap gap-2">
            <button className="btn" onClick={download}><Download size={15} />Export data</button>
            <label className="btn-ghost focus-within:outline-2"><Upload size={15} />Import data
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button className="btn-ghost" onClick={() => confirm('Delete all app data, including saved copies, chat and API key? This cannot be undone.', () => {
              clear(); clearCreds(); clearChat(); setRemember(false); restoreDefault(); setMessage('All application data cleared.');
            })}><Trash2 size={15} />Clear application data</button>
          </div>
          <p className="muted mt-2 text-sm">Exports never include API keys or chat messages.</p>
          <p role="status" className="mt-2 text-sm">{message}</p>
        </Panel>
      </div>
      <Panel title="Privacy information" icon={ShieldCheck}>
        <p className="text-sm">NUTRIX AI has no analytics and no accounts. Your entries stay in your browser. Data leaves your computer only when you use the AI features: your messages (and calculator results, if you allow it) go to the provider you chose, which may process or retain them under its own privacy policy. NUTRIX AI itself does not persist API keys. Saved data is not encrypted, and software running under your Windows account or an administrator could read it.</p>
      </Panel>
    </>
  );
}
