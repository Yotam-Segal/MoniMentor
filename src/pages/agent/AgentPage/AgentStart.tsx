import { useChat } from '@/chat/ChatProvider.tsx';
import Soldier from '@/components/ui/Soldier.tsx';
import { START_TOOLS, SUGGESTIONS } from './AgentPage.store.ts';

// Before the first question: what the assistant does, the agents, and questions to start from.
export default function AgentStart() {
  const { send } = useChat();
  return (
    <section className="hero">
      <h1>מה קורה בצוותים שלך השבוע?</h1>
      <p>
        אני בינבוט, עוזר AI למנהלים שמחבר בין Git ו-Jira, ומתרגם עבודה טכנית לתמונה עסקית – סיכומי
        הנהלה, מעקב צוותים והכנה לשיחות 1-on-1.
      </p>
      {/* Only where the side bar, which lists the same agents, is hidden: narrow screens. */}
      <div className="tools narrowonly">
        {START_TOOLS.map((t) => (
          <a key={t.href} className="tool" href={t.href}>
            <Soldier as={t.soldier} size={48} />
            <b>{t.label}</b>
            <small>{t.hint}</small>
          </a>
        ))}
      </div>
      <div className="chips">
        {SUGGESTIONS.map((s) => (
          <button key={s} onClick={() => send(s)}>
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
