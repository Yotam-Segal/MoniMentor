import type { ISODate } from '@shared/types.ts';
import { DRAFT_KEY, EMPTY_DRAFT, type DraftTask, type IdeaDraft } from './IdeaPage.store.ts';

export const loadDraft = (): IdeaDraft => {
  try {
    return { ...EMPTY_DRAFT, ...JSON.parse(localStorage.getItem(DRAFT_KEY)) };
  } catch {
    return EMPTY_DRAFT;
  }
};

export const storeDraft = (draft: IdeaDraft): void => {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* the draft just does not survive a reload */
  }
};

export const addDays = (d: ISODate, n: number): ISODate =>
  new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** A date moved into the sprint's dates; no date means the sprint's end. */
export const within = (d: ISODate, start: ISODate, target: ISODate): ISODate =>
  !d || d > target ? target : d < start ? start : d;

export const newId = (): string => Math.random().toString(36).slice(2, 10);

export const newTask = (due: ISODate): DraftTask => ({
  id: newId(),
  title: '',
  description: '',
  type: 'Task',
  points: 3,
  due,
  assignee: '',
  reason: '',
});

/** For each step, what has to be filled in before moving on from it (false when nothing). */
export const missing = (d: IdeaDraft): (string | false)[] => [
  d.idea.trim().length < 10 && 'תארו את הרעיון בכמה מילים',
  !d.project.name.trim() && 'לפרויקט צריך שם',
  d.newWorld.on && !d.newWorld.name.trim() && 'לעולם החדש צריך שם',
  (!d.sprint.name.trim() && 'לספרינט צריך שם') ||
    (!d.sprint.ownerId && 'בחרו אחראי לספרינט') ||
    ((!d.sprint.start || !(d.sprint.target > d.sprint.start)) &&
      'תאריך היעד צריך להיות אחרי תאריך ההתחלה'),
  (!d.tasks.length && 'צריך לפחות משימה אחת') ||
    (d.tasks.some((t) => !t.title.trim()) && 'לכל משימה צריך כותרת') ||
    (d.tasks.some((t) => t.points === '') && 'לכל משימה צריך נקודות'),
  d.tasks.some((t) => !t.assignee) && 'לכל משימה צריך אחראי',
];
