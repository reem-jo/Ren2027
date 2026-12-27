const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date. toISOString() would shift the day for anyone east of UTC. */
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function parse(s: string): Date {
  const [y = 0, m = 1, d = 1] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // noon keeps DST changes away from the day boundary
}

export function addDays(s: string, n: number): string {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

export const daysBetween = (a: string, b: string) =>
  Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);

export const weekOf = (s: string) => {
  const start = addDays(s, -parse(s).getDay()); // Sunday first
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

export const dayOfYear = (s: string) => daysBetween(`${s.slice(0, 4)}-01-01`, s) + 1;

export const DAY_LETTERS = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
export const DAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول',
];

export const dayName = (s: string) => DAY_NAMES[parse(s).getDay()]!;
export const longDate = (s: string) => {
  const d = parse(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
export const clock = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const toMinutes = (t: string) => {
  const [h = 0, m = 0] = t.split(':').map(Number);
  return h * 60 + m;
};
