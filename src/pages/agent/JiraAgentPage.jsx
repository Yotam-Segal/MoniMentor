import { useEffect, useState } from 'react';
import AgentChat from '../../chat/AgentChat.jsx';
import { api } from '../../lib/api.js';

const SUGGESTIONS = ['סכם לי את מצב הפרויקטים', 'מה בעבודה עכשיו?', 'פתח משימה להוספת שדה נקודות לטופס', 'העבר את TEST-2 ל-Done'];

export default function JiraAgentPage() {
  const [ready, setReady] = useState(null);

  useEffect(() => {
    api('GET', '/api/jira/writable').then((r) => setReady(r.writable)).catch(() => setReady(false));
  }, []);

  return (
    <section className="wide jagent">
      <a className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle">🎫 סוכן Jira</h1>
      <p className="muted">
        מחפש ומסכם משימות, ומציע לפתוח, לערוך, לשנות סטטוס ולהגיב. שום דבר לא משתנה ב-Jira בלי אישור שלכם. תוכן המשימות נשלח ל-Claude API.
      </p>
      {ready === false && (
        <p className="err">
          הסוכן עובד רק בנתונים אמיתיים, כש-Jira מחובר. <a href="#/connections">למסך החיבורים</a>
        </p>
      )}
      <AgentChat agent="jira" endpoint="/api/agents/jira" ready={ready} placeholder="מה לעשות ב-Jira?" suggestions={SUGGESTIONS} />
    </section>
  );
}
