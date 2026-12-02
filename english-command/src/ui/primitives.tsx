import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';
import { formatDuration } from '../lib/dates';

/** Inline English text, isolated LTR. */
export function En({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <bdi dir="ltr" lang="en" className={`en ${className}`}>
      {children}
    </bdi>
  );
}

/** Block of English content (passages, questions). */
export function EnBlock({ children, className = '', as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'p' | 'h2' | 'h3' }) {
  const Tag = as;
  return (
    <Tag dir="ltr" lang="en" className={`en-block ${className}`}>
      {children}
    </Tag>
  );
}

export function PageHead({ kicker, title, desc, actions }: { kicker: string; title: string; desc?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <span className="page-kicker">{kicker}</span>
        <h1 className="page-title">{title}</h1>
        {desc && <p className="page-desc">{desc}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

export function Notice({ children, kind = 'info', icon = 'info' }: { children: ReactNode; kind?: 'info' | 'warn' | 'danger'; icon?: string }) {
  return (
    <div className={`notice ${kind === 'info' ? '' : kind}`} role={kind === 'danger' ? 'alert' : undefined}>
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}

export function Bar({ value, className = '', label }: { value: number; className?: string; label?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={`bar ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Ring({ value, size = 148, children, label }: { value: number; size?: number; children?: ReactNode; label: string }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="6" />
        {pct > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke="var(--gold)" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} style={{ transition: 'stroke-dasharray 600ms ease' }} />}
      </svg>
      <div className="center">{children}</div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, labelledBy = 'modal-title' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; labelledBy?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} ref={ref}>
        <div className="sheet-title">
          <span id={labelledBy}>{title}</span>
          <button className="icon-btn" onClick={onClose} aria-label="סגירה">
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function TimerBadge({ ms, warnBelow, big, label }: { ms: number; warnBelow?: number; big?: boolean; label?: string }) {
  const warn = warnBelow !== undefined && ms <= warnBelow;
  return (
    <span className={`timer ${warn ? 'warn' : ''} ${big ? 'big' : ''}`} role="timer" aria-label={label ?? 'טיימר'}>
      {!big && <Icon name="clock" size={14} />}
      {formatDuration(ms)}
    </span>
  );
}

export function StatTile({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="card stat">
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {sub && <span className="tiny faint">{sub}</span>}
    </div>
  );
}

/** Highlights keywords inside English text. */
export function Highlight({ text, keywords }: { text: string; keywords: string[] }) {
  const kws = keywords.map((k) => k.replace(/^"|"$/g, '')).filter((k) => k.length > 1);
  if (!kws.length) return <>{text}</>;
  const re = new RegExp(`(${kws.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        kws.some((k) => k.toLowerCase() === p.toLowerCase()) ? (
          <mark key={i} className="kw">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function Pct({ v }: { v: number | null }) {
  return <span className="num">{v === null ? '—' : `${Math.round(v * 100)}%`}</span>;
}
