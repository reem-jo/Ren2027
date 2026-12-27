import { completion } from '../../lib/algorithm.ts';
import { addDays, DAY_LETTERS, longDate, weekOf } from '../../lib/dates.ts';
import type { State } from '../../lib/types.ts';

export function WeekStrip({
  s,
  date,
  today,
  setDate,
}: {
  s: State;
  date: string;
  today: string;
  setDate: (d: string) => void;
}) {
  const mark = (d: string) => {
    const day = s.days[d];
    const share = day ? completion(day) : 0;
    return share === 1 ? 'full' : share > 0 ? 'some' : '';
  };
  return (
    <nav className="strip" aria-label="أيام الأسبوع">
      <button
        type="button"
        className="quiet"
        aria-label="الأسبوع السابق"
        onClick={() => setDate(addDays(date, -7))}
      >
        ›
      </button>
      {weekOf(date).map((d, i) => (
        <button
          type="button"
          key={d}
          aria-current={d === date ? 'date' : undefined}
          aria-label={longDate(d)}
          className={d === today ? 'now' : ''}
          onClick={() => setDate(d)}
        >
          <span>{DAY_LETTERS[i]}</span>
          <i className={`dot ${mark(d)}`} />
          <b>{Number(d.slice(8))}</b>
        </button>
      ))}
      <button
        type="button"
        className="quiet"
        aria-label="الأسبوع القادم"
        onClick={() => setDate(addDays(date, 7))}
      >
        ‹
      </button>
    </nav>
  );
}
