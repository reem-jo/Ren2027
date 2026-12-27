import { dayOfYear } from '../../lib/dates.ts';
import { PROMPTS } from '../../lib/library.ts';
import { Draft, Heading, WORDS } from '../shared.tsx';
import type { DayProps } from './types.ts';

export function Notes({ d, editDay, date }: DayProps) {
  const label = WORDS.notes;
  const page = dayOfYear(date);
  return (
    <>
      <Heading strong={label} />
      <p className="prompt">✎ {PROMPTS[page % PROMPTS.length]}</p>
      <Draft
        multiline
        rows={6}
        aria-label={label}
        placeholder="مساحة للكتابة بحرية…"
        maxLength={20_000}
        value={d.note}
        onSave={(v) =>
          editDay((x) => {
            x.note = v;
          })
        }
      />
      <Draft
        multiline
        rows={2}
        aria-label="امتنان اليوم"
        placeholder="ممتنّة اليوم لـ…"
        maxLength={5000}
        value={d.gratitude}
        onSave={(v) =>
          editDay((x) => {
            x.gratitude = v;
          })
        }
      />
      <p className="pageno">— {page} —</p>
    </>
  );
}
