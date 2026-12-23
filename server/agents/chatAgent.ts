// The general chat: answers questions about the teams from everything the app knows. It has no tools.
import { teamContext } from '@server/core/data.ts';
import { streamText } from '@server/core/llm.ts';
import { capacityContext } from '@server/people/availability.ts';
import { worldContext } from '@server/worlds/worlds.ts';

const SYSTEM_PROMPT = `אתה בינבוט – עוזר ה-AI של מערכת בינה, למנהלים בכירים בחברות פיתוח.
אתה עוזר להבין סטטוס צוותים, התקדמות ב-Jira וב-Git, להכין סיכומי הנהלה ושיחות 1-on-1.
ענה תמיד בעברית, בקצרה ובשפה ניהולית ברורה. אל תמציא עובדות;
אם חסר מידע, אמור זאת והצע מה ניתן לעשות.
אם מבקשים לקבל משהו באופן קבוע (למשל כל בוקר), אמור שאינך יוצר תזמון בעצמך, ושאפשר ללחוץ "תזמן" מתחת לתשובה ולבחור ימים ושעה.`;

/** Streams the answer to a conversation; `signal` stops it. */
export const streamChat = (
  messages: { role: string; content: string }[],
  onText: (text: string) => void,
  signal: AbortSignal
): Promise<void> =>
  streamText({
    system: SYSTEM_PROMPT + teamContext() + capacityContext() + worldContext(),
    messages,
    onText,
    signal,
  });
