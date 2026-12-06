import i18n from '@/i18n';
import { languageInfo } from '@/i18n/languages';

// Farm records are per calendar day. The backend stores exact timestamps and the
// web seed uses local midnight, so the phone sends local midnight too: that
// keeps "one egg entry per farm per day" working across web and phone.

export function startOfLocalDay(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Local midnight of that day, as an ISO timestamp for the API. */
export function localDayIso(date: Date = new Date()): string {
  return startOfLocalDay(date).toISOString();
}

/** dateFrom / dateTo covering one local day. */
export function dayRange(date: Date): { dateFrom: string; dateTo: string } {
  const start = startOfLocalDay(date);
  const end = new Date(addDays(start, 1).getTime() - 1);
  return { dateFrom: start.toISOString(), dateTo: end.toISOString() };
}

export function isSameLocalDay(a: Date, b: Date): boolean {
  return startOfLocalDay(a).getTime() === startOfLocalDay(b).getTime();
}

/** Whole days from `from` to `to` (local calendar days). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime()) / 86_400_000);
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function dayFormatter(withYear: boolean): Intl.DateTimeFormat {
  // Month names follow the app language; digits stay Western (-u-nu-latn).
  const locale = `${languageInfo(i18n.language ?? 'en').locale}-u-nu-latn`;
  const key = `${locale}:${withYear}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) });
    formatters.set(key, f);
  }
  return f;
}

/** "23 Nov", or "23 Nov 2025" outside the current year (month name in the app language). */
export function formatDay(value: string | Date, today: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return dayFormatter(date.getFullYear() !== today.getFullYear()).format(date);
}

/** "9:35 pm" in the app language, Western digits. */
export function formatTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const locale = `${languageInfo(i18n.language ?? 'en').locale}-u-nu-latn`;
  const key = `${locale}:time`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    formatters.set(key, f);
  }
  return f.format(date);
}

export type RelativeDay = 'today' | 'yesterday' | 'tomorrow' | null;

export function relativeDay(value: string | Date, today: Date = new Date()): RelativeDay {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = daysBetween(today, date);
  if (diff === 0) return 'today';
  if (diff === -1) return 'yesterday';
  if (diff === 1) return 'tomorrow';
  return null;
}
