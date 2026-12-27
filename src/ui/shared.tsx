import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Day, State, Theme } from '../lib/types.ts';

export type Edit = (change: (s: State) => void, undoLabel?: string) => void;
export type EditDay = (change: (d: Day) => void, undoLabel?: string) => void;
export interface ViewProps {
  s: State;
  edit: Edit;
  today: string;
}

interface Words {
  title: string;
  openIt: string;
  goals: string;
  goal: string;
  steps: string;
  stepsRest: string;
  main: string;
  end: string;
  closed: string;
  close: string;
  week: string;
  weekTitle: string;
  notes: string;
  add: string;
}

/** The same planner speaks two visual languages. */
export const WORDS: Record<Theme, Words> = {
  case: {
    title: 'ملف القضية',
    openIt: 'فتح الملف',
    goals: 'القضايا',
    goal: 'قضية',
    steps: 'أدلة',
    stepsRest: 'اليوم الثلاثة',
    main: 'القضية الأهم',
    end: 'حل القضية',
    closed: 'CASE CLOSED',
    close: 'إغلاق القضية',
    week: 'التقرير',
    weekTitle: 'تقرير الأسبوع',
    notes: 'ملاحظات التحقيق',
    add: 'فتح قضية جديدة',
  },
  soft: {
    title: 'أحلام وخطط',
    openIt: 'فتح الدفتر',
    goals: 'أهدافي',
    goal: 'هدف',
    steps: 'خطوات',
    stepsRest: 'اليوم الثلاث',
    main: 'الهدف الأهم',
    end: 'الوصول للهدف',
    closed: 'تحقّق',
    close: 'الهدف تحقّق',
    week: 'الأسبوع',
    weekTitle: 'مراجعة الأسبوع',
    notes: 'ملاحظاتي',
    add: 'إضافة هدف',
  },
};

export const Heading = ({ strong, rest }: { strong: string; rest?: string }) => (
  <h2 className="heading">
    <b>{strong}</b>
    {rest && <> {rest}</>}
  </h2>
);

export function Ring({ value, label }: { value: number; label?: string }) {
  const r = 26,
    c = 2 * Math.PI * r;
  return (
    <svg
      className="ring"
      viewBox="0 0 64 64"
      role="img"
      aria-label={`نسبة الإنجاز ${Math.round(value * 100)}%`}
    >
      <circle cx="32" cy="32" r={r} className="ring-base" />
      <circle
        cx="32"
        cy="32"
        r={r}
        className="ring-value"
        strokeDasharray={`${c * value} ${c}`}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="37" textAnchor="middle">
        {label ?? `${Math.round(value * 100)}%`}
      </text>
    </svg>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

/** Keeps typing local and saves after a short pause, on blur, and on unmount. */
export function Draft({
  value,
  onSave,
  multiline,
  ...rest
}: {
  value: string;
  onSave: (v: string) => void;
  multiline?: boolean;
  placeholder?: string;
  maxLength?: number;
  'aria-label'?: string;
  rows?: number;
}) {
  const [text, setText] = useState(value);
  const latest = useRef({ text, value, onSave });
  latest.current = { text, value, onSave };
  const flush = () => {
    const l = latest.current;
    if (l.text.trim() !== l.value.trim()) l.onSave(l.text);
  };
  // Take outside changes (undo, restore) without eating a space that was just typed.
  useEffect(() => {
    if (value.trim() !== latest.current.text.trim()) setText(value);
  }, [value]);
  useEffect(() => {
    const t = setTimeout(flush, 400);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    const hide = () => flush();
    window.addEventListener('ren-flush', hide);
    return () => {
      window.removeEventListener('ren-flush', hide);
      flush();
    };
  }, []);
  const props = { ...rest, value: text, onBlur: flush, dir: text ? ('auto' as const) : ('rtl' as const) };
  return multiline ? (
    <textarea {...props} onChange={(e) => setText(e.target.value)} />
  ) : (
    <input {...props} onChange={(e) => setText(e.target.value)} />
  );
}

export function PassphraseForm({
  action,
  onSubmit,
  confirm = true,
  hint,
}: {
  action: string;
  onSubmit: (p: string) => Promise<string | void>;
  confirm?: boolean;
  hint?: string;
}) {
  const [a, setA] = useState(''),
    [b, setB] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false);
  const go = async () => {
    if (confirm && a.length < 8) return setErr('العبارة لازم تكون 8 أحرف على الأقل.');
    if (confirm && a !== b) return setErr('العبارتين مش متطابقتين.');
    setBusy(true);
    setErr('');
    const problem = await onSubmit(a).catch(() => 'ما زبطت العملية. ما تغيّر إشي على بياناتك.');
    setBusy(false);
    if (problem) setErr(problem);
    else {
      setA('');
      setB('');
    }
  };
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        void go();
      }}
    >
      <Field label="عبارة المرور" hint={hint}>
        <input
          type="password"
          dir="auto"
          value={a}
          autoComplete={confirm ? 'new-password' : 'current-password'}
          onChange={(e) => setA(e.target.value)}
        />
      </Field>
      {confirm && (
        <Field label="تأكيد العبارة">
          <input
            type="password"
            dir="auto"
            value={b}
            autoComplete="new-password"
            onChange={(e) => setB(e.target.value)}
          />
        </Field>
      )}
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <button className="primary" disabled={busy || !a}>
        {busy ? 'لحظة…' : action}
      </button>
    </form>
  );
}

export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
