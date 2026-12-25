import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, RotateCcw, Send, ShieldCheck, Square, Trash2 } from 'lucide-react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useAi } from '../context/AiContext';
import { useTargets } from '../context/AppContext';
import { useConfirm } from './ui';
import { PROVIDERS } from '../services/ai';

const QUESTIONS = ['Explain my calorie and macro targets', 'Why does protein matter?', 'Suggest a high-protein breakfast', 'What can I use instead of white rice?'];

export default function Chat({ preview = false }: { preview?: boolean }) {
  const { creds, connected, messages, busy, send, retry, stop, clearChat, share, setShare } = useAi();
  const targets = useTargets();
  const confirm = useConfirm();
  const [text, setText] = useState('');
  const [copied, setCopied] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [messages]);
  const submit = (value = text) => { if (!busy && connected && value.trim()) { send(value); setText(''); } };

  return (
    <div className="flex h-full min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="rounded-full border px-2 py-0.5" style={{ borderColor: connected ? 'var(--carbs)' : 'var(--border)' }}>{connected ? 'Connected' : 'Not connected'}</span>
        {!preview && <button className="btn-ghost" disabled={!messages.length} onClick={() => confirm('Clear this conversation?', clearChat)}><Trash2 size={14} />Clear</button>}
      </div>
      <div ref={box} className={`flex-1 space-y-3 overflow-y-auto pr-1 ${preview ? 'max-h-72 min-h-40' : 'h-[52vh] min-h-64'}`} aria-live="polite">
        {!connected && <p className="alert">The assistant needs your own AI API key. <Link className="font-semibold underline" to="/ai-settings">Connect a provider</Link>. Everything else works without one.</p>}
        {!messages.length && (
          <div className="flex flex-wrap gap-2 pt-2">
            {QUESTIONS.map((q) => <button key={q} className="btn-ghost text-left" disabled={!connected} onClick={() => submit(q)}>{q}</button>)}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : ''}>
            <div className="max-w-[90%] rounded-2xl px-3 py-2 text-sm break-words" style={m.role === 'user' ? { background: 'var(--button)', color: 'var(--on-button)' } : { border: '1px solid var(--border)' }}>
              {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.content}</p> : (
                <div className="prose-chat">
                  {/* Images are dropped so a reply cannot load remote URLs. */}
                  <Markdown remarkPlugins={[remarkGfm]} disallowedElements={['img']} components={{ a: (p) => <a {...p} target="_blank" rel="noreferrer noopener" className="underline" /> }}>{m.content}</Markdown>
                  {busy && i === messages.length - 1 && !m.content && <span role="status" className="muted">Thinking…</span>}
                </div>
              )}
              {m.error && <p role="alert" className="mt-1 text-red-400">{m.error}</p>}
              <div className="mt-1 flex items-center justify-end gap-3 text-[11px] opacity-75">
                {m.role === 'assistant' && m.content && (
                  <button className="tap flex cursor-pointer items-center justify-center gap-1" onClick={() => navigator.clipboard.writeText(m.content).then(() => setCopied(m.id), () => setCopied(''))}>
                    <Copy size={12} />{copied === m.id ? 'Copied' : 'Copy'}
                  </button>
                )}
                {m.error && i === messages.length - 1 && <button className="tap flex cursor-pointer items-center justify-center gap-1" disabled={!connected} onClick={retry}><RotateCcw size={12} />Retry</button>}
                <time>{new Date(m.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
              </div>
            </div>
          </div>
        ))}
      </div>
      {connected && <p className="alert !text-xs">Messages you send leave this computer and go to {PROVIDERS[creds.provider].label}.</p>}
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" checked={share && !!targets} disabled={!targets} onChange={(e) => setShare(e.target.checked)} />
        Share my calculator results with the AI provider
      </label>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input className="input" aria-label="Message the assistant" placeholder="Ask something…" maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
        {busy
          ? <button type="button" className="btn" onClick={stop} aria-label="Stop response"><Square size={16} /></button>
          : <button className="btn" disabled={!connected || !text.trim()} aria-label="Send"><Send size={16} /></button>}
      </form>
      <p className="muted flex items-center justify-center gap-1 text-[11px]"><ShieldCheck size={12} />Your API key is never saved. Your provider's privacy policy covers what you send.</p>
    </div>
  );
}
