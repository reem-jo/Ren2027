import type { Day, State } from '../../lib/types.ts';
import type { Edit, EditDay } from '../shared.tsx';

export interface DayProps {
  s: State;
  d: Day;
  edit: Edit;
  editDay: EditDay;
  date: string;
  today: string;
  /** Minutes after midnight, for the schedule's "now" marker. */
  now: number;
}

/** Adds the item when it is missing and removes it when it is there. */
export const toggle = (items: string[], item: string) =>
  items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
