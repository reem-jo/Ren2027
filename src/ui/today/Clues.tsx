import { useState } from 'react';
import { completion } from '../../lib/algorithm.ts';
import { pick, uid } from '../../lib/engine.ts';
import type { Slot, Step } from '../../lib/types.ts';
import { Draft, Heading, WORDS } from '../shared.tsx';
import type { DayProps } from './types.ts';

const SLOT: Record<Slot, string> = { morning: 'صباحًا', noon: 'ظهرًا', evening: 'مساءً' };

/** The three daily steps, tied together by the red thread. */
export function Clues(props: DayProps) {
  const { s, d, date, today } = props;
  const w = WORDS[s.theme];
  const complete = completion(d) === 1;
  const hasOpenGoal = s.goals.some((g) => !g.closed);
  const emptyText =
    date > today
      ? 'بتجهز لما يوصل يومها.'
      : hasOpenGoal
        ? 'ما في خطوات مسجلة لهاليوم.'
        : `ما في ${w.goal} مفتوحة. الإضافة من «${w.goals}».`;

  return (
    <>
      <Heading strong={w.steps} rest={w.stepsRest} />
      {d.steps.length === 0 ? (
        <p className="muted">{emptyText}</p>
      ) : (
        <ol className="thread">
          {d.steps.map((step) => (
            <Clue key={step.id} step={step} {...props} />
          ))}
          <li className={`knot ${complete ? 'done' : ''}`}>
            <span>{complete ? 'اكتمل خيط اليوم' : w.end}</span>
          </li>
        </ol>
      )}
    </>
  );
}

function Clue({ step, s, edit, editDay, date, today, now }: DayProps & { step: Step }) {
  const [editing, setEditing] = useState(false);
  const goal = s.goals.find((g) => g.id === step.goalId);

  const change = (f: (x: Step) => void) =>
    editDay((d) => {
      const found = d.steps.find((x) => x.id === step.id);
      if (found) f(found);
    });

  /** Puts another idea in this step's place; a postponed step waits in the queue for tomorrow. */
  const replace = (postpone: boolean) =>
    edit(
      (next) => {
        const steps = next.days[date]?.steps ?? [];
        const index = steps.findIndex((x) => x.id === step.id);
        const owner = next.goals.find((g) => g.id === step.goalId);
        if (index < 0 || !owner) return;
        const othersTake = steps.reduce((sum, x) => sum + (x.id === step.id ? 0 : x.min), 0);
        const idea = pick(
          next,
          owner,
          date,
          Math.max(5, next.minutes - othersTake),
          steps.map((x) => x.text),
        );
        if (postpone) next.queue.push({ ...step, id: uid() });
        steps[index] = { ...step, id: uid(), text: idea.text, min: idea.min };
      },
      postpone ? 'تأجّلت الخطوة لبكرا' : 'تبدّلت الخطوة',
    );

  /** Books the step in the first gap that fits, from the next quarter hour on. */
  const schedule = () =>
    editDay((d) => {
      let start = date === today ? Math.ceil((now + 1) / 15) * 15 : 9 * 60;
      for (const e of [...d.events].sort((a, b) => a.start - b.start)) {
        if (e.start < start + step.min && e.start + e.dur > start) start = e.start + e.dur;
      }
      d.events.push({
        id: uid(),
        title: step.text,
        start: Math.min(start, 1435),
        dur: step.min,
        done: false,
      });
    });

  return (
    <li className={step.done ? 'done' : ''}>
      <button
        type="button"
        className="pin"
        role="checkbox"
        aria-checked={step.done}
        aria-label={step.text}
        onClick={() =>
          change((x) => {
            x.done = !x.done;
          })
        }
      />
      <div>
        <small>{SLOT[step.slot]}</small>
        {editing ? (
          <Draft
            value={step.text}
            aria-label="نص الخطوة"
            maxLength={300}
            onSave={(v) => {
              if (v.trim())
                change((x) => {
                  x.text = v.trim();
                });
            }}
          />
        ) : (
          <p>{step.text}</p>
        )}
        <p className="tags">
          <span>
            {step.min} {step.min > 10 ? 'دقيقة' : 'دقائق'}
          </span>
          {goal && (
            <span className="tag">
              {goal.id === s.mainGoalId ? '★ ' : ''}
              {goal.title}
            </span>
          )}
        </p>
        {!step.done && (
          <p className="tools">
            <button type="button" onClick={() => setEditing(!editing)}>
              {editing ? 'تم' : 'تعديل'}
            </button>
            <button type="button" onClick={() => replace(false)}>
              تبديل
            </button>
            {date >= today && (
              <button type="button" onClick={() => replace(true)}>
                لبكرا
              </button>
            )}
            <button type="button" onClick={schedule}>
              للجدول
            </button>
          </p>
        )}
      </div>
      {step.done && (
        <span className="stamp" aria-hidden="true">
          تمّ
          <small>
            {Number(date.slice(8))}·{Number(date.slice(5, 7))}
          </small>
        </span>
      )}
    </li>
  );
}
