import type { SoldierProps } from '@/components/ui/Soldier.tsx';

export type AgentTool = {
  href: string;
  soldier: SoldierProps['as'];
  label: string;
  /** A few words on what it does, on the start screen. */
  hint: string;
};

// The agents and the planning documents, each with its page.
export const TOOLS = {
  idea: { href: '#/idea', soldier: 'idea', label: 'צור רעיון', hint: 'מרעיון לתוכנית עבודה' },
  jira: {
    href: '#/jira-agent',
    soldier: 'jira',
    label: 'סוכן Jira',
    hint: 'פתיחה ועריכה של משימות',
  },
  outlook: {
    href: '#/outlook-agent',
    soldier: 'outlook',
    label: 'סוכן Outlook',
    hint: 'יומן, מיילים וטיוטות',
  },
  meetings: {
    href: '#/meetings',
    soldier: 'meeting',
    label: 'הכנה לפגישה',
    hint: 'מה לדעת, עם מי ועל מה לדבר',
  },
  schedules: {
    href: '#/schedules',
    soldier: 'schedules',
    label: 'משימות מתוזמנות',
    hint: 'מסמכים שמופקים לבד',
  },
  daily: { href: '#/daily', soldier: 'daily', label: 'מסמך דיילי', hint: 'מה בתעדוף היום' },
  weekly: {
    href: '#/weekly',
    soldier: 'weekly',
    label: 'תכנון שבועי',
    hint: 'התוכנית לשבוע הקרוב',
  },
  digest: { href: '#/digest', soldier: 'digest', label: 'סיכום להנהלה', hint: 'השבוע בשפה עסקית' },
} satisfies Record<string, AgentTool>;

// The side bar groups them; the start screen shows them in its own order.
export const SIDEBAR_GROUPS: { title: string; tools: AgentTool[] }[] = [
  { title: 'סוכנים', tools: [TOOLS.idea, TOOLS.meetings, TOOLS.jira, TOOLS.outlook] },
  { title: 'מסמכי תכנון', tools: [TOOLS.schedules, TOOLS.daily, TOOLS.weekly, TOOLS.digest] },
];
export const START_TOOLS: AgentTool[] = [
  TOOLS.idea,
  TOOLS.meetings,
  TOOLS.schedules,
  TOOLS.outlook,
  TOOLS.jira,
  TOOLS.daily,
  TOOLS.weekly,
  TOOLS.digest,
];

// Questions offered on the start screen.
export const SUGGESTIONS = [
  'איזה צוות התעכב השבוע ולמה?',
  'הכן לי סיכום שבועי להנהלה',
  'עזור לי להתכונן לשיחת 1-on-1',
  'מה זה צוואר בקבוק באיטרציה ואיך מזהים אותו?',
];

// How many recent chats the side bar lists; the rest are on the chats page.
export const SIDEBAR_CHATS = 4;
