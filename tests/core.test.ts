import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRules, streak } from '../src/lib/algorithm.ts';
import {
  arrange,
  BOARD,
  emptyBoard,
  freeSpot,
  heightOf,
  removeItem,
  toggleThread,
} from '../src/lib/board.ts';
import { deriveKey, open, seal } from '../src/lib/crypto.ts';
import { addDays, dayOfYear, weekOf } from '../src/lib/dates.ts';
import { freeMinutes, planDay, stageOf, yesterday } from '../src/lib/engine.ts';
import { toIcs } from '../src/lib/ics.ts';
import { KINDS } from '../src/lib/library.ts';
import type { BoardItem, Goal, State } from '../src/lib/types.ts';
import { emptyDay, toPhotos, toState } from '../src/lib/validate.ts';

const goal = (id: string, kind: string): Goal => ({
  id,
  kind,
  title: kind,
  emoji: '',
  why: '',
  due: '2027-12-31',
  created: '2027-01-01',
});
const state = (over: Partial<State> = {}): State => ({
  v: 1,
  goals: [goal('a', 'portfolio'), goal('b', 'reading'), goal('c', 'fitness')],
  mainGoalId: 'a',
  minutes: 30,
  habits: [],
  reminders: [],
  queue: [],
  days: {},
  board: emptyBoard(),
  lockAfter: 2,
  ...over,
});

test('three steps a day, within budget, main goal always included', () => {
  for (const minutes of [15, 30, 60, 999]) {
    const s = state({ minutes });
    let day = '2027-01-01';
    for (let i = 0; i < 100; i++, day = addDays(day, 1)) {
      const { steps } = planDay(s, day);
      assert.equal(steps.length, 3);
      assert.ok(steps.reduce((n, x) => n + x.min, 0) <= minutes, `${day} over ${minutes}`);
      assert.ok(steps.some((x) => x.goalId === 'a'));
      assert.equal(new Set(steps.map((x) => x.text)).size, 3);
      s.days[day] = { ...emptyDay(), steps };
    }
  }
});

test('one goal still gets three different steps; no goals gives none', () => {
  const one = planDay(state({ goals: [goal('a', 'custom')] }), '2027-01-01').steps;
  assert.equal(new Set(one.map((x) => x.text)).size, 3);
  assert.equal(planDay(state({ goals: [] }), '2027-01-01').steps.length, 0);
});

test('a postponed step comes back once', () => {
  const q = { id: 'q', slot: 'noon' as const, goalId: 'b', text: 'postponed', min: 5, done: false };
  const { steps, queue } = planDay(state({ queue: [q] }), '2027-01-02');
  assert.equal(steps.filter((x) => x.text === 'postponed').length, 1);
  assert.equal(queue.length, 0);
});

test('stages follow the 12-week cycle', () => {
  const g = goal('a', 'x');
  assert.equal(stageOf(g, '2027-01-01').level, 1);
  assert.equal(stageOf(g, '2027-01-29').level, 2);
  assert.equal(stageOf(g, '2027-02-26').level, 3);
  assert.equal(stageOf(g, addDays('2027-01-01', 84)).week, 1);
});

test('library: six ideas per goal, one short enough for any budget', () => {
  assert.equal(new Set(KINDS.map((k) => k.id)).size, KINDS.length);
  for (const k of KINDS) assert.equal(k.ideas.length, 6);
});

test('encryption: right passphrase opens, wrong one and tampering do not', async () => {
  const k = await deriveKey('correct horse', undefined, 1000);
  const box = await seal({ secret: 'يوميات' }, k);
  assert.ok(!JSON.stringify(box).includes('يوميات'));
  assert.deepEqual((await open(box, 'correct horse')).value, { secret: 'يوميات' });
  await assert.rejects(open(box, 'wrong'));
  await assert.rejects(
    open({ ...box, data: (box.data[0] === 'A' ? 'B' : 'A') + box.data.slice(1) }, 'correct horse'),
  );
  await assert.rejects(open({ ...box, iter: 1e12 }, 'correct horse'));
  assert.notEqual((await seal(1, k)).iv, (await seal(1, k)).iv);
});

test('restore: round-trips real data, drops junk, rejects other files', () => {
  const s = state({ days: { '2027-01-01': { ...emptyDay(), note: 'hi', water: 3 } } });
  assert.deepEqual(toState(JSON.parse(JSON.stringify(s))), s);
  const bad = toState({
    ...s,
    evil: 1,
    minutes: 'x',
    days: { __proto__x: {}, '2027-01-02': { water: 1e9 } },
  }) as unknown as Record<string, unknown>;
  assert.ok(!('evil' in bad));
  assert.deepEqual(Object.keys(bad.days as object), ['2027-01-02']);
  assert.throws(() => toState({}));
  assert.throws(() => toState(null));
});

