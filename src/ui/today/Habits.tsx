import { DAY_LETTERS, dayName, weekOf } from '../../lib/dates.ts';
import { emptyDay } from '../../lib/validate.ts';
import { toggle, type DayProps } from './types.ts';

/** Habits for the whole week, so a missed tick can still be filled in. */
export function Habits({ s, edit, date, today }: DayProps) {
  if (s.habits.length === 0) return null;
  const week = weekOf(date);
  return (
    <table className="habits">
      <thead>
        <tr>
          <th scope="col">العادات</th>
          {week.map((x, i) => (
            <th scope="col" key={x} className={x === date ? 'here' : ''}>
              {DAY_LETTERS[i]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {s.habits.map((h) => (
          <tr key={h.id}>
            <th scope="row">{h.title}</th>
            {week.map((x) => {
              const on = !!s.days[x]?.habits.includes(h.id);
              return (
                <td key={x}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={x > today}
                    aria-label={`${h.title}، ${dayName(x)}`}
                    onClick={() =>
                      edit((st) => {
                        const t = (st.days[x] ??= emptyDay());
                        t.habits = toggle(t.habits, h.id);
                      })
                    }
                  />
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
