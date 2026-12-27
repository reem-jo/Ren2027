import { useState } from 'react';
import { completion, streak } from '../lib/algorithm.ts';
import { DAY_LETTERS, MONTHS, iso, longDate, parse } from '../lib/dates.ts';
import { progress, stageOf, uid, yesterday } from '../lib/engine.ts';
import { FOCUS, KINDS } from '../lib/library.ts';
import { Draft, Field, Heading, WORDS, type ViewProps } from './shared.tsx';

export function GoalCards({
  s,
  today,
  onOpen,
}: {
  s: ViewProps['s'];
  today: string;
  onOpen?: (id: string) => void;
}) {
  return (
    <div className="cards">
      {s.goals.map((g, i) => {
        const p = progress(s, g, today),
          st = stageOf(g, today);
        return (
          <article
            key={g.id}
            className={`card ${g.id === s.mainGoalId ? 'main' : ''} ${g.closed ? 'closed' : ''}`}
          >
            <small dir="ltr">No. 27-{String(i + 1).padStart(2, '0')}</small>
            <h3>
              <span aria-hidden="true">{g.emoji}</span> {g.id === s.mainGoalId && '★ '}
              {g.title}
            </h3>
            <div className="bar">
              <i style={{ width: `${p.percent}%` }} />
            </div>
            <p className="muted">
              {g.closed
                ? longDate(g.closed)
                : `الأسبوع ${st.week} من 12 · ${FOCUS[st.level - 1]} · ${p.done} خطوة منجزة`}
            </p>
            {g.closed && (
              <b className="bigstamp" dir="auto">
                {WORDS[s.theme].closed}
              </b>
            )}
            {onOpen && (
              <button type="button" className="quiet" onClick={() => onOpen(g.id)}>
                التفاصيل
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function Glance({
  s,
  today,
  setDate,
}: {
  s: ViewProps['s'];
  today: string;
  setDate: (d: string) => void;
}) {
  const [shown, setShown] = useState(today.slice(0, 7));
  const first = parse(`${shown}-01`),
    y = first.getFullYear(),
    m = first.getMonth();
  const count = new Date(y, m + 1, 0).getDate();
  const move = (n: number) => setShown(iso(new Date(y, m + n, 1, 12)).slice(0, 7));
  const days = Array.from({ length: count }, (_, i) => `${shown}-${String(i + 1).padStart(2, '0')}`);
  const full = days.filter((d) => s.days[d]?.steps.length && completion(s.days[d]!) === 1).length;
  const soon = s.goals.filter((g) => !g.closed).sort((a, b) => a.due.localeCompare(b.due));
  return (
    <>
      <div className="row">
        <button type="button" className="quiet" aria-label="الشهر السابق" onClick={() => move(-1)}>
          ›
        </button>
        <Heading strong={MONTHS[m]!} rest={`${y} بنظرة`} />
        <button type="button" className="quiet" aria-label="الشهر القادم" onClick={() => move(1)}>
          ‹
        </button>
      </div>
      <div className="month">
        {DAY_LETTERS.map((l) => (
          <span key={l}>{l}</span>
        ))}
        {Array.from({ length: first.getDay() }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d, i) => (
          <button
            type="button"
            key={d}
            aria-label={longDate(d)}
            aria-current={d === today ? 'date' : undefined}
            className={
              s.days[d]?.steps.length
                ? completion(s.days[d]!) === 1
                  ? 'full'
                  : completion(s.days[d]!) > 0
                    ? 'some'
                    : ''
                : ''
            }
            onClick={() => setDate(d)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <p className="muted">
        {full} أيام مكتملة هالشهر · 🔥 سلسلتك {streak(s, today, yesterday)} يوم
      </p>
      {soon.length > 0 && (
        <>
          <Heading strong="قادم" rest="قريبًا" />
          <ul className="lines">
            {soon.map((g) => (
              <li key={g.id}>
                <span>{g.title}</span>
                <time>{longDate(g.due)}</time>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function Goals({ s, edit, today }: ViewProps) {
  const w = WORDS[s.theme];
  const [open, setOpen] = useState(''),
    [kind, setKind] = useState(''),
    [title, setTitle] = useState('');
  const g = s.goals.find((x) => x.id === open);
  const full = s.goals.filter((x) => !x.closed).length >= 5;
  const add = () => {
    const k = KINDS.find((x) => x.id === kind),
      t = title.trim() || k?.title;
    if (!t) return;
    const id = uid();
    edit((st) => {
      st.goals.push({
        id,
        kind: k?.id ?? 'custom',
        title: t,
        emoji: k?.emoji ?? '✨',
        why: '',
        due: '2027-12-31',
        created: today,
      });
      if (!st.goals.some((x) => x.id === st.mainGoalId && !x.closed)) st.mainGoalId = id;
    });
    setKind('');
    setTitle('');
    setOpen(id);
  };
  const change = (f: (x: (typeof s.goals)[number]) => void, undo?: string) =>
    edit((st) => {
      const x = st.goals.find((y) => y.id === open);
      if (x) f(x);
    }, undo);
  const reassign = (st: typeof s) => {
    if (!st.goals.some((x) => x.id === st.mainGoalId && !x.closed))
      st.mainGoalId = st.goals.find((x) => !x.closed)?.id ?? '';
  };
  return (
    <>
      <Heading strong={w.goals} />
      <GoalCards s={s} today={today} onOpen={(id) => setOpen(open === id ? '' : id)} />
      {g && (
        <section className="detail" key={g.id}>
          <h3>{g.title}</h3>
          <Field label="الاسم">
            <Draft
              value={g.title}
              maxLength={120}
              onSave={(v) =>
                v.trim() &&
                change((x) => {
                  x.title = v.trim();
                })
              }
            />
          </Field>
          <Field label="ليش هو مهم؟">
            <Draft
              multiline
              rows={3}
              value={g.why}
              maxLength={1000}
              onSave={(v) =>
                change((x) => {
                  x.why = v;
                })
              }
            />
          </Field>
          <Field label="التاريخ المطلوب">
            <input
              type="date"
              value={g.due}
              onChange={(e) =>
                e.target.value &&
                change((x) => {
                  x.due = e.target.value;
                })
              }
            />
          </Field>
          <ol className="stages">
            {FOCUS.map((f, i) => (
              <li
                key={f}
                className={
                  g.closed || i + 1 < stageOf(g, today).level
                    ? 'done'
                    : i + 1 === stageOf(g, today).level
                      ? 'here'
                      : ''
                }
              >
                <b>{i + 1}</b>
                {f}
                <small>
                  أسابيع {i * 4 + 1}–{i * 4 + 4}
                </small>
              </li>
            ))}
          </ol>
          <div className="chips">
            {!g.closed && g.id !== s.mainGoalId && (
              <button
                type="button"
                onClick={() =>
                  edit((st) => {
                    st.mainGoalId = g.id;
                  })
                }
              >
                ★ تحديدها: {w.main}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                edit(
                  (st) => {
                    const x = st.goals.find((y) => y.id === g.id)!;
                    if (x.closed) delete x.closed;
                    else x.closed = today;
                    reassign(st);
                  },
                  g.closed ? 'انفتحت من جديد' : w.closed,
                )
              }
            >
              {g.closed ? 'إعادة الفتح' : w.close}
            </button>
            <button
              type="button"
              onClick={() => {
                edit((st) => {
                  st.goals = st.goals.filter((x) => x.id !== g.id);
                  st.queue = st.queue.filter((q) => q.goalId !== g.id);
                  reassign(st);
                }, 'انحذف');
                setOpen('');
              }}
            >
              حذف
            </button>
          </div>
        </section>
      )}
      <section className="detail">
        <h3>{w.add}</h3>
        {full ? (
          <p className="muted">عندك 5 مفتوحة. إغلاق وحدة أو حذفها بيفتح مكان، والتركيز أحسن من الكثرة.</p>
        ) : (
          <>
            <Field label="النوع">
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="">هدف خاص فيني</option>
                {KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.emoji} {k.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={kind ? 'اسم مختلف (اختياري)' : 'اسم الهدف'}>
              <input value={title} dir="auto" maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <button type="button" className="primary" disabled={!kind && !title.trim()} onClick={add}>
              إضافة
            </button>
          </>
        )}
      </section>
    </>
  );
}
