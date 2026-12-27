import { useRef, useState } from 'react';
import { usePhotos } from '../../hooks/usePhotos.ts';
import {
  arrange,
  BOARD,
  freeSpot,
  heightOf,
  keepInside,
  photoIds,
  removeItem,
  stringPath,
  tilt,
  toggleThread,
} from '../../lib/board.ts';
import { uid } from '../../lib/engine.ts';
import { preparePicture } from '../../lib/picture.ts';
import type { Board as BoardData, BoardItem, CaseItem, NoteItem, PhotoItem } from '../../lib/types.ts';
import { Draft, type ViewProps } from '../shared.tsx';
import { Piece } from './Piece.tsx';
import { useBoardGestures, type Placement } from './useBoardGestures.ts';

type NewItem =
  | Pick<PhotoItem, 'type' | 'photoId' | 'ratio' | 'text'>
  | Pick<NoteItem, 'type' | 'text'>
  | Pick<CaseItem, 'type' | 'goalId'>;
const START_WIDTH = { photo: 300, note: 260, label: 340, case: 290 };

/** The investigation board: photos, notes and cases pinned to a wall and tied with red thread. */
export function Board({ s, edit, today }: ViewProps) {
  const { board } = s;
  const room = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { photos, add: addPhoto } = usePhotos(photoIds(board));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tying, setTying] = useState(false);
  const [knot, setKnot] = useState<string | null>(null); // first end of the thread being tied
  const [dark, setDark] = useState(false);
  const [choosingCase, setChoosingCase] = useState(false);
  const [message, setMessage] = useState('');
  const selected = board.items.find((i) => i.id === selectedId);
  const full = board.items.length >= BOARD.maxItems;

  const change = (f: (b: BoardData) => BoardData, undo?: string) =>
    edit((x) => {
      x.board = f(x.board);
    }, undo);
  const update = (id: string, p: Partial<Placement>) =>
    change((b) => ({ ...b, items: b.items.map((i) => (i.id === id ? { ...i, ...p } : i)) }));

  const tap = (id: string | null) => {
    setMessage('');
    if (!tying) return setSelectedId(id);
    if (!id) return setKnot(null);
    if (!knot) return setKnot(id);
    change((b) => toggleThread(b, knot, id, uid()));
    setKnot(null);
  };
  const { view, live, fit, zoom, handlers } = useBoardGestures(room, board.items, { place: update, tap });

  const pin = (item: NewItem) => {
    const id = uid();
    edit((x) => {
      const w = START_WIDTH[item.type];
      const draft = { ...item, id, x: 0, y: 0, w, rot: tilt(x.board.items.length + 1) } as BoardItem;
      x.board.items.push({ ...draft, ...freeSpot(x.board.items, w, heightOf(draft)) });
    });
    return id;
  };

  const addFiles = async (files: File[]) => {
    const space = BOARD.maxItems - board.items.length;
    let failed = 0;
    setMessage('بتتجهز الصور…');
    for (const file of files.slice(0, space)) {
      try {
        const { data, ratio } = await preparePicture(file);
        const photoId = uid();
        await addPhoto(photoId, data);
        pin({ type: 'photo', photoId, ratio, text: '' });
      } catch {
        failed++;
      }
    }
    setMessage(
      failed
        ? `${failed} من الصور ما انفتحت. الأنواع المدعومة: JPG وPNG وWebP.`
        : files.length > space
          ? `اللوحة بتوسع ${BOARD.maxItems} قطعة، فما انضافت كل الصور.`
          : '',
    );
  };

  const startTying = () => {
    setTying(!tying);
    setKnot(null);
    setSelectedId(null);
  };
  const placeOf = (i: BoardItem): Placement => (live?.id === i.id ? live.at : i);
  const pins = new Map(board.items.map((i) => [i.id, placeOf(i)]));
  const hint = tying
    ? knot
      ? 'هلأ القطعة الثانية. لو مربوطين، الخيط بينفك.'
      : 'لمسة على أول قطعة لربط الخيط.'
    : message;
  const openCases = s.goals.filter((g) => !board.items.some((i) => i.type === 'case' && i.goalId === g.id));

  return (
    <section className={`room ${dark ? 'dark' : ''} ${board.noir ? 'noir' : ''}`} aria-label="لوحة التحقيق">
      <div
        className="wall"
        ref={room}
        {...handlers}
        onPointerMove={(e) => {
          handlers.onPointerMove(e);
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--fx', `${e.clientX - r.left}px`);
          e.currentTarget.style.setProperty('--fy', `${e.clientY - r.top}px`);
        }}
      >
        <div
          className="cork"
          style={{
            width: BOARD.width,
            height: BOARD.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`,
          }}
        >
          {board.items.length === 0 && (
            <div className="empty">
              <b>القضية لسا بدون أدلة</b>
              <p>صور، أوراق، وقضاياك بتتعلّق هون، والخيط الأحمر بيربطهم.</p>
            </div>
          )}
          {board.items.map((i) => (
            <Piece
              key={i.id}
              item={i}
              at={placeOf(i)}
              s={s}
              today={today}
              photos={photos}
              selected={i.id === selectedId}
              tying={i.id === knot}
              onSelect={() => tap(i.id)}
              onNudge={(dx, dy) => update(i.id, keepInside(i.x + dx, i.y + dy))}
            />
          ))}
          <svg className="strings" viewBox={`0 0 ${BOARD.width} ${BOARD.height}`} aria-hidden="true">
            {board.threads.map((t) => {
              const a = pins.get(t.from),
                b = pins.get(t.to);
              if (!a || !b) return null;
              const d = stringPath(a, b);
              return (
                <g key={t.id}>
                  <path className="shadow" d={d} />
                  <path d={d} />
                </g>
              );
            })}
            {[...pins].map(([id, p]) => (
              <g key={id} className="pinhead">
                <circle cx={p.x + 3} cy={p.y + 6} r="12" />
                <circle cx={p.x} cy={p.y} r="12" />
                <circle cx={p.x - 4} cy={p.y - 4} r="3.5" />
              </g>
            ))}
          </svg>
        </div>
        <div className="light" />
      </div>

      <div className="boardbar">
        {hint && <p role="status">{hint}</p>}
        {selected ? (
          <>
            {selected.type !== 'case' && (
              <Draft
                key={selected.id}
                value={selected.text}
                maxLength={selected.type === 'photo' ? 80 : 300}
                aria-label="النص"
                placeholder={selected.type === 'photo' ? 'تعليق على الصورة' : 'النص'}
                onSave={(text) =>
                  change((b) => ({
                    ...b,
                    items: b.items.map((i) =>
                      i.id === selected.id && i.type !== 'case' ? { ...i, text } : i,
                    ),
                  }))
                }
              />
            )}
            <div className="tray">
              <button type="button" className="primary" onClick={() => setSelectedId(null)}>
                تم
              </button>
              <button
                type="button"
                onClick={() => update(selected.id, { w: Math.min(BOARD.maxItem, selected.w * 1.15) })}
              >
                أكبر
              </button>
              <button
                type="button"
                onClick={() => update(selected.id, { w: Math.max(BOARD.minItem, selected.w / 1.15) })}
              >
                أصغر
              </button>
              <button
                type="button"
                aria-label="تدوير لليسار"
                onClick={() => update(selected.id, { rot: Math.max(-180, selected.rot - 5) })}
              >
                ↺
              </button>
              <button
                type="button"
                aria-label="تدوير لليمين"
                onClick={() => update(selected.id, { rot: Math.min(180, selected.rot + 5) })}
              >
                ↻
              </button>
              <button
                type="button"
                onClick={() =>
                  change((b) => ({ ...b, items: [...b.items.filter((i) => i.id !== selected.id), selected] }))
                }
              >
                للأمام
              </button>
              <button
                type="button"
                onClick={() => {
                  change((b) => removeItem(b, selected.id), 'انشالت عن اللوحة');
                  setSelectedId(null);
                }}
              >
                حذف
              </button>
            </div>
          </>
        ) : choosingCase ? (
          <div className="tray">
            <button type="button" className="primary" onClick={() => setChoosingCase(false)}>
              رجوع
            </button>
            {openCases.map((g) => (
              <button
                type="button"
                key={g.id}
                onClick={() => {
                  pin({ type: 'case', goalId: g.id });
                  setChoosingCase(false);
                }}
              >
                {g.emoji} {g.title}
              </button>
            ))}
            {openCases.length === 0 && <span>كل القضايا معلّقة.</span>}
          </div>
        ) : (
          <div className="tray">
            <button type="button" className="primary" disabled={full} onClick={() => picker.current?.click()}>
              + صور
            </button>
            <button type="button" aria-pressed={tying} disabled={board.items.length < 2} onClick={startTying}>
              خيط أحمر
            </button>
            <button
              type="button"
              disabled={board.items.length < 2}
              onClick={() => {
                change((b) => arrange(b, uid), 'ترتبت اللوحة');
                fit();
              }}
            >
              ترتيب
            </button>
            <button
              type="button"
              disabled={full}
              onClick={() => setSelectedId(pin({ type: 'note', text: '' }))}
            >
              + ورقة
            </button>
            <button
              type="button"
              disabled={full}
              onClick={() => setSelectedId(pin({ type: 'label', text: '' }))}
            >
              + عنوان
            </button>
            <button type="button" disabled={full} onClick={() => setChoosingCase(true)}>
              + قضية
            </button>
            <button type="button" aria-pressed={dark} onClick={() => setDark(!dark)}>
              كشاف
            </button>
            <button
              type="button"
              aria-pressed={board.noir}
              onClick={() => change((b) => ({ ...b, noir: !b.noir }))}
            >
              أبيض وأسود
            </button>
            <button type="button" aria-label="تكبير" onClick={() => zoom(1.3)}>
              +
            </button>
            <button type="button" aria-label="تصغير" onClick={() => zoom(1 / 1.3)}>
              −
            </button>
            <button type="button" onClick={fit}>
              كل اللوحة
            </button>
          </div>
        )}
        <input
          ref={picker}
          type="file"
          hidden
          multiple
          accept="image/*"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = ''; // lets the same file be chosen again
            if (files.length) void addFiles(files);
          }}
        />
      </div>
    </section>
  );
}
