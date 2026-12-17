import type { Week } from './types';

const DAY = 86400000;

export function weekToDateISO(startISO: string, week: Week): string {
  const start = Date.UTC(
    Number(startISO.slice(0, 4)),
    Number(startISO.slice(5, 7)) - 1,
    Number(startISO.slice(8, 10)),
  );
  return new Date(start + week * 7 * DAY).toISOString().slice(0, 10);
}

export function dateISOToWeek(startISO: string, dateISO: string): Week {
  const d = (s: string): number =>
    Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  return Math.floor((d(dateISO) - d(startISO)) / (7 * DAY));
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export const HE_MONTHS = [
  'ינואר',
  'פברואר',
  'מרץ',
  'אפריל',
  'מאי',
  'יוני',
  'יולי',
  'אוגוסט',
  'ספטמבר',
  'אוקטובר',
  'נובמבר',
  'דצמבר',
];

export function monthOf(dateISO: string): number {
  return Number(dateISO.slice(5, 7));
}

export function ageAtWeek(birthWeek: Week, week: Week): number {
  return Math.floor((week - birthWeek) / 52.1775);
}
