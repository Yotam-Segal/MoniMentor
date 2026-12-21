import Soldier, { type SoldierProps } from './Soldier.tsx';

type SquadProps = { members?: SoldierProps['as'][]; size?: number };

// A row of soldiers; the middle one is bigger.
export default function Squad({ members = ['jira', 'mentor', 'outlook'], size = 72 }: SquadProps) {
  const middle = (members.length - 1) / 2;
  return (
    <div className="squad staggered">
      {members.map((m, i) => (
        <Soldier key={m} as={m} size={i === middle ? Math.round(size * 1.3) : size} />
      ))}
    </div>
  );
}
