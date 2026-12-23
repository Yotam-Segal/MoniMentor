import { useApi } from '@/lib/hooks.ts';
import AgentChat from '@/chat/AgentChat/AgentChat.tsx';
import AgentHeader from '@/components/agents/AgentHeader.tsx';
import { JIRA_SUGGESTIONS } from './JiraAgentPage.store.ts';

// A chat that reads Jira, and proposes changes there that the user approves one by one.
export default function JiraAgentPage() {
  // null while asking; a failed check counts as not ready.
  const writable = useApi<{ writable: boolean }>('/api/jira/writable');
  const ready = writable.error ? false : (writable.data?.writable ?? null);

  return (
    <section className="wide jagent">
      <AgentHeader as="jira" title="סוכן Jira">
        מחפש ומסכם משימות, ומציע לפתוח, לערוך, לשנות סטטוס ולהגיב. שום דבר לא משתנה ב-Jira בלי אישור
        שלכם. תוכן המשימות נשלח למודל שהוגדר (Claude בענן, או המודל של הארגון).
      </AgentHeader>
      {ready === false && (
        <p className="err">
          הסוכן עובד רק בנתונים אמיתיים, כש-Jira מחובר.{' '}
          <a href="#/settings/connections">להגדרות החיבורים</a>
        </p>
      )}
      <AgentChat
        agent="jira"
        endpoint="/api/agents/jira"
        ready={ready}
        placeholder="מה לעשות ב-Jira?"
        suggestions={JIRA_SUGGESTIONS}
      />
    </section>
  );
}
