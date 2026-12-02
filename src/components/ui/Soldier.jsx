// The soldier characters that front the agents. Each file is `who-beret-skin`:
// who f|m, ten beret colors, skin a|b|c.
const FILES = import.meta.glob('../../assets/soldiers/*.webp', { eager: true, query: '?url', import: 'default' });

// One fixed character per agent or screen, so each is recognised by its beret.
export const CAST = {
  mentor: { who: 'f', beret: 'tan', skin: 'a' },
  jira: { who: 'm', beret: 'navy', skin: 'b' },
  outlook: { who: 'f', beret: 'turquoise', skin: 'c' },
  daily: { who: 'm', beret: 'red', skin: 'a' },
  digest: { who: 'm', beret: 'black', skin: 'a' },
  weekly: { who: 'f', beret: 'green', skin: 'b' },
  schedules: { who: 'm', beret: 'gray', skin: 'c' },
  chats: { who: 'm', beret: 'green', skin: 'a' },
  feedback: { who: 'f', beret: 'purple', skin: 'a' },
  assignee: { who: 'm', beret: 'brown', skin: 'c' },
  sync: { who: 'm', beret: 'orange', skin: 'b' },
  idea: { who: 'f', beret: 'orange', skin: 'a' },
  security: { who: 'f', beret: 'black', skin: 'b' },
};

const MOODS = { thinking: '💭', done: '✅', idea: '💡', alert: '❗', talk: '💬' };

// Decorative by default: the text next to it already names the agent.
export default function Soldier({ as = 'mentor', size = 40, mood, className = '' }) {
  const { who, beret, skin } = CAST[as] ?? CAST.mentor;
  return (
    <span className={`soldier ${size <= 44 ? 'closeup' : ''} ${mood ?? ''} ${className}`} style={{ '--size': `${size}px` }} aria-hidden="true">
      <span className="face">
        <img src={FILES[`../../assets/soldiers/${who}-${beret}-${skin}.webp`]} alt="" draggable="false" />
      </span>
      {mood && <span className="badge">{MOODS[mood]}</span>}
    </span>
  );
}

export const Squad = ({ members = ['jira', 'mentor', 'outlook'], size = 72 }) => (
  <div className="squad">
    {members.map((m, i) => (
      <Soldier key={m} as={m} size={i === (members.length - 1) / 2 ? Math.round(size * 1.3) : size} mood={i === (members.length - 1) / 2 ? 'talk' : undefined} />
    ))}
  </div>
);
