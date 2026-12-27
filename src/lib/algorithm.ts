import { DAY_NAMES, parse } from './dates.ts';
import type { Day, State } from './types.ts';

/**
 * My Algorithm: compares days that meet a condition with days that do not.
 * It reports a rule only with enough days on both sides and a clear gap.
 * These are patterns, not proof that one thing causes the other.
 */
export interface Rule {
  code: string;
  meaning: string;
  on: number;
  off: number;
  days: number;
}

export const MIN_SIDE = 5;
const MIN_GAP = 0.2;

export const completion = (d: Day) =>
  d.steps.length ? d.steps.filter((s) => s.done).length / d.steps.length : 0;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

interface Test {
  code: string;
  label: string;
  known: (d: Day) => boolean;
  hit: (d: Day, date: string) => boolean;
}

const TESTS: Test[] = [
  {
    code: 'sleep >= 7h',
    label: 'مع نوم 7 ساعات أو أكثر',
    known: (d) => d.sleep > 0,
    hit: (d) => d.sleep >= 7,
  },
  {
    code: 'water >= 6',
    label: 'مع 6 أكواب ماء أو أكثر',
    known: (d) => d.water > 0,
    hit: (d) => d.water >= 6,
  },
  { code: 'move >= 20min', label: 'مع حركة 20 دقيقة أو أكثر', known: () => true, hit: (d) => d.move >= 20 },
  { code: 'mood >= 4', label: 'لما يكون المزاج حلو', known: (d) => d.mood > 0, hit: (d) => d.mood >= 4 },
  {
    code: 'gratitude.written',
    label: 'مع كتابة الامتنان',
    known: () => true,
    hit: (d) => d.gratitude.trim() !== '',
  },
  {
    code: 'events >= 3',
    label: 'بالأيام المزدحمة بالمواعيد',
    known: () => true,
    hit: (d) => d.events.length >= 3,
  },
  ...DAY_NAMES.map((n, i): Test => ({
    code: `day == "${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]}"`,
    label: `يوم ${n}`,
    known: () => true,
    hit: (_, s) => parse(s).getDay() === i,
  })),
];

/** Days that count as evidence: finished days on which the planner was really used. */
export const evidence = (s: State, today: string) =>
  Object.entries(s.days).filter(
    ([k, d]) =>
      k < today &&
      d.steps.length > 0 &&
      (d.steps.some((x) => x.done) || d.mood > 0 || d.sleep > 0 || d.water > 0 || d.note !== ''),
  );

export function findRules(s: State, today: string): Rule[] {
  const days = evidence(s, today);
  return TESTS.flatMap((t) => {
    const known = days.filter(([, d]) => t.known(d));
    const on = known.filter(([k, d]) => t.hit(d, k)).map(([, d]) => completion(d));
    const off = known.filter(([k, d]) => !t.hit(d, k)).map(([, d]) => completion(d));
    if (on.length < MIN_SIDE || off.length < MIN_SIDE) return [];
    const a = mean(on),
      b = mean(off);
    if (Math.abs(a - b) < MIN_GAP) return [];
    return [
      {
        code: t.code,
        meaning: `${t.label}، نسبة إنجاز الخطوات بتكون ${a > b ? 'أعلى' : 'أقل'}`,
        on: a,
        off: b,
        days: known.length,
      },
    ];
  }).sort((x, y) => Math.abs(y.on - y.off) - Math.abs(x.on - x.off));
}

/** Completed days in a row. An unfinished today does not break the streak. */
export function streak(s: State, today: string, back: (d: string) => string): number {
  const full = (k: string) => {
    const d = s.days[k];
    return !!d && d.steps.length > 0 && completion(d) === 1;
  };
  let k = full(today) ? today : back(today),
    n = 0;
  while (full(k)) {
    n++;
    k = back(k);
  }
  return n;
}
