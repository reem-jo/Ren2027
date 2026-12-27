import { useState } from 'react';
import { uid } from '../../lib/engine.ts';
import { toIcs } from '../../lib/ics.ts';
import { download, type ViewProps } from '../shared.tsx';

const MAX_REMINDERS = 40;

export function Reminders({ s, edit, today }: ViewProps) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('12:00');
  const [showTitles, setShowTitles] = useState(false);
  const ready = title.trim() !== '' && time !== '' && s.reminders.length < MAX_REMINDERS;
  const sorted = [...s.reminders].sort((a, b) => a.time.localeCompare(b.time));

  const add = () => {
    edit((x) => {
      x.reminders.push({ id: uid(), title: title.trim(), time });
    });
    setTitle('');
  };
  const move = (id: string, to: string) =>
    edit((x) => {
      x.reminders = x.reminders.map((r) => (r.id === id ? { ...r, time: to } : r));
    });

  return (
    <section className="detail">
      <h3>التذكيرات</h3>
      <ul className="lines">
        {sorted.map((r) => (
          <li key={r.id}>
            <span>{r.title}</span>
            <input
              type="time"
              aria-label={`وقت ${r.title}`}
              value={r.time}
              onChange={(e) => {
                if (e.target.value) move(r.id, e.target.value);
              }}
            />
            <button
              type="button"
              className="quiet"
              aria-label={`حذف ${r.title}`}
              onClick={() =>
                edit((x) => {
                  x.reminders = x.reminders.filter((y) => y.id !== r.id);
                }, 'انحذف التذكير')
              }
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) add();
        }}
      >
        <input
          aria-label="تذكير خاص"
          placeholder="تذكير خاص"
          dir="auto"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <input type="time" aria-label="وقت التذكير" value={time} onChange={(e) => setTime(e.target.value)} />
        <button disabled={!ready}>إضافة</button>
      </form>
      <p className="muted">
        التطبيق ما بيرسل إشعارات لحاله حاليًا. للتنبيه والتطبيق مسكّر، التذكيرات بتنضاف لتقويم الهاتف:
      </p>
      <label className="check">
        <input type="checkbox" checked={showTitles} onChange={(e) => setShowTitles(e.target.checked)} /> إظهار
        نص التذكير بالتقويم
      </label>
      <small>تقويم الهاتف غالبًا بيتزامن مع Google. بدون هالخيار، بيظهر «Ren 2027» والوقت بس.</small>
      <button
        type="button"
        disabled={!s.reminders.length}
        onClick={() => download('ren-2027.ics', toIcs(s.reminders, today, showTitles), 'text/calendar')}
      >
        إضافة لتقويم الهاتف
      </button>
    </section>
  );
}
