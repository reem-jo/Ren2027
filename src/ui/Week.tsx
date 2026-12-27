import { useState } from 'react';
import { completion, evidence, findRules, streak, MIN_SIDE } from '../lib/algorithm.ts';
import { addDays, DAY_LETTERS, dayName, longDate, weekOf } from '../lib/dates.ts';
import { yesterday } from '../lib/engine.ts';
import { WORDS, type ViewProps } from './shared.tsx';

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function Week({ s, today, setDate }: ViewProps & { setDate: (d: string) => void }) {
  const w = WORDS[s.theme];
  const [at, setAt] = useState(today);
  const week = weekOf(at);
  const steps = week.flatMap((d) => (s.days[d]?.steps ?? []).map((x) => ({ ...x, d })));
  const done = steps.filter((x) => x.done).length;
  const late = steps.filter((x) => !x.done && x.d < today);
  const best = week
    .filter((d) => s.days[d]?.steps.length)
    .sort((a, b) => completion(s.days[b]!) - completion(s.days[a]!))[0];
  const share = steps.length ? done / steps.length : 0;
  const daysUsed = week.filter((d) => s.days[d]?.steps.length).length;
  // Too early in the week to judge it.
  const advice =
    daysUsed < 3
      ? ''
      : share >= 0.8
        ? 'إيقاع ممتاز. نفس الوقت اليومي مناسب للأسبوع الجاي.'
        : share >= 0.4
          ? 'أسبوع منيح. تثبيت موعد للخطوة المسائية بالجدول ممكن يكمّل الباقي.'
          : 'أسبوع ثقيل، وهذا طبيعي. تقليل الدقائق اليومية من الإعدادات بيسهّل الرجوع.';
  return (
    <>
      <div className="row">
        <button
          type="button"
          className="quiet"
          aria-label="الأسبوع السابق"
          onClick={() => setAt(addDays(at, -7))}
        >
          ›
        </button>
        <h1 className="center">{w.weekTitle}</h1>
        <button
          type="button"
          className="quiet"
          aria-label="الأسبوع القادم"
          onClick={() => setAt(addDays(at, 7))}
        >
          ‹
        </button>
      </div>
      <p className="muted center">
        {longDate(week[0]!)} – {longDate(week[6]!)}
      </p>
      <p className="big">
        <b>{pct(share)}</b> {done} من {steps.length} خطوة منجزة
      </p>
      <div className="orbs">
        {week.map((d, i) => {
          const x = s.days[d],
            c = x ? completion(x) : 0;
          return (
            <button type="button" key={d} aria-label={`${longDate(d)}: ${pct(c)}`} onClick={() => setDate(d)}>
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="16" className={`mood m${x?.mood ?? 0}`} />
                <circle
                  cx="22"
                  cy="22"
                  r="20"
                  className="ring-value"
                  strokeDasharray={`${125.7 * c} 125.7`}
                  transform="rotate(-90 22 22)"
                />
                {c === 1 && (
                  <text x="22" y="28" textAnchor="middle">
                    ✦
                  </text>
                )}
              </svg>
              {DAY_LETTERS[i]}
            </button>
          );
        })}
      </div>
      <p className="muted center">اللون = المزاج · الدائرة = الخطوات · ✦ = يوم مكتمل</p>
      <div className="scroll">
        <table className="habits grid">
          <thead>
            <tr>
              <th scope="col">{w.goals}</th>
              {week.map((d, i) => (
                <th scope="col" key={d}>
                  {DAY_LETTERS[i]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.goals.map((g) => (
              <tr key={g.id}>
                <th scope="row">{g.title}</th>
                {week.map((d) => {
                  const xs = s.days[d]?.steps.filter((x) => x.goalId === g.id) ?? [];
                  const all = xs.length > 0 && xs.every((x) => x.done);
                  return (
                    <td key={d}>
                      <span role="img" aria-label={!xs.length ? 'بدون خطوة' : all ? 'منجزة' : 'غير منجزة'}>
                        {!xs.length ? '·' : all ? '●' : '○'}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="lines">
        <li>
          <span>أنجزت</span>
          <b>{done}</b>
        </li>
        <li>
          <span>متأخر</span>
          <b>{late.length}</b>
        </li>
        <li>
          <span>سلسلة الأيام المكتملة</span>
          <b>🔥 {streak(s, today, yesterday)}</b>
        </li>
        {best && completion(s.days[best]!) > 0 && (
          <li>
            <span>أقوى يوم</span>
            <b>{dayName(best)}</b>
          </li>
        )}
      </ul>
      {advice && <p className="advice">{advice}</p>}
    </>
  );
}

export function Algorithm({ s, today }: ViewProps) {
  const n = evidence(s, today).length,
    rules = findRules(s, today);
  return (
    <>
      <h1 dir="ltr" className="mono">
        My Algorithm
      </h1>
      <p className="muted">قواعدك الخاصة، مستخرجة من أيامك، وعلى جهازك فقط.</p>
      <pre className="code" dir="ltr">
        <span className="c">{`// ${n} days of evidence`}</span>
        {rules.length
          ? rules.map((r) => (
              <span key={r.code}>
                {`\nif (${r.code})\n  steps → `}
                <b>{pct(r.on)}</b>
                <i>{`  // else ${pct(r.off)}`}</i>
              </span>
            ))
          : `\nwhile (learning) {\n  live(today);\n}`}
      </pre>
      {rules.length ? (
        <div className="stack">
          {rules.map((r) => (
            <section key={r.code} className="rule">
              <p>{r.meaning}</p>
              <div className="cmp">
                <span>مع الشرط</span>
                <div className="bar">
                  <i style={{ width: pct(r.on) }} />
                </div>
                <b>{pct(r.on)}</b>
              </div>
              <div className="cmp">
                <span>بدونه</span>
                <div className="bar off">
                  <i style={{ width: pct(r.off) }} />
                </div>
                <b>{pct(r.off)}</b>
              </div>
              <small>من {r.days} يوم</small>
            </section>
          ))}
          <p className="muted">هاي أنماط، مش إثبات إن إشي سبب إشي. والأيام القليلة ممكن تضلل.</p>
        </div>
      ) : (
        <p className="advice">
          لسا ما في أدلة كافية. القاعدة بتظهر لما يكون في {MIN_SIDE} أيام على الأقل مع الشرط و{MIN_SIDE}{' '}
          بدونه، وفرق واضح بالإنجاز. تسجيل النوم والماء والمزاج بيسرّعها.
        </p>
      )}
    </>
  );
}
