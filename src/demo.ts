import { addDays } from './lib/dates.ts';
import { planDay } from './lib/engine.ts';
import type { State } from './lib/types.ts';
import { emptyDay } from './lib/validate.ts';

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
    name: 'ليان',
    voice: 'f',
    theme: 'case',
    mainGoalId: 'g1',
    minutes: 45,
    queue: [],
    days: {},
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
