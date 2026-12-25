import { useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, RefreshCw, Search, Clock3 } from 'lucide-react';
import { useAi } from '../context/AiContext';
import { Field, PageTitle, Panel } from '../components/ui';
import { listModels, type ProviderId, PROVIDERS, testConnection } from '../services/ai';

export default function AiSettings() {
  const { creds, setCreds, connected, setConnected, clearCreds } = useAi();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [modelSearch, setModelSearch] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null);
  const filteredModels = models.filter((model) => model.toLowerCase().includes(modelSearch.trim().toLowerCase()));

  const change = (patch: Partial<typeof creds>) => { setCreds({ ...creds, ...patch }); setStatus(null); };
  const missing = () =>
    !creds.key.trim() ? 'Enter your API key first.' : creds.provider === 'custom' && !creds.endpoint.trim() ? 'Enter the custom endpoint URL.' : '';

  async function run(kind: 'models' | 'test' | 'connect') {
    const problem = missing() || (kind !== 'models' && !creds.model.trim() ? 'Choose or type a model name. "Load models" lists what your key can use.' : '');
    if (problem) return setStatus({ ok: false, text: problem });
    setBusy(kind);
    setStatus(null);
    try {
      if (kind === 'models') {
        const found = await listModels(creds);
        setModels(found);
        setLastRefreshed(new Date().toLocaleString());
        setStatus({ ok: true, text: found.length ? `${found.length} models returned by ${PROVIDERS[creds.provider].label}.` : 'The provider returned no models for this API key.' });
      } else {
        await testConnection(creds);
        if (kind === 'connect') setConnected(true);
        setStatus({ ok: true, text: kind === 'connect' ? 'Connected.' : 'Test passed: the model answered. Press Connect to use it.' });
      }
    } catch (e) {
      if (kind !== 'models') setConnected(false);
      setStatus({ ok: false, text: (e as Error).message });
    } finally { setBusy(''); }
  }

  return (
    <>
      <PageTitle title="AI API Settings" sub="Optional. The calculator and trackers work without a key." />
      <div className="grid-gap items-start lg:grid-cols-[2fr_1fr]">
        <Panel title="Provider" icon={KeyRound} actions={<span className="text-sm" data-testid="ai-status">Status: <strong>{busy ? 'Working…' : connected ? 'Connected' : 'Disconnected'}</strong></span>}>
          <form className="space-y-3" autoComplete="off" onSubmit={(e) => { e.preventDefault(); void run('connect'); }}>
            <fieldset disabled={!!busy} className="space-y-3">
              <Field label="Provider">
                {(a) => <select {...a} className="input" value={creds.provider} onChange={(e) => {
                  const provider = e.target.value as ProviderId;
                  setModels([]);
                  setModelSearch('');
                  setLastRefreshed(null);
                  // A key belongs to one provider, so it is cleared when switching.
                  change({ provider, model: PROVIDERS[provider].model, endpoint: '', key: '' });
                }}>{Object.entries(PROVIDERS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
              </Field>
              {creds.provider === 'custom' && (
                <Field label="Endpoint base URL (public https, for example https://api.example.com/v1)">
                  {(a) => <input {...a} className="input" type="url" value={creds.endpoint} onChange={(e) => change({ endpoint: e.target.value })} />}
                </Field>
              )}
              <Field label="API key">
                {(a) => (
                  <div className="flex gap-2">
                    {/* Not type=password, so browsers do not offer to save the key. */}
                    <input {...a} className="input" type="text" autoComplete="off" spellCheck={false} data-1p-ignore data-lpignore="true" style={show ? undefined : ({ WebkitTextSecurity: 'disc' } as React.CSSProperties)} value={creds.key} onChange={(e) => change({ key: e.target.value })} />
                    <button type="button" className="btn-ghost" onClick={() => setShow(!show)} aria-label={show ? 'Hide API key' : 'Show API key'}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
                  </div>
                )}
              </Field>
              <Field label="Model ID (you can also enter one manually)">
                {(a) => <input {...a} className="input" value={creds.model} placeholder="Enter or select a model ID" onChange={(e) => change({ model: e.target.value })} />}
              </Field>
              <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">Available models</p>
                    <p className="muted text-xs">Fetches the models returned by your selected provider and API key.</p>
                  </div>
                  <button type="button" className="btn-ghost inline-flex items-center gap-2" disabled={!!busy} onClick={() => void run('models')}>
                    <RefreshCw size={15} className={busy === 'models' ? 'animate-spin' : ''} />
                    {busy === 'models' ? 'Checking…' : 'Refresh available models'}
                  </button>
                </div>
                {lastRefreshed && (
                  <p className="muted flex items-center gap-1 text-xs"><Clock3 size={13} /> Last checked: {lastRefreshed}</p>
                )}
                {models.length > 0 ? (
                  <>
                    <div className="relative">
                      <Search size={15} className="muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                      <input className="input pl-9" value={modelSearch} onChange={(e) => setModelSearch(e.target.value)} placeholder="Search returned model IDs…" aria-label="Search available models" />
                    </div>
                    <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border border-[var(--border)] p-2" role="listbox" aria-label="Available models">
                      {filteredModels.length ? filteredModels.map((m) => (
                        <button key={m} type="button" className={`w-full rounded-md px-3 py-2 text-left text-sm hover:bg-[var(--surface-2)] ${creds.model === m ? 'bg-[var(--surface-2)] font-semibold' : ''}`} onClick={() => change({ model: m })}>
                          <span className="break-all">{m}</span>
                          {creds.model === m && <span className="muted ml-2 text-xs">Selected</span>}
                        </button>
                      )) : <p className="muted p-2 text-sm">No matching model IDs.</p>}
                    </div>
                    <p className="muted text-xs">Showing {filteredModels.length} of {models.length}. A listed model is not guaranteed to support chat; use Test connection to verify it.</p>
                  </>
                ) : (
                  <p className="muted text-sm">{busy === 'models' ? 'Contacting the provider…' : 'No live model list loaded yet. Refresh to check what your API key can access.'}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost" onClick={() => void run('test')}>Test connection</button>
                {connected
                  ? <button type="button" className="btn" onClick={() => { clearCreds(); setStatus({ ok: true, text: 'Disconnected and key cleared.' }); }}>Disconnect</button>
                  : <button className="btn">Connect</button>}
                <button type="button" className="btn-ghost" onClick={() => { clearCreds(); setModels([]); setLastRefreshed(null); setModelSearch(''); setStatus({ ok: true, text: 'Temporary credentials cleared.' }); }}>Clear credentials</button>
              </div>
            </fieldset>
            {status && <p role="status" className={status.ok ? 'text-sm' : 'alert'}>{status.text}</p>}
          </form>
        </Panel>
        <Panel title="How your key is handled" icon={ShieldCheck}>
          <ul className="muted list-disc space-y-2 pl-4 text-sm">
            <li>Held only in this tab's memory. Refreshing the page erases it.</li>
            <li>Never written to browser storage, cookies, files, logs or exports.</li>
            <li>Sent to your local NUTRIX server, which forwards it to the provider for that one request.</li>
            <li>The provider may process or keep your prompts under its own privacy policy.</li>
            <li>Test and Connect send a tiny real request, which your provider may bill.</li>
          </ul>
        </Panel>
      </div>
    </>
  );
}
