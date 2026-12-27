import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from 'react';
import { BOARD, keepInside } from '../../lib/board.ts';
import type { BoardItem } from '../../lib/types.ts';

export interface View {
  x: number;
  y: number;
  k: number;
}
export type Placement = Pick<BoardItem, 'x' | 'y' | 'w' | 'rot'>;
interface Point {
  x: number;
  y: number;
}
type Gesture =
  | { kind: 'pan'; from: Point; view: View }
  | { kind: 'move'; from: Point; id: string; start: Placement }
  | { kind: 'turn'; id: string; start: Placement; pin: Point; distance: number; angle: number }
  | { kind: 'pinch'; view: View; middle: Point; distance: number };

const TAP = 7; // a finger that travels less than this was a tap
const MAX_ZOOM = 2.5;

const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const angleOf = (from: Point, to: Point) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Centres the board when it is smaller than the room, and stops it from being dragged out of sight. */
function settle(v: View, room: DOMRect): View {
  const axis = (at: number, size: number, space: number) =>
    size <= space ? (space - size) / 2 : clamp(at, space - size - 40, 40);
  return {
    k: v.k,
    x: axis(v.x, BOARD.width * v.k, room.width),
    y: axis(v.y, BOARD.height * v.k, room.height),
  };
}

const fitScale = (room: DOMRect) =>
  Math.min(room.width / BOARD.width, Math.max(0.6, room.height / BOARD.height));

/**
 * Touch and mouse on the board: drag an item, turn or resize it by its corner,
 * drag the wall to look around, and pinch or scroll to zoom. A change is shown
 * live and handed over once, when the finger lifts.
 */
export function useBoardGestures(
  room: RefObject<HTMLDivElement | null>,
  items: BoardItem[],
  on: { place: (id: string, p: Placement) => void; tap: (id: string | null) => void },
) {
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 0.35 });
  const [live, setLive] = useState<{ id: string; at: Placement } | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const moved = useRef(false);

  const box = () => room.current!.getBoundingClientRect();
  const local = (e: { clientX: number; clientY: number }): Point => {
    const r = box();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const fit = useCallback(() => {
    const r = room.current!.getBoundingClientRect();
    setView(settle({ x: 0, y: 0, k: fitScale(r) }, r));
  }, [room]);

  const zoomAt = useCallback(
    (centre: Point, factor: number) =>
      setView((v) => {
        const r = room.current!.getBoundingClientRect();
        const k = clamp(v.k * factor, fitScale(r) * 0.8, MAX_ZOOM);
        const grow = k / v.k;
        return settle({ k, x: centre.x - (centre.x - v.x) * grow, y: centre.y - (centre.y - v.y) * grow }, r);
      }),
    [room],
  );

  useLayoutEffect(fit, [fit]);

  useEffect(() => {
    const el = room.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt({ x: e.clientX - r.left, y: e.clientY - r.top }, Math.exp(-e.deltaY * 0.0015));
    };
    // React attaches wheel listeners as passive, which cannot stop the page from scrolling.
    el.addEventListener('wheel', wheel, { passive: false });
    const resize = new ResizeObserver(() => setView((v) => settle(v, el.getBoundingClientRect())));
    resize.observe(el);
    return () => {
      el.removeEventListener('wheel', wheel);
      resize.disconnect();
    };
  }, [room, zoomAt]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);

    const fingers = [...pointers.current.values()];
    if (fingers.length === 2) {
      const [a, b] = fingers as [Point, Point];
      gesture.current = { kind: 'pinch', view, middle: middle(a, b), distance: Math.max(1, between(a, b)) };
      moved.current = true;
      setLive(null);
      return;
    }
    if (fingers.length > 2) return;

    moved.current = false;
    const target = e.target as HTMLElement;
    const id = target.closest<HTMLElement>('[data-item]')?.dataset.item;
    const item = items.find((i) => i.id === id);
    if (!item) {
      gesture.current = { kind: 'pan', from: p, view };
      return;
    }
    const start = { x: item.x, y: item.y, w: item.w, rot: item.rot };
    if (target.closest('[data-handle]')) {
      const pin = { x: view.x + item.x * view.k, y: view.y + item.y * view.k };
      gesture.current = {
        kind: 'turn',
        id: item.id,
        start,
        pin,
        distance: Math.max(1, between(pin, p)),
        angle: angleOf(pin, p),
      };
    } else gesture.current = { kind: 'move', from: p, id: item.id, start };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const p = local(e);
    pointers.current.set(e.pointerId, p);
    const g = gesture.current;
    if (!g) return;

    if (g.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const r = box();
      const k = clamp((g.view.k * between(a, b)) / g.distance, fitScale(r) * 0.8, MAX_ZOOM);
      const m = middle(a, b);
      const grow = k / g.view.k;
      setView(
        settle({ k, x: m.x - (g.middle.x - g.view.x) * grow, y: m.y - (g.middle.y - g.view.y) * grow }, r),
      );
      return;
    }
    if (g.kind === 'turn') {
      moved.current = true;
      const turned = g.start.rot + angleOf(g.pin, p) - g.angle;
      setLive({
        id: g.id,
        at: {
          ...g.start,
          w: clamp((g.start.w * between(g.pin, p)) / g.distance, BOARD.minItem, BOARD.maxItem),
          rot: ((((turned + 180) % 360) + 360) % 360) - 180,
        },
      });
      return;
    }
    const dx = p.x - g.from.x,
      dy = p.y - g.from.y;
    if (!moved.current && Math.hypot(dx, dy) < TAP) return;
    moved.current = true;
    if (g.kind === 'pan') setView(settle({ k: g.view.k, x: g.view.x + dx, y: g.view.y + dy }, box()));
    else
      setLive({
        id: g.id,
        at: { ...g.start, ...keepInside(g.start.x + dx / view.k, g.start.y + dy / view.k) },
      });
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g?.kind === 'pinch') {
      // The finger left behind should not start dragging.
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    setLive(null);
    if (!g || e.type === 'pointercancel') return;
    if (!moved.current) on.tap(g.kind === 'pan' ? null : g.id);
    else if (live && g.kind !== 'pan') on.place(live.id, live.at);
  };

  return {
    view,
    live,
    fit,
    zoom: (factor: number) => {
      const r = box();
      zoomAt({ x: r.width / 2, y: r.height / 2 }, factor);
    },
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },
  };
}
