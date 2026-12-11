export const DEMO_TODAY = '2026-12-11';

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ');
}

export function uid(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function dayNumber(joining: string, today: string) {
  const ms = Date.parse(`${today}T00:00:00Z`) - Date.parse(`${joining}T00:00:00Z`);
  return Math.max(1, Math.floor(ms / 86400000) + 1);
}

export function formatDate(iso?: string) {
  if (!iso) return '—';
  const day = iso.slice(0, 10);
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatWhen(iso?: string) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function pct(value: number | null | undefined) {
  return value == null || Number.isNaN(value) ? '—' : `${Math.round(value)}%`;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function nowIso() {
  return new Date().toISOString();
}

export function outcomeLabel(outcome: string) {
  switch (outcome) {
    case 'ready':
      return 'Ready';
    case 'ready_with_conditions':
      return 'Ready with conditions';
    case 'further_development':
      return 'Further development required';
    case 'not_yet_ready':
      return 'Not yet ready';
    default:
      return outcome;
  }
}
