import { Field, type ViewProps } from '../shared.tsx';

const MINUTES = [15, 30, 45, 60, 90, 120, 180, 999];

export function DailyTime({ s, edit }: ViewProps) {
  return (
    <section className="detail">
      <h3>وقت الأهداف</h3>
      <Field label="دقائق اليوم للأهداف" hint="بيطبّق من بكرا.">
        <select
          value={s.minutes}
          onChange={(e) => {
            const minutes = Number(e.target.value);
            edit((x) => {
              x.minutes = minutes;
            });
          }}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m === 999 ? 'بلا حد' : `${m} دقيقة`}
            </option>
          ))}
        </select>
      </Field>
    </section>
  );
}
