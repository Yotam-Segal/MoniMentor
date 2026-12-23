import { useApi } from '@/lib/hooks.ts';
import AgentChat from '@/chat/AgentChat/AgentChat.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import { CALENDAR_SUGGESTIONS, MAIL_SUGGESTIONS } from './OutlookAgentPage.store.ts';

type OutlookSources = { calendar: boolean; mail: boolean };

// A chat over the user's calendar and mail. It writes drafts that the user opens in Outlook; it sends nothing.
export default function OutlookAgentPage() {
  const outlook = useApi<OutlookSources>('/api/agents/outlook');
  const sources = outlook.error ? { calendar: false, mail: false } : outlook.data;

  return (
    <section className="wide jagent">
      <AgentHeader as="outlook" title="סוכן Outlook">
        עובד עם היומן והמיילים שלכם: מסכם, מוצא זמנים ומכין טיוטות, גם על סמך הטיקטים ב-Jira. הוא לא
        שולח ולא שומר כלום; טיוטה נפתחת ב-Outlook ואתם מחליטים. פגישות, מיילים וטיקטים שהוא קורא
        נשלחים למודל שהוגדר (Claude בענן, או המודל של הארגון).
      </AgentHeader>
      {sources && !sources.calendar && (
        <p className="err">
          קודם צריך לחבר יומן. <a href="#/settings/connections">להגדרות החיבורים</a>
        </p>
      )}
      {sources?.calendar && !sources.mail && (
        <p className="muted">
          המיילים עוד לא זמינים: קישור היומן לא כולל אותם. כדי לקרוא מיילים צריך לבחור במקומו
          ב-Exchange או Microsoft ב<a href="#/settings/connections">הגדרות החיבורים</a>.
        </p>
      )}
      <AgentChat
        agent="outlook"
        endpoint="/api/agents/outlook"
        ready={sources?.calendar}
        placeholder="מה לעשות ביומן או במייל?"
        suggestions={
          sources?.mail ? [...CALENDAR_SUGGESTIONS, ...MAIL_SUGGESTIONS] : CALENDAR_SUGGESTIONS
        }
      />
    </section>
  );
}
