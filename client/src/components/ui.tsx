import { createContext, type ReactNode, useContext, useEffect, useId, useRef, useState } from 'react';
import { Info, type LucideIcon } from 'lucide-react';

export function Panel({ title, icon: Icon, actions, children, className = '' }: { title?: string; icon?: LucideIcon; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      {title && (
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">{Icon && <Icon size={18} style={{ color: 'var(--accent)' }} aria-hidden />}{title}</h2>
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return <div><h1 className="text-2xl font-bold">{title}</h1><p className="muted text-sm">{sub}</p></div>;
}

export function Field({ label, error, children }: { label: string; error?: string; children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label className="label" htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-e` : undefined })}
      {error && <p id={`${id}-e`} role="alert" className="mt-1 text-xs text-red-400">{error}</p>}
    </div>
  );
}

/** Keeps what the user is typing, and passes the number on (NaN when blank, which validation reports). */
export function NumberInput({ value, onChange, ...rest }: { value: number; onChange(v: number): void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(Number.isFinite(value) ? String(value) : '');
  useEffect(() => {
    setText((t) => (Object.is(t === '' ? NaN : Number(t), value) ? t : Number.isFinite(value) ? String(value) : ''));
  }, [value]);
  return <input {...rest} className="input" type="number" value={text} onChange={(e) => { setText(e.target.value); onChange(e.target.value === '' ? NaN : Number(e.target.value)); }} />;
}

export function Tip({ text }: { text: string }) {
  return (
    <span tabIndex={0} role="button" className="tap group relative inline-flex items-center justify-end align-middle" aria-label={text}>
      <Info size={14} className="muted" aria-hidden />
      <span role="tooltip" className="pointer-events-none absolute bottom-full right-0 z-30 mb-1 hidden w-52 rounded-lg border p-2 text-xs font-normal group-hover:block group-focus:block" style={{ background: 'var(--card)', borderColor: 'var(--border)' }}>{text}</span>
    </span>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-sm">
      <span>{label}</span>
      <input type="checkbox" className="h-4 w-4 shrink-0" style={{ accentColor: 'var(--primary)' }} checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function Empty({ icon: Icon, text, children }: { icon: LucideIcon; text: string; children?: ReactNode }) {
  return <div className="muted flex flex-col items-center gap-2 py-8 text-center text-sm"><Icon size={28} aria-hidden /><p>{text}</p>{children}</div>;
}

type Ask = (message: string, action: () => void) => void;
const ConfirmContext = createContext<Ask>(() => {});
export const useConfirm = () => useContext(ConfirmContext);
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ message: string; action: () => void } | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (pending) ref.current?.showModal(); else ref.current?.close(); }, [pending]);
  return (
    <ConfirmContext.Provider value={(message, action) => setPending({ message, action })}>
      {children}
      <dialog ref={ref} onClose={() => setPending(null)} aria-label="Confirm action">
        <p className="mb-4">{pending?.message}</p>
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" autoFocus onClick={() => setPending(null)}>Cancel</button>
          <button className="btn" onClick={() => { pending?.action(); setPending(null); }}>Confirm</button>
        </div>
      </dialog>
    </ConfirmContext.Provider>
  );
}
