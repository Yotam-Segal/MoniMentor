// Lets an agent PROPOSE a scheduled task. Like every proposal it is saved only after the user clicks.
import { KINDS, validate } from './scheduler.ts';

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const field = (description) => ({ type: 'string', description });

export const scheduleTool = {
  name: 'propose_schedule',
  description:
    'Propose a recurring task that produces a document inside Bina (בינה) at a set time. Use when the user asks to get something regularly. It cannot send mail or change data.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: ['kind', 'name', 'prompt', 'days', 'time'],
    properties: {
      kind: field(
        'daily (stand-up document), weekly (weekly plan), digest (management summary), meetings (briefings for all of my meetings that day) or custom'
      ),
      name: field('Short name in Hebrew'),
      prompt: field(
        'For custom: the full request, understandable without this conversation. Otherwise empty'
      ),
      days: field('Comma separated, 0=Sunday .. 6=Saturday, e.g. 0,1,2,3,4'),
      time: field('HH:MM, 24h'),
    },
  },
};

export const SCHEDULE_HINT =
  'כשמבקשים לקבל משהו באופן קבוע, הצע תזמון עם propose_schedule. התוצר מחכה במסך "משימות מתוזמנות"; שליחה במייל עדיין לא נתמכת, ואמור זאת אם ביקשו מייל. ברירת המחדל: ראשון עד חמישי ב-08:00.';

export function scheduleProposal(input) {
  const body = validate({
    ...input,
    days: String(input.days)
      .split(',')
      .filter((d) => d.trim() !== '')
      .map(Number),
  });
  return {
    title: `תזמון חדש: ${body.name}`,
    rows: [
      ['סוג', KINDS[body.kind]],
      ['ימים', body.days.map((d) => DAY_NAMES[d]).join(', ')],
      ['שעה', body.time],
      ['בקשה', body.prompt],
    ],
    approveLabel: 'צור תזמון',
    request: { method: 'POST', url: '/api/schedules', body },
  };
}