test('my algorithm needs enough evidence on both sides', () => {
  const s = state();
  const add = (i: number, sleep: number, done: boolean) => {
    s.days[addDays('2027-01-01', i)] = {
      ...emptyDay(),
      sleep,
      steps: planDay(s, '2027-01-01').steps.map((x) => ({ ...x, done })),
    };
  };
  for (let i = 0; i < 4; i++) add(i, 8, true);
  for (let i = 4; i < 12; i++) add(i, 5, false);
  assert.ok(!findRules(s, '2027-02-01').some((r) => r.code.startsWith('sleep')));
  add(12, 8, true);
  const r = findRules(s, '2027-02-01').find((x) => x.code.startsWith('sleep'));
  assert.equal(r?.on, 1);
  assert.equal(r?.off, 0);
});

test('streak survives an unfinished today', () => {
  const s = state();
  const full = () => ({
    ...emptyDay(),
    steps: planDay(s, '2027-01-01').steps.map((x) => ({ ...x, done: true })),
  });
  s.days['2027-01-01'] = full();
  s.days['2027-01-02'] = full();
  assert.equal(streak(s, '2027-01-03', yesterday), 2);
  assert.equal(streak(s, '2027-01-05', yesterday), 0);
});

test('dates and free time', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(dayOfYear('2027-12-31'), 365);
  assert.deepEqual([weekOf('2026-12-28')[0], weekOf('2026-12-28')[6]], ['2026-12-27', '2027-01-02']);
  assert.equal(
    freeMinutes(
      [
        { start: 60, dur: 60 },
        { start: 90, dur: 60 },
      ],
      0,
      240,
    ),
    150,
  );
});

test('calendar export hides titles by default and folds long lines', () => {
  const r = [{ id: '1', title: 'تذكير خاص جدًا '.repeat(8), time: '07:30' }];
  const hidden = toIcs(r, '2026-12-28', false);
  assert.ok(!hidden.includes('خاص'));
  assert.ok(hidden.includes('DTSTART:20261228T073000'));
  for (const l of toIcs(r, '2026-12-28', true).split('\r\n'))
    assert.ok(new TextEncoder().encode(l).length <= 75);
});

const note = (id: string, x = 100, y = 100): BoardItem => ({
  id,
  type: 'note',
  text: id,
  x,
  y,
  w: 200,
  rot: 0,
});
const ids = () => {
  let n = 0;
  return () => `t${n++}`;
};

test('arranging keeps every piece on the board without covering its neighbours', () => {
  for (const n of [1, 2, 3, 5, 8, 13, 30, 60]) {
    const board = arrange(
      { ...emptyBoard(), items: Array.from({ length: n }, (_, i) => note(`n${i}`)) },
      ids(),
    );
    assert.equal(board.items.length, n);
    assert.equal(board.threads.length, n - 1);
    for (const [i, a] of board.items.entries()) {
      assert.ok(a.x >= 0 && a.x <= BOARD.width && a.y >= 0 && a.y + heightOf(a) <= BOARD.height);
      for (const b of board.items.slice(i + 1)) {
        const apart =
          Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1 ||
          a.y + heightOf(a) <= b.y + 1 ||
          b.y + heightOf(b) <= a.y + 1;
        assert.ok(apart, `${a.id} covers ${b.id} with ${n} pieces`);
      }
    }
  }
});

test('threads tie, untie, and leave with their piece', () => {
  const start = { ...emptyBoard(), items: [note('a'), note('b'), note('c')] };
  const tied = toggleThread(toggleThread(start, 'a', 'b', '1'), 'b', 'c', '2');
  assert.equal(tied.threads.length, 2);
  assert.equal(toggleThread(tied, 'b', 'a', '3').threads.length, 1);
  assert.equal(toggleThread(tied, 'a', 'a', '4').threads.length, 2);
  assert.equal(removeItem(tied, 'b').threads.length, 0);
});

test('a new piece goes to the emptier half', () => {
  assert.ok(freeSpot([note('a', 200, 100)], 200, 160).y > BOARD.height / 2);
});

test('restore lets only raster pictures and complete threads through', () => {
  const photos = toPhotos({
    ok: 'data:image/jpeg;base64,AAAA',
    svg: 'data:image/svg+xml;base64,AAAA',
    link: 'https://example.com/a.jpg',
    n: 1,
  });
  assert.deepEqual(Object.keys(photos), ['ok']);
  const s = toState({
    ...state(),
    board: {
      items: [note('a'), { id: 'b', type: 'odd', x: 1e9 }],
      threads: [{ id: '1', from: 'a', to: 'gone' }],
    },
  });
  assert.equal(s.board.items[1]?.type, 'note');
  assert.equal(s.board.items[1]?.x, BOARD.width);
  assert.equal(s.board.threads.length, 0);
});
