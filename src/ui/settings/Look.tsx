import { Draft, Field, type ViewProps } from '../shared.tsx';

const MINUTES = [15, 30, 45, 60, 90, 120, 180, 999];

export function Look({ s, edit }: ViewProps) {
  return (
    <section className="detail">
      <h3>الشكل</h3>
      <div className="themes">
        <button
          type="button"
          className="t-case"
          aria-pressed={s.theme === 'case'}
          onClick={() =>
            edit((x) => {
              x.theme = 'case';
            })
          }
        >
          <i />
          <span>ملف القضية</span>
        </button>
        <button
          type="button"
          className="t-soft"
          aria-pressed={s.theme === 'soft'}
          onClick={() =>
            edit((x) => {
              x.theme = 'soft';
            })
          }
        >
          <i />
          <span>الدفتر الناعم</span>
        </button>
      </div>
      <Field label="الاسم">
        <Draft
          value={s.name}
          maxLength={40}
          onSave={(v) => {
            if (v.trim())
              edit((x) => {
                x.name = v.trim();
              });
          }}
        />
      </Field>
      <Field label="صيغة المخاطبة">
        <select
          value={s.voice}
          onChange={(e) => {
            const voice = e.target.value === 'm' ? 'm' : 'f';
            edit((x) => {
              x.voice = voice;
            });
          }}
        >
          <option value="f">مؤنث</option>
          <option value="m">مذكر</option>
        </select>
      </Field>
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
