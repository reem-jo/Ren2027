import { completion } from '../lib/algorithm.ts';
import { dayName, dayOfYear, daysBetween, longDate } from '../lib/dates.ts';
import { LINES } from '../lib/library.ts';
import { OWNER, Ring } from './shared.tsx';
import { Clues } from './today/Clues.tsx';
import { Habits } from './today/Habits.tsx';
import { Notes } from './today/Notes.tsx';
import { Schedule } from './today/Schedule.tsx';
import { Trackers } from './today/Trackers.tsx';
import { WeekStrip } from './today/WeekStrip.tsx';
import type { DayProps } from './today/types.ts';

/** Everything about one day, on one page. */
export function Today({ setDate, ...day }: DayProps & { setDate: (d: string) => void }) {
  const { s, d, date, today, now } = day;
  const main = s.goals.find((g) => g.id === s.mainGoalId && !g.closed);
  const daysLeft = main ? daysBetween(today, main.due) : -1;
  const greeting =
    date < today
      ? 'صفحة سابقة، والتعديل عليها مفتوح'
      : date > today
        ? 'صفحة جاية'
        : `${now < 720 ? 'صباح الخير' : 'مساء الخير'}، ${OWNER}`;

  return (
    <>
      <header className="dayhead">
        <div className="plate">
          <h1>{dayName(date)}</h1>
          <p>{longDate(date)}</p>
        </div>
        <Ring value={completion(d)} />
      </header>
      <p className="greet">
        {greeting} · <bdi>{LINES[dayOfYear(date) % LINES.length]}</bdi>
      </p>
      {main && daysLeft >= 0 && (
        <p className="count">
          ★ باقي {daysLeft} يوم على «{main.title}»
        </p>
      )}
      <WeekStrip s={s} date={date} today={today} setDate={setDate} />
      {date !== today && (
        <button type="button" className="quiet" onClick={() => setDate(today)}>
          الرجوع لليوم
        </button>
      )}
      <Clues {...day} />
      <Schedule {...day} />
      <Trackers {...day} />
      <Habits {...day} />
      <Notes {...day} />
    </>
  );
}
