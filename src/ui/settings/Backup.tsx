import { useRef, useState } from 'react';
import { deriveKey, isSealed, open, seal, type Sealed } from '../../lib/crypto.ts';
import type { Photos, State } from '../../lib/types.ts';
import { photoIds } from '../../lib/board.ts';
import { loadPhotos } from '../../lib/store.ts';
import { toPhotos, toState } from '../../lib/validate.ts';
import { download, PassphraseForm, type ViewProps } from '../shared.tsx';

const MAX_FILE = 150_000_000;

export function Backup({
  s,
  today,
  onReplace,
}: ViewProps & { onReplace: (s: State, photos: Photos) => Promise<void> }) {
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState<Sealed | null>(null);
  const [message, setMessage] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const choose = async (file: File) => {
    setSaving(false);
    setRestoring(null);
    setMessage('');
    if (file.size > MAX_FILE) return setMessage('الملف أكبر من المتوقع.');
    try {
      const content: unknown = JSON.parse(await file.text());
      if (isSealed(content)) return setRestoring(content);
    } catch {
      /* not JSON: same message as any other wrong file */
    }
    setMessage('هذا الملف مش نسخة احتياطية من Ren 2027.');
  };

  const backUp = async (passphrase: string) => {
    const photos = await loadPhotos(photoIds(s.board));
    const box = await seal({ state: s, photos }, await deriveKey(passphrase));
    download(`ren-2027-${today}.backup.json`, JSON.stringify(box), 'application/json');
    setSaving(false);
    setMessage('انحفظت النسخة بمجلد التنزيلات.');
  };

  const restore = async (box: Sealed, passphrase: string) => {
    let next: State, photos: Photos;
    try {
      const content = (await open(box, passphrase)).value as { state?: unknown; photos?: unknown } | null;
      next = toState(content?.state);
      photos = toPhotos(content?.photos);
    } catch {
      return 'العبارة غلط أو الملف تالف. ما تغيّر إشي.';
    }
    await onReplace(next, photos);
    setRestoring(null);
    setMessage('رجعت النسخة.');
  };

  return (
    <section className="detail">
      <h3>النسخة الاحتياطية</h3>
      <p className="muted">
        البيانات موجودة على هالجهاز فقط. إذا ضاع التلفون أو انمسحت بيانات المتصفح، النسخة هي الطريقة الوحيدة
        للرجوع. الملف دايمًا مشفّر، وفيه صور اللوحة كمان.
      </p>
      {message && (
        <p className="advice" role="status">
          {message}
        </p>
      )}
      <div className="chips">
        <button
          type="button"
          onClick={() => {
            setRestoring(null);
            setSaving(true);
          }}
        >
          تحميل نسخة
        </button>
        <button type="button" onClick={() => picker.current?.click()}>
          استعادة نسخة
        </button>
      </div>
      <input
        ref={picker}
        type="file"
        hidden
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // lets the same file be chosen again
          if (file) void choose(file);
        }}
      />
      {saving && (
        <PassphraseForm action="تشفير وتحميل" hint="ممكن تكون نفس عبارة القفل أو غيرها." onSubmit={backUp} />
      )}
      {restoring && (
        <>
          <p>
            <b>الاستعادة بتستبدل كل البيانات الموجودة هون.</b>
          </p>
          <PassphraseForm confirm={false} action="استبدال واستعادة" onSubmit={(p) => restore(restoring, p)} />
        </>
      )}
    </section>
  );
}
