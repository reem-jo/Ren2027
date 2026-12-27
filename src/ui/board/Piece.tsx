import type { CSSProperties, KeyboardEvent } from 'react';
import { progress } from '../../lib/engine.ts';
import type { BoardItem, Photos, State } from '../../lib/types.ts';
import { WORDS } from '../shared.tsx';
import type { Placement } from './useBoardGestures.ts';

interface Props {
  item: BoardItem;
  at: Placement;
  s: State;
  today: string;
  photos: Photos;
  selected: boolean;
  tying: boolean;
  onSelect: () => void;
  onNudge: (dx: number, dy: number) => void;
}

const STEP = 20;
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

export function Piece({ item, at, s, today, photos, selected, tying, onSelect, onNudge }: Props) {
  const goal = item.type === 'case' ? s.goals.find((g) => g.id === item.goalId) : undefined;
  const name = item.type === 'case' ? (goal?.title ?? 'قضية محذوفة') : item.text;

  const onKeyDown = (e: KeyboardEvent) => {
    const arrow = ARROWS[e.key];
    if (arrow) onNudge(...arrow);
    else if (e.key === 'Enter' || e.key === ' ') onSelect();
    else return;
    e.preventDefault();
  };

  return (
    <div
      data-item={item.id}
      className={`piece ${item.type} ${selected ? 'selected' : ''} ${tying ? 'tying' : ''}`}
      style={
        {
          left: at.x,
          top: at.y,
          width: at.w,
          '--w': `${at.w}px`,
          transform: `translateX(-50%) rotate(${at.rot}deg)`,
        } as CSSProperties
      }
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={name || (item.type === 'photo' ? 'صورة على اللوحة' : 'ورقة فاضية')}
      onKeyDown={onKeyDown}
    >
      {item.type === 'photo' && (
        <>
          <div className="picture" style={{ aspectRatio: String(1 / item.ratio) }}>
            {photos[item.photoId] && <img src={photos[item.photoId]} alt="" draggable={false} />}
            {photos[item.photoId] === '' && <span>الصورة مش موجودة</span>}
          </div>
          <p dir="auto">{item.text}</p>
        </>
      )}
      {(item.type === 'note' || item.type === 'label') && <p dir="auto">{item.text}</p>}
      {item.type === 'case' && (
        <>
          <small dir="ltr">CASE FILE</small>
          <p dir="auto">
            {goal?.emoji} {name}
          </p>
          {goal &&
            (goal.closed ? <b>{WORDS.closed}</b> : <small>{progress(s, goal, today).done} خطوة منجزة</small>)}
        </>
      )}
      {selected && <span className="handle" data-handle aria-hidden="true" />}
    </div>
  );
}
