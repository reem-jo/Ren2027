import { useState } from 'react';
import type { Photos, State } from '../lib/types.ts';
import { Backup } from './settings/Backup.tsx';
import { Habits } from './settings/Habits.tsx';
import { DailyTime } from './settings/DailyTime.tsx';
import { Privacy } from './settings/Privacy.tsx';
import { Reminders } from './settings/Reminders.tsx';
import type { ViewProps } from './shared.tsx';

interface Props extends ViewProps {
  onLock: () => void;
  onReplace: (s: State, photos: Photos) => Promise<void>;
  onWipe: () => void;
}

const WIPE_WORD = 'حذف';

export function Settings({ onLock, onReplace, onWipe, ...view }: Props) {
  const [typed, setTyped] = useState('');
  return (
    <>
      <h1>الإعدادات</h1>
      <DailyTime {...view} />
      <Privacy {...view} onLock={onLock} />
      <Backup {...view} onReplace={onReplace} />
      <Habits {...view} />
      <Reminders {...view} />
      <section className="detail">
        <h3>على الشاشة الرئيسية</h3>
        <p>أندرويد: من Chrome، قائمة ⋮ ثم «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</p>
        <p>آيفون: من Safari، زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».</p>
      </section>
      <section className="detail danger">
        <h3>البدء من جديد</h3>
        <p>
          بيمسح كل إشي من هالجهاز نهائيًا. للتأكيد، كلمة <b>{WIPE_WORD}</b>:
        </p>
        <div className="row">
          <input aria-label="كلمة التأكيد" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <button type="button" disabled={typed.trim() !== WIPE_WORD} onClick={onWipe}>
            مسح نهائي
          </button>
        </div>
      </section>
    </>
  );
}
