import { BOARD } from './board.ts';
import type {
  Board,
  BoardItem,
  Day,
  Goal,
  Named,
  Photos,
  PlanEvent,
  Reminder,
  Slot,
  State,
  Step,
} from './types.ts';

/**
 * Rebuilds a State field by field from untrusted input (a restored backup).
 * Unknown keys are dropped and every value is type-checked and bounded.
 */
type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Obj) : {});
const str = (x: unknown, max = 200) => (typeof x === 'string' ? x.slice(0, max) : '');
const num = (x: unknown, lo: number, hi: number, dflt = lo) =>
  typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : dflt;
const list = <T>(x: unknown, f: (v: Obj) => T, max = 500): T[] =>
  Array.isArray(x) ? x.slice(0, max).map((v) => f(obj(v))) : [];
const strings = (x: unknown, max = 100) =>
  Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').slice(0, max) : [];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (x: unknown, dflt = '') => (typeof x === 'string' && DATE.test(x) ? x : dflt);
const slot = (x: unknown): Slot => (x === 'noon' || x === 'evening' ? x : 'morning');

const step = (o: Obj): Step => ({
  id: str(o.id, 40),
  slot: slot(o.slot),
  goalId: str(o.goalId, 40),
  text: str(o.text, 300),
  min: num(o.min, 1, 240, 10),
  done: o.done === true,
});
const event = (o: Obj): PlanEvent => ({
  id: str(o.id, 40),
  title: str(o.title, 200),
  start: num(o.start, 0, 1439),
  dur: num(o.dur, 5, 1440, 30),
  done: o.done === true,
});
const goal = (o: Obj): Goal => ({
  id: str(o.id, 40),
  kind: str(o.kind, 40),
  title: str(o.title, 120),
  emoji: str(o.emoji, 8),
  why: str(o.why, 1000),
  due: date(o.due, '2027-12-31'),
  created: date(o.created, '2027-01-01'),
  ...(date(o.closed) ? { closed: date(o.closed) } : {}),
});
const named = (o: Obj): Named => ({ id: str(o.id, 40), title: str(o.title, 120) });
const reminder = (o: Obj): Reminder => ({
  ...named(o),
  time: typeof o.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(o.time) ? o.time : '09:00',
});

export const emptyDay = (): Day => ({
  steps: [],
  reminders: [],
  habits: [],
  water: 0,
  mood: 0,
  sleep: 0,
  move: 0,
  meals: [],
  events: [],
  note: '',
  gratitude: '',
});

const day = (o: Obj): Day => ({
  steps: list(o.steps, step, 10),
  reminders: strings(o.reminders),
  habits: strings(o.habits),
  water: num(o.water, 0, 8),
  mood: num(o.mood, 0, 5),
  sleep: num(o.sleep, 0, 14),
  move: num(o.move, 0, 600),
  meals: strings(o.meals, 5),
  events: list(o.events, event, 60),
  note: str(o.note, 20_000),
  gratitude: str(o.gratitude, 5000),
});

function boardItem(o: Obj): BoardItem {
  const at = {
    id: str(o.id, 40),
    x: num(o.x, 0, BOARD.width),
    y: num(o.y, 0, BOARD.height),
    w: num(o.w, BOARD.minItem, BOARD.maxItem, 220),
    rot: num(o.rot, -180, 180, 0),
  };
  if (o.type === 'photo')
    return {
      ...at,
      type: 'photo',
      photoId: str(o.photoId, 40),
      ratio: num(o.ratio, 0.2, 5, 1),
      text: str(o.text, 80),
    };
  if (o.type === 'case') return { ...at, type: 'case', goalId: str(o.goalId, 40) };
  return { ...at, type: o.type === 'label' ? 'label' : 'note', text: str(o.text, 300) };
}

function board(o: Obj): Board {
  const items = list(o.items, boardItem, BOARD.maxItems);
  const ids = new Set(items.map((i) => i.id));
  const threads = list(
    o.threads,
    (t) => ({ id: str(t.id, 40), from: str(t.from, 40), to: str(t.to, 40) }),
    200,
  );
  return {
    items,
    threads: threads.filter((t) => t.from !== t.to && ids.has(t.from) && ids.has(t.to)),
    noir: o.noir === true,
  };
}

const PICTURE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const MAX_PICTURE = 3_000_000;

/** Pictures from a restored backup. Only plain raster images are let through. */
export function toPhotos(input: unknown): Photos {
  const good = Object.entries(obj(input)).filter(
    (e): e is [string, string] =>
      typeof e[1] === 'string' && e[1].length <= MAX_PICTURE && PICTURE.test(e[1]),
  );
  return Object.fromEntries(good.slice(0, BOARD.maxItems));
}

export function toState(input: unknown): State {
  const o = obj(input);
  if (o.v !== 1 || !Array.isArray(o.goals)) throw new Error('bad-file');
  const goals = list(o.goals, goal, 20);
  const days: Record<string, Day> = {};
  for (const [k, v] of Object.entries(obj(o.days))) if (DATE.test(k)) days[k] = day(obj(v));
  const main = str(o.mainGoalId, 40);
  return {
    v: 1,
    goals,
    mainGoalId: goals.some((g) => g.id === main) ? main : (goals[0]?.id ?? ''),
    minutes: num(o.minutes, 15, 999, 30),
    habits: list(o.habits, named, 20),
    reminders: list(o.reminders, reminder, 40),
    queue: list(o.queue, step, 30),
    days,
    board: board(obj(o.board)),
    lockAfter: num(o.lockAfter, 0, 60, 2),
  };
}
