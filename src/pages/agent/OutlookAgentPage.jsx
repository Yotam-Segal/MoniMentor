import { useEffect, useState } from 'react';
import AgentChat from '../../chat/AgentChat.jsx';
import { api } from '../../lib/api.js';
import Soldier from '../../components/ui/Soldier.jsx';

const CALENDAR = ['מה יש לי השבוע?', 'מצא לי שעה פנויה השבוע', 'קבע לי שעה לעבודה מרוכזת מחר', 'הכן לי מייל לעצמי עם סיכום הטיקטים שבעבודה'];
const MAIL = ['סכם את המיילים שלא קראתי', 'אילו מיילים מחכים לתשובה שלי?'];

export default function OutlookAgentPage() {
  const [sources, setSources] = useState(null);

  useEffect(() => {
    api('GET', '/api/agents/outlook').then(setSources).catch(() => setSources({ calendar: false, mail: false }));
  }, []);

  return (
    <section className="wide jagent">
      <a className="back" href="#/agent">← חזרה לסוכנים</a>
      <h1 className="pagetitle withsoldier"><Soldier as="outlook" size={56} />סוכן Outlook</h1>
      <p className="muted">
        עובד עם היומן והמיילים שלכם: מסכם, מוצא זמנים ומכין טיוטות, גם על סמך הטיקטים ב-Jira. הוא לא שולח ולא שומר כלום; טיוטה נפתחת ב-Outlook ואתם
        מחליטים. פגישות, מיילים וטיקטים שהוא קורא נשלחים ל-Claude API.
      </p>
      {sources && !sources.calendar && (
        <p className="err">
          קודם צריך לחבר יומן. <a href="#/connections">למסך החיבורים</a>
        </p>
      )}
      {sources?.calendar && !sources.mail && (
        <p className="muted">
          📭 המיילים עוד לא זמינים: קישור היומן לא כולל אותם. כדי לקרוא מיילים צריך לחבר את Microsoft ב<a href="#/connections">מסך החיבורים</a>.
        </p>
      )}
      <AgentChat
        agent="outlook"
        endpoint="/api/agents/outlook"
        ready={sources?.calendar}
        placeholder="מה לעשות ביומן או במייל?"
        suggestions={sources?.mail ? [...CALENDAR, ...MAIL] : CALENDAR}
      />
    </section>
  );
}
