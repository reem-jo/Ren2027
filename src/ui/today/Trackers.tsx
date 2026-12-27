import { Heading } from '../shared.tsx';
import { toggle, type DayProps } from './types.ts';

const WATER_GOAL = 8;
const FACES = ['😣', '😕', '😐', '🙂', '😄'];
const MOODS = ['صعب', 'تعبان', 'عادي', 'حلو', 'ممتاز'];
const MEALS = ['فطور', 'غداء', 'عشاء', 'سناك'];

export function Trackers({ d, editDay }: DayProps) {
  return (
    <>
      <Heading strong="متابعة" rest="يومية" />
      <div className="trackers">
        <section>
          <h3>
            الماء{' '}
            <b>
              {d.water}/{WATER_GOAL}
            </b>
          </h3>
          <div className="drops">
            {Array.from({ length: WATER_GOAL }, (_, i) => (
              <button
                type="button"
                key={i}
                aria-label={`${i + 1} من ${WATER_GOAL} أكواب`}
                aria-pressed={i < d.water}
                onClick={() =>
                  editDay((x) => {
                    x.water = x.water === i + 1 ? i : i + 1;
                  })
                }
              >
                <svg viewBox="0 0 20 26" aria-hidden="true">
                  <path d="M10 1C10 1 2 11 2 17a8 8 0 0 0 16 0C18 11 10 1 10 1Z" />
                </svg>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h3>المزاج {d.mood > 0 && <b>{MOODS[d.mood - 1]}</b>}</h3>
          <div className="moods">
            {FACES.map((f, i) => (
              <button
                type="button"
                key={f}
                aria-label={MOODS[i]}
                aria-pressed={d.mood === i + 1}
                onClick={() =>
                  editDay((x) => {
                    x.mood = x.mood === i + 1 ? 0 : i + 1;
                  })
                }
              >
                {f}
              </button>
            ))}
          </div>
        </section>
        <Stepper
          label="النوم"
          value={d.sleep}
          unit="س"
          step={0.5}
          max={14}
          start={7}
          set={(v) =>
            editDay((x) => {
              x.sleep = v;
            })
          }
        />
        <Stepper
          label="الحركة"
          value={d.move}
          unit="د"
          step={10}
          max={600}
          start={10}
          set={(v) =>
            editDay((x) => {
              x.move = v;
            })
          }
        />
        <section className="wide">
          <h3>الوجبات</h3>
          <div className="chips">
            {MEALS.map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={d.meals.includes(m)}
                onClick={() =>
                  editDay((x) => {
                    x.meals = toggle(x.meals, m);
                  })
                }
              >
                {m}
              </button>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function Stepper({
  label,
  value,
  unit,
  step,
  max,
  start,
  set,
}: {
  label: string;
  value: number;
  unit: string;
  step: number;
  max: number;
  start: number;
  set: (v: number) => void;
}) {
  return (
    <section>
      <h3>{label}</h3>
      <div className="stepper">
        <button
          type="button"
          aria-label={`${label}: زيادة`}
          onClick={() => set(value ? Math.min(max, value + step) : start)}
        >
          +
        </button>
        <output>{value ? `${value} ${unit}` : '—'}</output>
        <button
          type="button"
          aria-label={`${label}: تقليل`}
          disabled={!value}
          onClick={() => set(Math.max(0, value - step))}
        >
          −
        </button>
      </div>
    </section>
  );
}
