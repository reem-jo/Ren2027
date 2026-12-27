export type Slot = 'morning' | 'noon' | 'evening';
export type Theme = 'case' | 'soft';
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

export interface State {
  v: 1;
  name: string;
  voice: 'f' | 'm';
  theme: Theme;
  goals: Goal[];
  mainGoalId: string;
  minutes: number;
  habits: Named[];
  reminders: Reminder[];
  queue: Step[]; // postponed steps, offered first on the next day
  days: Record<string, Day>;
  lockAfter: number; // minutes in the background before locking
}
