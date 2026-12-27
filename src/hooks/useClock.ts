import { useEffect, useState } from 'react';
import { iso } from '../lib/dates.ts';

const read = () => {
  const d = new Date();
  return { today: iso(d), now: d.getHours() * 60 + d.getMinutes() };
};

/** Today's date and the minute of the day. Catches up at once when the app returns to the front. */
export function useClock() {
  const [clock, setClock] = useState(read);
  useEffect(() => {
    const tick = () => setClock(read());
    const every = setInterval(tick, 20_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(every);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return clock;
}
