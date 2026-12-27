export type Slot = 'morning' | 'noon' | 'evening';
export type Level = 1 | 2 | 3;

export interface Goal {
  id: string;
  kind: string;
  title: string;
  emoji: string;
  why: string;
  due: string;
  created: string;
  closed?: string;
}

export interface Step {
  id: string;
  slot: Slot;
  goalId: string;
  text: string;
  min: number;
  done: boolean;
}

export interface PlanEvent {
  id: string;
  title: string;
  start: number; // minutes after midnight
  dur: number;
  done: boolean;
}

export interface Day {
  steps: Step[];
  reminders: string[];
  habits: string[];
  water: number;
  mood: number; // 0 = not recorded, 1..5
  sleep: number; // hours, 0 = not recorded
  move: number; // minutes
  meals: string[];
  events: PlanEvent[];
  note: string;
  gratitude: string;
}

export interface Named {
  id: string;
  title: string;
}
export interface Reminder extends Named {
  time: string;
}

interface OnBoard {
  id: string;
  /** Where the pin is, in board units. The item hangs and turns from its pin. */
  x: number;
  y: number;
  w: number;
  rot: number; // degrees
}
export interface PhotoItem extends OnBoard {
  type: 'photo';
  photoId: string; // the picture is stored on its own, see store.ts
  ratio: number; // height divided by width
  text: string;
}
export interface NoteItem extends OnBoard {
  type: 'note' | 'label';
  text: string;
}
export interface CaseItem extends OnBoard {
  type: 'case';
  goalId: string;
}
export type BoardItem = PhotoItem | NoteItem | CaseItem;
export interface Thread {
  id: string;
  from: string;
  to: string;
}
export interface Board {
  items: BoardItem[]; // later items lie on top
  threads: Thread[];
  noir: boolean;
}

export interface State {
  v: 1;
  goals: Goal[];
  mainGoalId: string;
  minutes: number;
  habits: Named[];
  reminders: Reminder[];
  queue: Step[]; // postponed steps, offered first on the next day
  days: Record<string, Day>;
  board: Board;
  lockAfter: number; // minutes in the background before locking
}

/** Photo id to image data URL. */
export type Photos = Record<string, string>;
