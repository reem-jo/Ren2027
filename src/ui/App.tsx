import { useEffect, useRef, useState } from 'react';
import { useClock } from '../hooks/useClock.ts';
import { usePlanner } from '../hooks/usePlanner.ts';
import { addDays } from '../lib/dates.ts';
import { hasLock } from '../lib/store.ts';
import { emptyDay } from '../lib/validate.ts';
import { Board } from './board/Board.tsx';
import { Cover, Notice } from './Cover.tsx';
import { Glance, GoalCards, Goals } from './Goals.tsx';
import { Interview } from './Interview.tsx';
import { Settings } from './Settings.tsx';
import { Heading, PassphraseForm, WORDS, type EditDay } from './shared.tsx';
import { Today } from './Today.tsx';
import { Algorithm, Week } from './Week.tsx';

declare const __DEMO__: boolean;
type Tab = 'today' | 'goals' | 'board' | 'week' | 'algo' | 'more';

const COVER_TIME = 850; // matches the cover's CSS transition
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function App() {
  const { today, now } = useClock();
  const planner = usePlanner(today);
  const { status, state, saving, edit, undo } = planner;
  const [cover, setCover] = useState<'closed' | 'opening' | 'open'>('closed');
  const [tab, setTab] = useState<Tab>('today');
  const [picked, setPicked] = useState<string | null>(null); // null follows today, also past midnight
  const [turn, setTurn] = useState<'next' | 'prev'>('next');
  const touch = useRef<{ x: number; y: number } | null>(null);
  const date = picked ?? today;

  useEffect(() => {
    if (status === 'locked') setCover('closed');
  }, [status]);

  const openCover = () => {
    setCover('opening');
    setTimeout(() => setCover('open'), reducedMotion() ? 0 : COVER_TIME);
  };
  const setDate = (d: string) => {
    setTurn(d < date ? 'prev' : 'next');
    setPicked(d === today ? null : d);
    setTab('today');
    window.scrollTo(0, 0);
  };
  const closeCover = () => {
    setCover('closed');
    setTab('today');
    setPicked(null);
    window.scrollTo(0, 0);
  };
  const openTab = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };

  if (status === 'loading') return <main className="desk" />;
  if (status === 'other-tab')
    return (
      <Notice
        title="الملف انفتح بمكان ثاني"
        text="كل إشي محفوظ. التطبيق بيشتغل بمكان واحد كل مرة، عشان ما تضيع أي كتابة."
        action="متابعة من هون"
      />
    );
  if (status === 'broken')
    return (
      <Notice
        title="ما قدرنا نفتح التخزين"
        text="ما انحذف إشي. غالبًا السبب التصفح الخفي أو إن المتصفح مانع حفظ البيانات."
      />
    );
  if (status === 'new' && cover === 'open') return <Interview today={today} onDone={planner.create} />;

  if (!state || cover !== 'open') {
    return (
      <Cover opening={cover === 'opening'}>
        {status === 'locked' ? (
          <div className="unlock">
            <PassphraseForm
              confirm={false}
              action="فتح القفل"
              onSubmit={async (p) => {
                try {
                  await planner.unlock(p);
                } catch {
                  return 'العبارة مش صحيحة.';
                }
                openCover();
              }}
            />
          </div>
        ) : (
          <button type="button" className="primary openit" onClick={openCover}>
            {WORDS.openIt}
          </button>
        )}
      </Cover>
    );
  }

  const tabs: [Tab, string][] = [
    ['today', 'اليوم'],
    ['goals', WORDS.goals],
    ['board', 'اللوحة'],
    ['week', WORDS.week],
    ['algo', 'خوارزميتي'],
    ['more', 'الإعدادات'],
  ];
  const editDay: EditDay = (change, undoLabel) =>
    edit((s) => change((s.days[date] ??= emptyDay())), undoLabel);
  const view = { s: state, edit, today };
  const statusText = {
    saved: `محفوظ على جهازك${hasLock() ? ' 🔒' : ''}`,
    saving: 'بينحفظ…',
    failed: 'ما انحفظ! نسخة احتياطية فورًا من الإعدادات',
  }[saving];

  return (
    <main className="desk book">
      {__DEMO__ && <p className="demo">نسخة تجريبية ببيانات وهمية، وما بتحفظ إشي.</p>}
      <nav className="tabs" aria-label="أقسام الملف">
        <button type="button" className="to-cover" onClick={closeCover}>
          الغلاف
        </button>
        {tabs.map(([id, label]) => (
          <button
            type="button"
            key={id}
            className={id}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => openTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'board' ? (
        <Board {...view} />
      ) : (
        <>
          <aside className="paper side">
            <p className="title" dir="ltr">
              Ren <b>2027</b>
            </p>
            <Heading strong={WORDS.goals} />
            <GoalCards s={state} today={today} />
            <Glance s={state} today={today} setDate={setDate} />
          </aside>
          <section
            className="paper"
            onTouchStart={(e) => {
              const t = e.touches[0];
              const typing = (e.target as HTMLElement).closest('input, textarea, select');
              touch.current = t && tab === 'today' && !typing ? { x: t.clientX, y: t.clientY } : null;
            }}
            onTouchEnd={(e) => {
              const from = touch.current,
                t = e.changedTouches[0];
              if (!from || !t) return;
              const dx = t.clientX - from.x;
              // An Arabic book turns forward when the page is pulled to the right.
              if (Math.abs(dx) > 80 && Math.abs(t.clientY - from.y) < 50)
                setDate(addDays(date, dx > 0 ? 1 : -1));
            }}
          >
            <div className="spiral" aria-hidden="true" />
            <span className="ribbon" aria-hidden="true" />
            <div key={`${tab}-${date}`} className={`page ${turn}`}>
              {tab === 'today' && (
                <Today
                  {...view}
                  d={state.days[date] ?? emptyDay()}
                  editDay={editDay}
                  date={date}
                  setDate={setDate}
                  now={now}
                />
              )}
              {tab === 'goals' && <Goals {...view} />}
              {tab === 'goals' && (
                <div className="only-small">
                  <Glance s={state} today={today} setDate={setDate} />
                </div>
              )}
              {tab === 'week' && <Week {...view} setDate={setDate} />}
              {tab === 'algo' && <Algorithm {...view} />}
              {tab === 'more' && (
                <Settings
                  {...view}
                  onLock={() => void planner.lock()}
                  onReplace={planner.replace}
                  onWipe={() => void planner.wipe()}
                />
              )}
            </div>
          </section>
        </>
      )}
      {!__DEMO__ && (tab !== 'board' || saving === 'failed') && (
        <p className={`status ${saving}`} role="status">
          {statusText}
        </p>
      )}
      {undo && (
        <div className={`toast ${tab === 'board' ? 'above' : ''}`} role="status">
          <span>{undo.text}</span>
          <button type="button" onClick={undo.run}>
            تراجع
          </button>
        </div>
      )}
    </main>
  );
}
