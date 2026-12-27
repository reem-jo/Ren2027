import { dayOfYear } from '../../lib/dates.ts';
import { PROMPTS } from '../../lib/library.ts';
import { Draft, Heading, WORDS } from '../shared.tsx';
import type { DayProps } from './types.ts';

export function Notes({ s, d, editDay, date }: DayProps) {
  const label = WORDS[s.theme].notes;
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
        placeholder={s.voice === 'f' ? 'ممتنّة اليوم لـ…' : 'ممتنّ اليوم لـ…'}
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
