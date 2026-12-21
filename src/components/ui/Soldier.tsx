import Icon, { type IconName } from './Icon.tsx';
// The soldier characters that front the agents. Each file is `who-beret-skin`:
// who f|m, ten beret colors, skin a|b|c.
const FILES: Record<string, string> = import.meta.glob('../../assets/soldiers/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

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
  meeting: { who: 'm', beret: 'purple', skin: 'b' },
  security: { who: 'f', beret: 'black', skin: 'b' },
};

// The backdrop of each beret colour.
const BACKDROP: Record<string, string> = {
  tan: '#ffd98f',
  navy: '#9dc0ff',
  turquoise: '#86e6df',
  red: '#ffb0ac',
  black: '#c3cbdc',
  green: '#a6e3a1',
  gray: '#c8d6ee',
  purple: '#d0b8ff',
  brown: '#f2c79c',
  orange: '#ffc583',
};

const MOODS = {
  thinking: 'dots',
  done: 'check',
  idea: 'idea',
  alert: 'alert',
} satisfies Record<string, IconName>;

// Decorative by default: the text next to it already names the agent.
export type SoldierProps = {
  as?: string;
  size?: number;
  mood?: keyof typeof MOODS;
  className?: string;
};

export default function Soldier({ as = 'mentor', size = 40, mood, className = '' }: SoldierProps) {
  const { who, beret, skin } = CAST[as] ?? CAST.mentor;
  return (
    <span
      className={`soldier ${size <= 44 ? 'closeup' : ''} ${mood ?? ''} ${className}`}
      style={{ '--size': `${size}px`, '--backdrop': BACKDROP[beret] } as React.CSSProperties}
      aria-hidden="true"
    >
      <span className="face">
        <img
          src={FILES[`../../assets/soldiers/${who}-${beret}-${skin}.webp`]}
          alt=""
          draggable="false"
        />
      </span>
      {mood && (
        <span className="badge">
          <Icon name={MOODS[mood]} size={Math.round(size * 0.3)} />
        </span>
      )}
    </span>
  );
}
