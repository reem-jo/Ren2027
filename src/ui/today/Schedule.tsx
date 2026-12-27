import { useState } from 'react';
import { clock, toMinutes } from '../../lib/dates.ts';
import { freeMinutes, uid } from '../../lib/engine.ts';
import { Heading } from '../shared.tsx';
import { toggle, type DayProps } from './types.ts';

interface Part {
  id: string;
  name: string;
  from: number;
  to: number;
}

const PARTS: Part[] = [
  { id: 'dawn', name: 'الفجر', from: 0, to: 360 },
  { id: 'morning', name: 'الصباح', from: 360, to: 720 },
  { id: 'noon', name: 'الظهر', from: 720, to: 1020 },
  { id: 'evening', name: 'المساء', from: 1020, to: 1260 },
  { id: 'night', name: 'الليل', from: 1260, to: 1440 },
];
const DAY_START = 360;
const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

function span(minutes: number) {
  const h = Math.floor(minutes / 60),
    m = minutes % 60;
  return [h > 0 ? `${h} س` : '', m > 0 || h === 0 ? `${m} د` : ''].filter(Boolean).join(' ');
}

export function Schedule(props: DayProps) {
  const { s, d, editDay, date, today, now } = props;
  const [adding, setAdding] = useState('');
  const isToday = date === today;
  const planned = d.events.reduce((sum, e) => sum + e.dur, 0);
  const inPart = (p: Part, minute: number) => minute >= p.from && minute < p.to;

  return (
    <>
      <Heading strong="جدول" rest="يومي" />
      <p className="muted">
        مخطط {span(planned)} · وقت حر{' '}
        {span(freeMinutes(d.events, isToday ? Math.max(DAY_START, now) : DAY_START))}
      </p>
      <div className="parts">
        {PARTS.map((part) => {
          const events = d.events.filter((e) => inPart(part, e.start)).sort((a, b) => a.start - b.start);
          const reminders = s.reminders
            .filter((r) => inPart(part, toMinutes(r.time)))
            .sort((a, b) => a.time.localeCompare(b.time));
          const empty = events.length === 0 && reminders.length === 0;
          const current = isToday && inPart(part, now);
          if (part.id === 'dawn' && empty) return null;

          return (
            <section key={part.id} className={`part ${part.id} ${isToday && now >= part.to ? 'past' : ''}`}>
              <h3>
                {part.name}
                {current && <time>الآن {clock(now)}</time>}
                <button
                  type="button"
                  aria-label={`إضافة موعد: ${part.name}`}
                  onClick={() => setAdding(part.id)}
                >
                  +
                </button>
              </h3>
              {events.map((e) => (
                <div key={e.id} className={`event ${e.done ? 'done' : ''}`}>
                  <button
                    type="button"
                    className="tick"
                    role="checkbox"
                    aria-checked={e.done}
                    aria-label={e.title}
                    onClick={() =>
                      editDay((x) => {
                        x.events = x.events.map((y) => (y.id === e.id ? { ...y, done: !y.done } : y));
                      })
                    }
                  />
                  <span>
                    {e.title}
                    <small>
                      {clock(e.start)} · {span(e.dur)}
                    </small>
                  </span>
                  <button
                    type="button"
                    className="quiet"
                    aria-label={`حذف ${e.title}`}
                    onClick={() =>
                      editDay((x) => {
                        x.events = x.events.filter((y) => y.id !== e.id);
                      }, 'انحذف الموعد')
                    }
                  >
                    ×
                  </button>
                </div>
              ))}
              {reminders.map((r) => (
                <div key={r.id} className={`event reminder ${d.reminders.includes(r.id) ? 'done' : ''}`}>
                  <button
                    type="button"
                    className="tick"
                    role="checkbox"
                    aria-checked={d.reminders.includes(r.id)}
                    aria-label={r.title}
                    onClick={() =>
                      editDay((x) => {
                        x.reminders = toggle(x.reminders, r.id);
                      })
                    }
                  />
                  <span>
                    {r.title}
                    <small>{r.time} · تذكير</small>
                  </span>
                </div>
              ))}
              {empty && adding !== part.id && <p className="free">وقت حر</p>}
              {adding === part.id && (
                <NewEvent
                  start={current ? Math.min(part.to - 15, Math.ceil(now / 30) * 30) : part.from}
                  onCancel={() => setAdding('')}
                  onAdd={(title, start, dur) => {
                    editDay((x) => {
                      x.events.push({ id: uid(), title, start, dur, done: false });
                    });
                    setAdding('');
                  }}
                />
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function NewEvent({
  start,
  onAdd,
  onCancel,
}: {
  start: number;
  onAdd: (title: string, start: number, dur: number) => void;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState(clock(start));
  const [dur, setDur] = useState(30);
  const ready = title.trim() !== '' && time !== '';

  return (
    <form
      className="newevent"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) onAdd(title.trim(), toMinutes(time), dur);
      }}
    >
      <input
        autoFocus
        aria-label="شو في بهالوقت؟"
        placeholder="شو في بهالوقت؟"
        dir="auto"
        maxLength={200}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="row">
        <input type="time" aria-label="وقت البداية" value={time} onChange={(e) => setTime(e.target.value)} />
        <select aria-label="المدة" value={dur} onChange={(e) => setDur(Number(e.target.value))}>
          {DURATIONS.map((m) => (
            <option key={m} value={m}>
              {span(m)}
            </option>
          ))}
        </select>
      </div>
      <div className="row">
        <button type="button" className="quiet" onClick={onCancel}>
          إلغاء
        </button>
        <button className="primary" disabled={!ready}>
          إضافة
        </button>
      </div>
    </form>
  );
}
