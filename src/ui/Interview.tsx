import { useState } from 'react';
import { uid } from '../lib/engine.ts';
import { HABITS, KINDS, REMINDERS } from '../lib/library.ts';
import type { Goal, State } from '../lib/types.ts';
import { Field, PassphraseForm } from './shared.tsx';

const MINUTES: [number, string][] = [
  [15, '15 دقيقة'],
  [30, '30 دقيقة'],
  [45, '45 دقيقة'],
  [60, '60 دقيقة'],
  [90, '90 دقيقة'],
  [120, '120 دقيقة'],
  [180, '180 دقيقة'],
  [999, 'بلا حد'],
];

export function Interview({
  today,
  onDone,
}: {
  today: string;
  onDone: (s: State, passphrase: string | null) => Promise<void>;
}) {
  const [page, setPage] = useState(0);
  const [name, setName] = useState('');
  const [voice, setVoice] = useState<'f' | 'm'>('f');
  const [goals, setGoals] = useState<Goal[]>([]);
  const [own, setOwn] = useState('');
  const [minutes, setMinutes] = useState(30);
  const [main, setMain] = useState('');
  const [habits, setHabits] = useState<string[]>(HABITS.slice(0, 4));
  const [rem, setRem] = useState<string[]>(['أدلة اليوم جاهزة', 'وقت كوب ماء', 'كيف كان اليوم؟']);
  const [err, setErr] = useState('');

  const add = (kind: string, title: string, emoji: string) =>
    setGoals((g) => [...g, { id: uid(), kind, title, emoji, why: '', due: '2027-12-31', created: today }]);
  const toggleKind = (id: string) => {
    if (goals.some((g) => g.kind === id)) return setGoals(goals.filter((g) => g.kind !== id));
    if (goals.length >= 5) return;
    const k = KINDS.find((x) => x.id === id)!;
    add(k.id, k.title, k.emoji);
  };
  const patch = (id: string, p: Partial<Goal>) =>
    setGoals(goals.map((g) => (g.id === id ? { ...g, ...p } : g)));
  const flip = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

  const finish = async (pass: string | null) => {
    await onDone(
      {
        v: 1,
        name: name.trim(),
        voice,
        theme: 'case',
        goals,
        mainGoalId: goals.some((g) => g.id === main) ? main : goals[0]!.id,
        minutes,
        habits: habits.map((title) => ({ id: uid(), title })),
        reminders: REMINDERS.filter(([t]) => rem.includes(t)).map(([title, time]) => ({
          id: uid(),
          title,
          time,
        })),
        queue: [],
        days: {},
        lockAfter: 2,
      },
      pass,
    );
  };

  const pages = [
    {
      title: 'أهلًا! خلينا نفتح ملف 2027',
      sub: 'بتاخذ دقيقتين. شو الاسم اللي بنكتبه على الملف؟',
      ok: name.trim() !== '',
      body: (
        <>
          <Field label="الاسم">
            <input value={name} maxLength={40} dir="auto" onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="chips" role="group" aria-label="صيغة المخاطبة">
            <button type="button" aria-pressed={voice === 'f'} onClick={() => setVoice('f')}>
              خاطبني بالمؤنث
            </button>
            <button type="button" aria-pressed={voice === 'm'} onClick={() => setVoice('m')}>
              خاطبني بالمذكر
            </button>
          </div>
        </>
      ),
    },
    {
      title: 'شو أهدافك لسنة 2027؟',
      sub: `لحد 5 أهداف، وبتتغير بأي وقت. تم اختيار ${goals.length} من 5.`,
      ok: goals.length > 0,
      body: (
        <>
          <div className="kinds">
            {KINDS.map((k) => (
              <button
                type="button"
                key={k.id}
                aria-pressed={goals.some((g) => g.kind === k.id)}
                disabled={goals.length >= 5 && !goals.some((g) => g.kind === k.id)}
                onClick={() => toggleKind(k.id)}
              >
                <span aria-hidden="true">{k.emoji}</span>
                {k.title}
              </button>
            ))}
          </div>
          {goals
            .filter((g) => g.kind === 'custom')
            .map((g) => (
              <p key={g.id} className="row">
                <span>✨ {g.title}</span>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setGoals(goals.filter((x) => x !== g))}
                >
                  حذف
                </button>
              </p>
            ))}
          <div className="row">
            <input
              aria-label="هدف آخر"
              placeholder="هدف آخر بكلماتك"
              dir="auto"
              maxLength={120}
              value={own}
              onChange={(e) => setOwn(e.target.value)}
            />
            <button
              type="button"
              disabled={!own.trim() || goals.length >= 5}
              onClick={() => {
                add('custom', own.trim(), '✨');
                setOwn('');
              }}
            >
              إضافة
            </button>
          </div>
        </>
      ),
    },
    {
      title: 'ليش هالأهداف مهمة؟',
      sub: 'السبب اختياري، بس بيساعد بالأيام الصعبة.',
      ok: goals.every((g) => g.due),
      body: goals.map((g) => (
        <fieldset key={g.id}>
          <legend>
            {g.emoji} {g.title}
          </legend>
          <Field label="السبب">
            <input
              value={g.why}
              dir="auto"
              maxLength={1000}
              onChange={(e) => patch(g.id, { why: e.target.value })}
            />
          </Field>
          <Field label="التاريخ المطلوب">
            <input
              type="date"
              min={today}
              max="2028-12-31"
              value={g.due}
              onChange={(e) => patch(g.id, { due: e.target.value })}
            />
          </Field>
        </fieldset>
      )),
    },
    {
      title: 'كم دقيقة باليوم لأهدافك؟',
      sub: 'الخطوات الثلاث مع بعض ما بتتجاوز هالوقت.',
      ok: true,
      body: (
        <div className="chips">
          {MINUTES.map(([m, t]) => (
            <button type="button" key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>
              {t}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'أي هدف هو الأهم هلأ؟',
      sub: 'بياخذ خطوة من الخطوات الثلاث كل يوم.',
      ok: true,
      body: (
        <div className="stack">
          {goals.map((g) => (
            <button
              type="button"
              className="option"
              key={g.id}
              aria-pressed={(goals.some((x) => x.id === main) ? main : goals[0]?.id) === g.id}
              onClick={() => setMain(g.id)}
            >
              {g.emoji} {g.title}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'عادات للمتابعة',
      sub: 'القليل الثابت أحسن من الكثير المتقطع.',
      ok: true,
      body: (
        <div className="chips">
          {HABITS.map((h) => (
            <button
              type="button"
              key={h}
              aria-pressed={habits.includes(h)}
              onClick={() => setHabits(flip(habits, h))}
            >
              {h}
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'تذكيرات يومية صغيرة',
      sub: 'لمسة للتفعيل أو الإلغاء. الأوقات بتتعدل من الإعدادات.',
      ok: true,
      body: (
        <div className="stack">
          {REMINDERS.map(([t, time]) => (
            <button
              type="button"
              className="option split"
              key={t}
              aria-pressed={rem.includes(t)}
              onClick={() => setRem(flip(rem, t))}
            >
              <span>{t}</span>
              <time>{time}</time>
            </button>
          ))}
        </div>
      ),
    },
    {
      title: 'قفل الملف',
      sub: 'عبارة المرور بتشفّر كل إشي على هالجهاز. ما حدا بيقدر يسترجعها، ولا حتى التطبيق: إذا انتست، بتضيع البيانات.',
      ok: true,
      last: true,
      body: (
        <>
          <PassphraseForm
            action="تشفير وفتح الملف"
            onSubmit={(p) => finish(p)}
            hint="عبارة طويلة بتتذكرها أحسن من كلمة قصيرة ومعقدة."
          />
          <button
            type="button"
            className="quiet"
            onClick={() =>
              finish(null).catch(() => setErr('ما زبط الحفظ على هالجهاز. لازم متصفح عادي مش خفي.'))
            }
          >
            متابعة بدون قفل
          </button>
          <small>بدون قفل، أي شخص بيفتح هالجهاز بيقدر يقرأ يومياتك.</small>
          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
        </>
      ),
    },
  ];
  const p = pages[page]!;
  return (
    <main className="desk">
      <section className="paper interview">
        <div
          className="progress"
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={pages.length}
          aria-valuenow={page + 1}
          aria-label="تقدم المقابلة"
        >
          {pages.map((_, i) => (
            <i key={i} className={i <= page ? 'on' : ''} />
          ))}
        </div>
        <h1 key={page}>{p.title}</h1>
        <p className="muted">{p.sub}</p>
        <div className="stack">{p.body}</div>
        <footer className="row">
          {page > 0 ? (
            <button type="button" className="quiet" onClick={() => setPage(page - 1)}>
              السابق
            </button>
          ) : (
            <span />
          )}
          {!('last' in p) && (
            <button
              type="button"
              className="primary"
              disabled={!p.ok}
              onClick={() => {
                setPage(page + 1);
                window.scrollTo(0, 0);
              }}
            >
              التالي
            </button>
          )}
        </footer>
      </section>
    </main>
  );
}
