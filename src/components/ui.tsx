import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cx, pct } from '../utils/format';

export function Page({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, subtitle, action, children, className }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-2xl border border-[#e6eaf0] bg-white p-4 shadow-sm', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold">{title}</h2>}
            {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, tone = 'neutral' }: { label: string; value: string; hint?: string; tone?: 'good' | 'warn' | 'bad' | 'neutral' }) {
  const color = tone === 'bad' ? 'text-rose-700' : tone === 'warn' ? 'text-amber-700' : tone === 'good' ? 'text-emerald-700' : 'text-ink';
  return (
    <div className="rounded-2xl border border-[#e6eaf0] bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={cx('mt-1 text-2xl font-semibold', color)}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

const TONES = {
  good: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  warn: 'bg-amber-50 text-amber-900 ring-amber-200',
  bad: 'bg-rose-50 text-rose-800 ring-rose-200',
  info: 'bg-sky-50 text-sky-900 ring-sky-200',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
};

export function Pill({ children, tone = 'neutral' }: { children: ReactNode; tone?: keyof typeof TONES }) {
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset', TONES[tone])}>{children}</span>;
}

export function Button({ children, onClick, to, kind = 'primary', type = 'button', disabled }: { children: ReactNode; onClick?: () => void; to?: string; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; type?: 'button' | 'submit'; disabled?: boolean }) {
  const cls = cx(
    'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40',
    kind === 'primary' && 'bg-accent text-white hover:bg-orange-600',
    kind === 'secondary' && 'border border-[#d7dee8] bg-white text-ink hover:bg-slate-50',
    kind === 'ghost' && 'text-slate-600 hover:bg-slate-100',
    kind === 'danger' && 'bg-rose-700 text-white hover:bg-rose-800',
  );
  if (to) return <Link className={cls} to={to}>{children}</Link>;
  return <button className={cls} type={type} onClick={onClick} disabled={disabled}>{children}</button>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid gap-1 text-sm font-semibold text-slate-700">
      {label}
      {children}
    </label>
  );
}

export const inputClass = 'w-full rounded-lg border border-[#d7dee8] bg-white px-3 py-2 text-sm font-normal text-ink';

export function Bar({ value, target }: { value: number | null; target?: number }) {
  return (
    <div className="relative h-2 rounded-full bg-slate-100">
      <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, value ?? 0))}%` }} />
      {target != null && <div className="absolute -top-1 h-4 w-0.5 bg-slate-800" style={{ left: `${target}%` }} title={`Target ${target}%`} />}
    </div>
  );
}

export function Ring({ value, label }: { value: number | null; label: string }) {
  const shown = value ?? 0;
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const dash = value == null ? 0 : (shown / 100) * circ;
  return (
    <div className="flex items-center gap-3">
      <svg width="92" height="92" viewBox="0 0 92 92" aria-label={value == null ? 'Not assessed' : `${value}%`}>
        <circle cx="46" cy="46" r={radius} stroke="#e6eaf1" strokeWidth="8" fill="none" />
        <circle cx="46" cy="46" r={radius} stroke="#f97316" strokeWidth="8" fill="none" strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round" transform="rotate(-90 46 46)" />
        <text x="46" y="50" textAnchor="middle" fontSize="16" fontWeight="700" fill="#142033">{value == null ? '—' : `${Math.round(value)}%`}</text>
      </svg>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}

export function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: ReactNode; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button className="absolute inset-0 bg-slate-950/40" aria-label="Close dialog" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button className="rounded-md px-2 py-1 text-sm text-slate-500" onClick={onClose}>Close</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
      <div className="font-semibold text-ink">{title}</div>
      <p className="mt-1">{body}</p>
    </div>
  );
}

export function scoreText(value: number | null | undefined) {
  return pct(value);
}
