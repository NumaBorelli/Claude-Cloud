// Formatting helpers. Pure functions, no data access.
import { ENV } from './env.js';

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const compactFmt = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

export function fmtInt(n) {
  return typeof n === 'number' && Number.isFinite(n) ? intFmt.format(n) : '';
}

/** Stat-tile values: 1,284 / 12.9K / 4.2M. */
export function fmtCompact(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  return Math.abs(n) < 10000 ? intFmt.format(n) : compactFmt.format(n);
}

export function fmtNumber(n, digits = 2) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** { amount, currency } -> "CHF 24.90". Returns '' when the amount is unknown. */
export function fmtMoney(money, { compact = false } = {}) {
  if (!money || typeof money.amount !== 'number' || !Number.isFinite(money.amount)) return '';
  const cur = money.currency ? `${money.currency} ` : '';
  if (compact && Math.abs(money.amount) >= 10000) return cur + compactFmt.format(money.amount);
  return cur + fmtNumber(money.amount, 2);
}

export function fmtPct(n, digits = 0) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  return `${n.toFixed(digits)}%`;
}

/** "2026-12-08" stays as is; ISO timestamps become "2026-12-08 14:03 UTC". */
export function fmtDate(value) {
  if (!value || typeof value !== 'string') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} UTC`;
}

/** How long before this build a timestamp was taken, e.g. "3 h before this build". */
export function ageBeforeBuild(value) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return '';
  const ms = new Date(ENV.buildTime).getTime() - d.getTime();
  if (ms < 0) return 'after this build started';
  const min = Math.round(ms / 60000);
  if (min < 1) return 'just before this build';
  if (min < 90) return `${min} min before this build`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h before this build`;
  return `${Math.round(h / 24)} days before this build`;
}

export function hoursBeforeBuild(value) {
  const d = new Date(value);
  if (!value || Number.isNaN(d.getTime())) return null;
  return (new Date(ENV.buildTime).getTime() - d.getTime()) / 3600000;
}

export function plural(n, one, many = `${one}s`) {
  return `${fmtInt(n)} ${n === 1 ? one : many}`;
}

/** "ready-to-post" -> "Ready to post". */
export function humanize(value) {
  const s = String(value ?? '').replace(/[-_]+/g, ' ').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

export function joinList(values, sep = ', ') {
  return (Array.isArray(values) ? values : []).filter(Boolean).join(sep);
}
