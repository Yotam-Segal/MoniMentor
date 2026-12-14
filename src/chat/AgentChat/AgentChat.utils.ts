import type { AgentMessage, Proposal } from './AgentChat.store.ts';

const fate = (p: Proposal): string =>
  p.state === 'done'
    ? `אושרה ובוצעה${p.key ? ` (${p.key})` : ''}`
    : p.state === 'opened'
      ? 'נפתחה כטיוטה ב-Outlook; לא ידוע אם נשלחה או נשמרה'
      : p.state === 'rejected'
        ? 'נדחתה'
        : 'עוד לא אושרה';

// What the model is told about earlier turns, including what happened to its proposals.
export const forModel = (messages: AgentMessage[]) =>
  messages
    .filter((m) => !m.error)
    .map((m) => ({
      role: m.role,
      content:
        [
          m.content,
          ...(m.proposals ?? []).map(
            (p) =>
              `[הצעה: ${p.title} | ${p.rows.map(([k, v]) => `${k}: ${v}`).join(', ')} | ${fate(p)}]`
          ),
        ]
          .filter(Boolean)
          .join('\n') || '(ללא טקסט)',
    }));

/** The proposals of a message that change something and still wait for the user. */
export const pending = (m: AgentMessage): Proposal[] =>
  (m.proposals ?? []).filter((p) => p.request && !p.state);

/** How the agent looks next to its answer: alarmed, pleased, or with an idea. */
export const moodOf = (m: AgentMessage) =>
  m.error
    ? 'alert'
    : m.proposals?.some((p) => p.state === 'done')
      ? 'done'
      : m.proposals?.length
        ? 'idea'
        : undefined;
