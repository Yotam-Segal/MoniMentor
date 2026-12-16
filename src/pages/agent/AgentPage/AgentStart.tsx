import { useChat } from '@/chat/ChatProvider.tsx';
import Soldier from '@/components/ui/Soldier.tsx';
import Squad from '@/components/ui/Squad.tsx';
import { START_TOOLS, SUGGESTIONS } from './AgentPage.store.ts';

// Before the first question: what the assistant does, the agents, and questions to start from.
export default function AgentStart() {
  const { send } = useChat();
  return (
    <section className="hero">
      <Squad size={58} />
      <h1>
        מה קורה בצוותים שלך <em>השבוע?</em>
      </h1>
      <p>
        עוזר AI למנהלים שמחבר בין Git ו-Jira, ומתרגם עבודה טכנית לתמונה עסקית – סיכומי הנהלה, מעקב
        צוותים והכנה לשיחות 1-on-1.
      </p>
      <div className="tools">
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
