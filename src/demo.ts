import { arrange } from './lib/board.ts';
import { addDays } from './lib/dates.ts';
import { planDay } from './lib/engine.ts';
import type { Board, Photos, State } from './lib/types.ts';
import { emptyDay } from './lib/validate.ts';

/** Small drawings that stand in for photos. */
const SCENES: Record<string, string> = {
  city: '<rect width="400" height="480" fill="#22304f"/><circle cx="300" cy="90" r="38" fill="#f2dfae"/><path d="M0 480V260h70v-70h60v110h50V150h80v170h50V220h90v260z" fill="#0f1830"/><g fill="#f0c25f"><path d="M88 215h12v14H88zM200 180h12v14h-12zM228 210h12v14h-12zM330 250h12v14h-12zM20 290h12v14H20zM200 250h12v14h-12z"/></g>',
  desk: '<rect width="400" height="300" fill="#cdb594"/><rect y="215" width="400" height="85" fill="#7a5638"/><rect x="110" y="80" width="180" height="120" rx="8" fill="#26334d"/><path d="M135 110h70M135 130h110M155 150h60M135 170h40" stroke="#9fd0b5" stroke-width="7"/><path d="M85 215h230l-20-15H105z" fill="#8d97a8"/><rect x="325" y="170" width="38" height="45" rx="5" fill="#9b1c3b"/>',
  books:
    '<rect width="400" height="400" fill="#dfd3bd"/><rect x="60" y="280" width="280" height="50" fill="#9b1c3b"/><rect x="85" y="230" width="240" height="50" fill="#2d4a6d"/><rect x="70" y="185" width="250" height="45" fill="#c9973f"/><path d="M200 180c-30-28-70-28-100-12v-60c30-16 70-16 100 12 30-28 70-28 100-12v60c-30-16-70-16-100 12z" fill="#fffaf0" stroke="#5a4a38" stroke-width="4"/>',
  map: '<rect width="400" height="300" fill="#e9dcc0"/><path d="M40 60l90-30 80 40 90-35 70 40-20 120-90 40-80-35-100 45z" fill="#b9c8a4"/><path d="M80 210c60-90 110 10 160-60s60-40 90-70" fill="none" stroke="#9b1c3b" stroke-width="5" stroke-dasharray="14 9"/><path d="M318 62l24 24m0-24l-24 24" stroke="#9b1c3b" stroke-width="8"/>',
};
const SIZE: Record<string, [number, number]> = {
  city: [400, 480],
  desk: [400, 300],
  books: [400, 400],
  map: [400, 300],
};

export const demoPhotos = (): Photos =>
  Object.fromEntries(
    Object.entries(SCENES).map(([id, shapes]) => {
      const [w, h] = SIZE[id]!;
      return [
        id,
        `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${shapes}</svg>`)}`,
      ];
    }),
  );

function demoBoard(): Board {
  const photo = (id: string, text: string) => {
    const [w, h] = SIZE[id]!;
    return {
      id: `p-${id}`,
      type: 'photo' as const,
      photoId: id,
      ratio: h / w,
      text,
      x: 0,
      y: 0,
      w: 300,
      rot: 0,
    };
  };
  const at = { x: 0, y: 0, w: 300, rot: 0 };
  let n = 0;
  return arrange(
    {
      noir: false,
      threads: [],
      items: [
        { ...at, id: 'l1', type: 'label', text: 'WHO WILL I BE?' },
        photo('desk', 'أول Portfolio'),
        { ...at, id: 'c1', type: 'case', goalId: 'g1' },
        { ...at, id: 'n1', type: 'note', text: 'شو الشي المشترك بين كل هالأدلة؟' },
        photo('city', 'المدينة اللي ببالي'),
        photo('books', '12 كتاب'),
        photo('map', 'الوجهة الجاي'),
        { ...at, id: 'c2', type: 'case', goalId: 'g2' },
      ],
    },
    () => `t${n++}`,
  );
}

/** Invented data for screenshots and the public demo. Nobody real is behind it. */
export function demoState(today: string): State {
  const start = addDays(today, -40);
  const goal = (id: string, kind: string, title: string, emoji: string, due: string) => ({
    id,
    kind,
    title,
    emoji,
    due,
    why: '',
    created: start,
  });
  const s: State = {
    v: 1,
    mainGoalId: 'g1',
    minutes: 45,
    queue: [],
    days: {},
    board: demoBoard(),
    lockAfter: 2,
    goals: [
      goal('g1', 'portfolio', 'بناء Portfolio قوي', '💻', addDays(today, 150)),
      goal('g2', 'language', 'تطوير الإنجليزي', '🗣️', addDays(today, 240)),
      goal('g3', 'reading', 'قراءة كتب أكثر', '📚', addDays(today, 330)),
    ],
    habits: ['الاستيقاظ قبل 8', 'حركة 20 دقيقة', 'كود كل يوم'].map((title, i) => ({ id: `h${i}`, title })),
    reminders: [
      ['أدلة اليوم جاهزة', '09:00'],
      ['وقت كوب ماء', '11:00'],
      ['كيف كان اليوم؟', '21:30'],
    ].map(([title, time], i) => ({ id: `r${i}`, title: title!, time: time! })),
  };
  for (let i = 0; i < 40; i++) {
    const date = addDays(start, i),
      rested = i % 3 !== 0;
    const { steps, queue } = planDay(s, date);
    s.queue = queue;
    steps.forEach((x, n) => {
      x.done = rested ? (i + n) % 7 !== 0 : n === 0;
    });
    s.days[date] = {
      ...emptyDay(),
      steps,
      sleep: rested ? 7.5 : 5.5,
      water: 3 + (i % 6),
      mood: rested ? 4 + (i % 2) : 2 + (i % 2),
      move: (i % 4) * 10,
      habits: s.habits.filter((_, n) => (i + n) % 3 !== 0).map((h) => h.id),
    };
  }
  const { steps } = planDay(s, today);
  steps[0]!.done = true;
  s.days[today] = {
    ...emptyDay(),
    steps,
    water: 3,
    mood: 4,
    sleep: 7.5,
    habits: ['h0'],
    events: [{ id: 'e1', title: 'اجتماع فريق المشروع', start: 960, dur: 45, done: false }],
    note: 'أول مرة أشرح مشروعي لحدا بدون ما أرجع للكود.',
  };
  return s;
}
