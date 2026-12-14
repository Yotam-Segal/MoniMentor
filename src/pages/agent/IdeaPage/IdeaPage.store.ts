// "צור רעיון": the steps of the wizard, its draft, and what the loader says during each request.
import type { ISODate, TaskType } from '@shared/types.ts';

export const STEPS = [
  {
    title: 'הרעיון',
    say: 'ספרו לי על הרעיון: איזו בעיה הוא פותר, למי, ואיך נראית הצלחה. כמה משפטים מספיקים, ומשם נתקדם יחד.',
  },
  {
    title: 'פרויקט',
    say: 'ככה הייתי מגדיר את הפרויקט. שנו כל דבר שלא מדויק, וחשבו על השאלות הפתוחות.',
  },
  {
    title: 'עולם תוכן',
    say: 'עולם תוכן הוא הידע שהסוכנים יכירו כשיעבדו על הפרויקט. בחרו עולמות קיימים, פתחו חדש, או גם וגם.',
  },
  { title: 'ספרינט', say: 'עכשיו הספרינט הראשון: מה הוא מספק, מי אחראי עליו ומתי הוא מסתיים.' },
  { title: 'משימות', say: 'פירקתי את הספרינט למשימות. אפשר לערוך, למחוק ולהוסיף.' },
  {
    title: 'חלוקה לאנשים',
    say: 'נחלק את המשימות לפי תפקיד, כישורים והזמן הפנוי ביומן. ההחלטה הסופית שלכם.',
  },
  {
    title: 'תוכנית עבודה',
    say: 'זו התוכנית. אחרי האישור ייווצרו במערכת הפרויקט, עולם התוכן, הספרינט והמשימות.',
  },
];
export const LAST_STEP = STEPS.length - 1;
/** The steps that show the people's load, and so need their free time. */
export const PEOPLE_STEP = 5;
export const TASKS_STEP = 4;
export const SPRINT_STEP = 3;

export const MAX_TASKS = 40;
export const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: 'Task', label: 'משימה' },
  { value: 'Story', label: 'סיפור משתמש' },
  { value: 'Bug', label: 'באג' },
];

// What the loader says while the model works on each request.
export const LOADING = {
  project: [
    'קורא את הרעיון…',
    'מגדיר פרויקט ומטרה…',
    'מחפש עולמות תוכן מתאימים…',
    'מנסח ספרינט ראשון…',
  ],
  tasks: [
    'קורא את הפרויקט ואת עולם התוכן…',
    'מפרק את הספרינט למשימות…',
    'מעריך נקודות ולוחות זמנים…',
  ],
  people: ['קורא את היומנים לתקופת הספרינט…', 'משווה תפקידים וכישורים למשימות…', 'מאזן את העומס…'],
  create: ['יוצר את הפרויקט…', 'פותח ספרינט ומשימות…', 'מקשר את עולם התוכן…'],
};

export type DraftTask = {
  id: string;
  title: string;
  description: string;
  type: TaskType;
  /** '' while the field is empty. */
  points: number | '';
  due: ISODate;
  /** A person id, '' until chosen. */
  assignee: string;
  /** Why the model suggested this person. */
  reason: string;
};

/** What was made when the plan was approved. */
export type IdeaCreated = {
  initiativeId: string;
  sprintId: string;
  newWorldId: string | null;
  keys: string[];
};

/** Everything typed so far. It lives in the browser until the plan is approved. */
export type IdeaDraft = {
  step: number;
  /** The furthest step visited: the steps bar lets the user jump back up to it. */
  reached: number;
  idea: string;
  project: { name: string; description: string; goal: string };
  questions: string[];
  worldIds: string[];
  /** The worlds the model recommended, marked in the list. */
  suggestedWorlds: string[];
  newWorld: { on: boolean; name: string; description: string };
  sprint: {
    name: string;
    description: string;
    ownerId: string;
    start: ISODate;
    target: ISODate;
    phase: string;
  };
  tasks: DraftTask[];
  iteration: string;
  created: IdeaCreated | null;
};

export const EMPTY_DRAFT: IdeaDraft = {
  step: 0,
  reached: 0,
  idea: '',
  project: { name: '', description: '', goal: '' },
  questions: [],
  worldIds: [],
  suggestedWorlds: [],
  newWorld: { on: false, name: '', description: '' },
  sprint: { name: '', description: '', ownerId: '', start: '', target: '', phase: 'POC' },
  tasks: [],
  iteration: 'Backlog',
  created: null,
};

export const DRAFT_KEY = 'mm.ideaDraft';
