import { addDays, daysBetween } from './dates.ts';
import { GENERIC, KINDS, type Idea } from './library.ts';
import type { Goal, Level, Slot, State, Step } from './types.ts';

export const SLOTS: Slot[] = ['morning', 'noon', 'evening'];
export const uid = () => crypto.randomUUID();

/** Goals run in 12-week cycles: four weeks to start, four to build, four to finish. */
export function stageOf(g: Goal, today: string): { week: number; level: Level } {
  const week = Math.floor(Math.max(0, daysBetween(g.created, today)) / 7) % 12;
  return { week: week + 1, level: (Math.floor(week / 4) + 1) as Level };
}

const active = (s: State) => s.goals.filter((g) => !g.closed);

function lastUse(s: State): Map<string, string> {
  const m = new Map<string, string>();
  for (const [date, d] of Object.entries(s.days))
    for (const st of d.steps) {
      const k = `${st.goalId}|${st.text}`;
      if (date > (m.get(k) ?? '')) m.set(k, date);
    }
  return m;
}

/** Best next idea for a goal: longest unused, then goal-specific, then closest to the current stage. */
export function pick(s: State, g: Goal, today: string, maxMin: number, avoid: string[] = []): Idea {
  const { level } = stageOf(g, today);
  const used = lastUse(s);
  const own = KINDS.find((k) => k.id === g.kind)?.ideas ?? [];
  const pool = [...own.map((i) => ({ i, own: 0 })), ...GENERIC.map((i) => ({ i, own: 1 }))].filter(
    ({ i }) => i.level <= level && i.min <= maxMin && !avoid.includes(i.text),
  );
  const when = (i: Idea) => used.get(`${g.id}|${i.text}`) ?? '';
  pool.sort((a, b) => when(a.i).localeCompare(when(b.i)) || a.own - b.own || b.i.level - a.i.level);
  return pool[0]?.i ?? { text: `5 دقائق لـ${g.title}`, min: 5, level: 1 };
}

/**
 * Exactly three steps. The most important goal always gets one, the other goals
 * take turns, postponed steps go first, and the total stays inside the time budget.
 */
export function planDay(s: State, today: string): { steps: Step[]; queue: Step[] } {
  const goals = active(s);
  if (!goals.length) return { steps: [], queue: s.queue };
  const main = goals.find((g) => g.id === s.mainGoalId) ?? goals[0]!;
  const rest = goals.filter((g) => g !== main);
  const turn = Math.max(0, daysBetween('2026-01-01', today));
  const order = [main, rest[(turn * 2) % rest.length] ?? main, rest[(turn * 2 + 1) % rest.length] ?? main];

  const waiting = s.queue.filter((q) => goals.some((g) => g.id === q.goalId));
  const steps: Step[] = [];
  let left = s.minutes;
  order.forEach((g, n) => {
    const room = left - (2 - n) * 5; // keep five minutes for each step still to come
    const at = waiting.findIndex((q) => q.min <= room && (n > 0 || q.goalId === main.id));
    const old = at >= 0 ? waiting.splice(at, 1)[0] : undefined;
    const idea =
      old ??
      pick(
        s,
        g,
        today,
        Math.max(5, room),
        steps.map((x) => x.text),
      );
    steps.push({
      id: uid(),
      slot: SLOTS[n]!,
      goalId: old?.goalId ?? g.id,
      text: idea.text,
      min: idea.min,
      done: false,
    });
    left -= idea.min;
  });
  return { steps, queue: waiting };
}

/** Progress through the 12-week cycle, reduced by the steps that were skipped. */
export function progress(s: State, g: Goal, today: string) {
  const all = Object.values(s.days)
    .flatMap((d) => d.steps)
    .filter((x) => x.goalId === g.id);
  const done = all.filter((x) => x.done).length;
  const { week } = stageOf(g, today);
  return {
    done,
    total: all.length,
    week,
    percent: g.closed ? 100 : all.length ? Math.round((done / all.length) * (week / 12) * 100) : 0,
  };
}

export const freeMinutes = (events: { start: number; dur: number }[], from: number, to = 1440) => {
  let free = 0,
    at = from;
  for (const e of [...events].sort((a, b) => a.start - b.start)) {
    if (e.start > at) free += Math.min(e.start, to) - at;
    at = Math.max(at, e.start + e.dur);
    if (at >= to) return free;
  }
  return free + to - at;
};

export const yesterday = (d: string) => addDays(d, -1);
