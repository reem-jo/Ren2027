import { useState } from 'react';
import { photoIds } from '../../lib/board.ts';
import { hasLock, setPassphrase, verify } from '../../lib/store.ts';
import { Field, PassphraseForm, type ViewProps } from '../shared.tsx';

type Panel = 'none' | 'check-old' | 'choose-new' | 'remove';
const LOCK_TIMES: [number, string][] = [
  [0, 'فورًا'],
  [1, 'دقيقة'],
  [2, 'دقيقتين'],
  [5, '5 دقائق'],
  [15, '15 دقيقة'],
];
const WRONG = 'العبارة مش صحيحة.';

export function Privacy({ s, edit, onLock }: ViewProps & { onLock: () => void }) {
  const [locked, setLocked] = useState(hasLock);
  const [panel, setPanel] = useState<Panel>('none');
  const [message, setMessage] = useState('');

  const finish = (nowLocked: boolean, text: string) => {
    setLocked(nowLocked);
    setPanel('none');
    setMessage(text);
  };

  return (
    <section className="detail">
      <h3>الخصوصية والقفل</h3>
      <p className="muted">
        {locked
          ? '🔒 بياناتك مشفّرة على هالجهاز (AES-256).'
          : '⚠️ بياناتك محفوظة بدون تشفير. أي شخص بيفتح الجهاز بيقدر يقرأها.'}{' '}
        التطبيق ما بيبعت إشي لأي سيرفر.
      </p>
      {message && (
        <p className="advice" role="status">
          {message}
        </p>
      )}
      {locked && (
        <Field label="القفل التلقائي بعد الخروج من التطبيق">
          <select
            value={s.lockAfter}
            onChange={(e) => {
              const lockAfter = Number(e.target.value);
              edit((x) => {
                x.lockAfter = lockAfter;
              });
            }}
          >
            {LOCK_TIMES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="chips">
        {locked && (
          <button type="button" onClick={onLock}>
            قفل الآن
          </button>
        )}
        <button type="button" onClick={() => setPanel(locked ? 'check-old' : 'choose-new')}>
          {locked ? 'تغيير عبارة المرور' : 'تفعيل القفل'}
        </button>
        {locked && (
          <button type="button" onClick={() => setPanel('remove')}>
            إلغاء القفل
          </button>
        )}
      </div>
      {panel === 'check-old' && (
        <>
          <p>العبارة الحالية:</p>
          <PassphraseForm
            key={panel}
            confirm={false}
            action="متابعة"
            onSubmit={async (p) => {
              if (!(await verify(p))) return WRONG;
              setPanel('choose-new');
            }}
          />
        </>
      )}
      {panel === 'choose-new' && (
        <>
          <p>العبارة الجديدة. إذا انتست، ما في طريقة لاسترجاع البيانات.</p>
          <PassphraseForm
            key={panel}
            action="تشفير"
            onSubmit={async (p) => {
              await setPassphrase(p, s, photoIds(s.board));
              finish(true, 'تم التشفير. نسخة احتياطية جديدة هلأ بتكون فكرة منيحة.');
            }}
          />
        </>
      )}
      {panel === 'remove' && (
        <>
          <p>بعد الإلغاء بتصير بياناتك مقروءة على هالجهاز.</p>
          <PassphraseForm
            key={panel}
            confirm={false}
            action="إلغاء القفل"
            onSubmit={async (p) => {
              if (!(await verify(p))) return WRONG;
              await setPassphrase(null, s, photoIds(s.board));
              finish(false, 'انلغى القفل.');
            }}
          />
        </>
      )}
    </section>
  );
}
