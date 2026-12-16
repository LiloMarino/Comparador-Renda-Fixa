/**
 * Dias como número inteiro de dias desde 1970-01-01 (UTC), para somar e comparar sem
 * fuso. Dia útil é dia de semana que não é feriado nacional.
 */
export type Day = number;

const MS_PER_DAY = 86_400_000;

// Feriados nacionais de data fixa, como [mês, dia]
const FIXED_HOLIDAYS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [4, 21],
  [5, 1],
  [9, 7],
  [10, 12],
  [11, 2],
  [11, 15],
  [12, 25],
];
// A Consciência Negra é feriado nacional desde 2024
const BLACK_CONSCIOUSNESS_SINCE = 2024;

export function dayOf(year: number, month: number, date: number): Day {
  return Math.round(Date.UTC(year, month - 1, date) / MS_PER_DAY);
}

/** O dia do calendário local de `date`, ignorando a hora. */
export function dayFromDate(date: Date): Day {
  return dayOf(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function today(): Day {
  return dayFromDate(new Date());
}

/** `2027-03-10` vira o dia; nulo quando o texto não é uma data. */
export function dayFromIso(iso: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const [, y, m, d] = match;
  const day = dayOf(Number(y), Number(m), Number(d));
  return toIso(day) === iso ? day : null;
}

export function toDate(day: Day): Date {
  const utc = new Date(day * MS_PER_DAY);
  return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export function toIso(day: Day): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

function parts(day: Day): { year: number; month: number; date: number; weekday: number } {
  const utc = new Date(day * MS_PER_DAY);
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    date: utc.getUTCDate(),
    weekday: utc.getUTCDay(),
  };
}

/** O mesmo dia `months` meses depois, limitado ao último dia do mês. */
export function addMonths(day: Day, months: number): Day {
  const { year, month, date } = parts(day);
  const index = year * 12 + month - 1 + months;
  const nextYear = Math.floor(index / 12);
  const nextMonth = (index % 12) + 1;
  const lastDate = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  return dayOf(nextYear, nextMonth, Math.min(date, lastDate));
}

/** O domingo de Páscoa do calendário gregoriano, pelo algoritmo de Meeus. */
function easter(year: number): Day {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const weekday = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * weekday) / 451);
  const month = Math.floor((h + weekday - 7 * m + 114) / 31);
  const date = ((h + weekday - 7 * m + 114) % 31) + 1;
  return dayOf(year, month, date);
}

const holidayCache = new Map<number, Set<Day>>();

/** Os de data fixa e os que andam com a Páscoa: Carnaval, Sexta-feira Santa e Corpus Christi. */
function nationalHolidays(year: number): Set<Day> {
  const cached = holidayCache.get(year);
  if (cached) return cached;
  const sunday = easter(year);
  const holidays = new Set<Day>(FIXED_HOLIDAYS.map(([month, date]) => dayOf(year, month, date)));
  if (year >= BLACK_CONSCIOUSNESS_SINCE) holidays.add(dayOf(year, 11, 20));
  for (const offset of [-48, -47, -2, 60]) holidays.add(sunday + offset);
  holidayCache.set(year, holidays);
  return holidays;
}

export function isBusinessDay(day: Day): boolean {
  const { year, weekday } = parts(day);
  return weekday !== 0 && weekday !== 6 && !nationalHolidays(year).has(day);
}

/** O próprio dia, se útil, ou o último dia útil antes dele. */
export function businessOnOrBefore(day: Day): Day {
  let cursor = day;
  while (!isBusinessDay(cursor)) cursor -= 1;
  return cursor;
}
