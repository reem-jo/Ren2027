import type { Board, BoardItem } from './types.ts';

/** The board has its own units, so a layout looks the same on every screen. */
export const BOARD = { width: 1000, height: 1600, minItem: 90, maxItem: 620, maxItems: 60 };
const MARGIN = 40;

export const emptyBoard = (): Board => ({ items: [], threads: [], noir: false });

/** Approximate height, used for placing things. Text is measured generously. */
export function heightOf(item: BoardItem): number {
  if (item.type === 'photo') return item.w * (0.88 * item.ratio + 0.24);
  if (item.type === 'case') return item.w * 0.62;
  if (item.type === 'label') return item.w * 0.24;
  return item.w * 0.8;
}

/** A small, repeatable tilt: things look pinned by hand but do not jump on every render. */
export function tilt(seed: number): number {
  const n = Math.sin(seed * 12.9898) * 43758.5453;
  return ((n - Math.floor(n)) * 2 - 1) * 6;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const keepInside = (x: number, y: number) => ({
  x: clamp(x, MARGIN, BOARD.width - MARGIN),
  y: clamp(y, MARGIN, BOARD.height - MARGIN),
});

/** The pin position farthest from everything already on the board. */
export function freeSpot(items: BoardItem[], w: number, h: number): { x: number; y: number } {
  const centres = items.map((i) => ({ x: i.x, y: i.y + heightOf(i) / 2 }));
  let best = { x: BOARD.width / 2, y: MARGIN * 2 },
    bestGap = -1;
  for (let y = MARGIN; y + h <= BOARD.height - MARGIN; y += 60) {
    for (let x = MARGIN + w / 2; x + w / 2 <= BOARD.width - MARGIN; x += 60) {
      const gap = Math.min(Infinity, ...centres.map((c) => Math.hypot(c.x - x, c.y - (y + h / 2))));
      if (gap > bestGap) {
        bestGap = gap;
        best = { x, y };
      }
    }
  }
  return best;
}

/**
 * Lays everything out in uneven rows, like evidence sorted by hand.
 * If nothing is tied yet, a thread is run through the pieces in order.
 */
export function arrange(board: Board, newId: () => string): Board {
  const n = board.items.length;
  if (n === 0) return board;
  const cols = Math.max(1, Math.ceil(Math.sqrt((n * BOARD.width) / BOARD.height)));
  const rows = Math.ceil(n / cols);
  const cellH = (BOARD.height - MARGIN * 2) / rows;

  const items = board.items.map((item, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    const cellW = (BOARD.width - MARGIN * 2) / inRow;
    // Right to left, then back again, so the thread never cuts diagonally across the board.
    const column = row % 2 === 0 ? i % cols : inRow - 1 - (i % cols);
    const shape = heightOf(item) / item.w;
    const w = clamp(Math.min(cellW * 0.8, (cellH * 0.8) / shape, 340), BOARD.minItem, BOARD.maxItem);
    const spareX = Math.max(0, cellW - w),
      spareY = Math.max(0, cellH - w * shape);
    const place = {
      x: BOARD.width - MARGIN - cellW * (column + 0.5) + (tilt(i + 1) / 6) * spareX * 0.25,
      y: MARGIN + cellH * row + spareY / 2 + (tilt(i + 40) / 6) * spareY * 0.25,
    };
    return { ...item, ...keepInside(place.x, place.y), w, rot: tilt(i + 80) };
  });
  const threads = board.threads.length
    ? board.threads
    : items.slice(1).map((item, i) => ({ id: newId(), from: items[i]!.id, to: item.id }));
  return { ...board, items, threads };
}

/** Ties two items, or unties them if they are already tied. */
export function toggleThread(board: Board, a: string, b: string, id: string): Board {
  if (a === b) return board;
  const same = (t: { from: string; to: string }) =>
    (t.from === a && t.to === b) || (t.from === b && t.to === a);
  return board.threads.some(same)
    ? { ...board, threads: board.threads.filter((t) => !same(t)) }
    : { ...board, threads: [...board.threads, { id, from: a, to: b }] };
}

export function removeItem(board: Board, id: string): Board {
  return {
    ...board,
    items: board.items.filter((i) => i.id !== id),
    threads: board.threads.filter((t) => t.from !== id && t.to !== id),
  };
}

/** A string between two pins, sagging a little under its own weight. */
export function stringPath(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const sag = Math.min(60, Math.hypot(a.x - b.x, a.y - b.y) * 0.1);
  return `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + sag} ${b.x} ${b.y}`;
}

export const photoIds = (board: Board) => board.items.flatMap((i) => (i.type === 'photo' ? [i.photoId] : []));
