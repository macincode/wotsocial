'use client';
import { AlertTriangle, CheckCircle2, CircleSlash, Clock, OctagonAlert, XCircle } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

// ---------------------------------------------------------------- page layout
/** Serif page title + subtitle + right-aligned actions, then the content column. */
export function Page({ title, eyebrow, sub, actions, children }: {
  title: string; eyebrow?: string; sub?: ReactNode; actions?: ReactNode; children: ReactNode;
}) {
  return (
    <>
      <div className="topbar">
        <div>
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="page-title">{title}</h1>
          {sub && <p className="page-sub">{sub}</p>}
        </div>
        {actions && <div className="toolbar">{actions}</div>}
      </div>
      <div className="content">{children}</div>
    </>
  );
}

export function Card({ title, sub, actions, children, pad = true, className = '' }: {
  title?: ReactNode; sub?: ReactNode; actions?: ReactNode; children: ReactNode; pad?: boolean; className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-h">
          <div>
            {title && <h2 className="card-t">{title}</h2>}
            {sub && <div className="card-s">{sub}</div>}
          </div>
          {actions}
        </div>
      )}
      {pad ? <div className="card-b">{children}</div> : children}
    </section>
  );
}

/** KPI tile: small label, serif tabular value, muted detail. */
export function Stat({ label, value, detail, icon }: { label: string; value: ReactNode; detail?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="card stat">
      <div className="stat-l">{icon}{label}</div>
      <div className="stat-v">{value}</div>
      {detail && <div className="stat-d">{detail}</div>}
    </div>
  );
}

export function Loading() { return <div className="empty">Loading…</div>; }
export function Empty({ children }: { children: ReactNode }) { return <div className="empty">{children}</div>; }
export function ErrorBox({ error }: { error: string | null }) { return error ? <div className="error-box" role="alert">{error}</div> : null; }

export function Modal({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="card-h"><h2 className="card-t">{title}</h2><button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">✕</button></div>
        <div className="card-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

/** Segmented control (tabs). */
export function Segmented<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- status badges (icon + label, never colour alone)
const ICON = { good: CheckCircle2, warning: AlertTriangle, serious: OctagonAlert, critical: XCircle, info: Clock, neutral: CircleSlash };
export type Tone = keyof typeof ICON | 'accent';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  const Icon = tone === 'accent' ? null : ICON[tone];
  return <span className={`badge plain ${tone === 'neutral' ? '' : `b-${tone}`}`}>{Icon && <Icon size={12} aria-hidden="true" />}{children}</span>;
}

/** Progress / utilisation bar. Pass a status colour token. */
export function Meter({ value, tone = 'good', label }: { value: number; tone?: 'good' | 'warning' | 'serious' | 'critical' | 'accent'; label?: string }) {
  return (
    <div className="meter" role="meter" aria-label={label} aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.min(100, Math.max(0, value * 100))}%`, background: `var(--${tone})` }} />
    </div>
  );
}

// ---------------------------------------------------------------- formatters
export const usd = (n: number | null | undefined, digits?: number) => {
  const v = Number(n ?? 0);
  const d = digits ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 1 ? 2 : 4);
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d, maximumFractionDigits: d });
};
export const compact = (n: number | null | undefined) => Number(n ?? 0).toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });
export const pct = (n: number | null | undefined, digits = 0) => (n == null ? '—' : `${(n * 100).toFixed(digits)}%`);
export const ago = (iso: string | null | undefined) => {
  if (!iso) return 'never';
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return `${Math.max(1, Math.round(s))}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};
export const initials = (name?: string | null) =>
  (name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
