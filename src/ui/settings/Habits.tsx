import { useState } from 'react';
import { uid } from '../../lib/engine.ts';
import type { ViewProps } from '../shared.tsx';

const MAX_HABITS = 20;

export function Habits({ s, edit }: ViewProps) {
  const [title, setTitle] = useState('');
  const ready = title.trim() !== '' && s.habits.length < MAX_HABITS;
  const add = () => {
    edit((x) => {
      x.habits.push({ id: uid(), title: title.trim() });
    });
    setTitle('');
  };
  return (
    <section className="detail">
      <h3>العادات</h3>
      <ul className="lines">
        {s.habits.map((h) => (
          <li key={h.id}>
            <span>{h.title}</span>
            <button
              type="button"
              className="quiet"
              aria-label={`حذف ${h.title}`}
              onClick={() =>
                edit((x) => {
                  x.habits = x.habits.filter((y) => y.id !== h.id);
                }, 'انحذفت العادة')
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
          aria-label="عادة جديدة"
          placeholder="عادة جديدة"
          dir="auto"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button disabled={!ready}>إضافة</button>
      </form>
    </section>
  );
}
