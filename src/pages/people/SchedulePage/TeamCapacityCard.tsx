import Card from '@/components/ui/Card.tsx';
import type { TeamCapacity } from '@shared/types.ts';
import { TEAM_COLUMNS } from './SchedulePage.store.ts';
import { hoursText, loadHealth, loadText } from './SchedulePage.utils.ts';

type TeamCapacityCardProps = { team: TeamCapacity[]; hoursPerPoint: number };

// For a manager: the free time and the load of each person who reports to them.
export default function TeamCapacityCard({ team, hoursPerPoint }: TeamCapacityCardProps) {
  return (
    <Card title="👥 קיבולת הצוות">
      <table>
        <thead>
          <tr>
            {TEAM_COLUMNS.map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {team.map((m) => (
            <TeamRow key={m.id} member={m} hoursPerPoint={hoursPerPoint} />
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function TeamRow({ member: m, hoursPerPoint }: { member: TeamCapacity; hoursPerPoint: number }) {
  const name = <a href={`#/schedule/${m.id}`}>{m.fullName}</a>;
  if (!('weekFree' in m)) {
    return (
      <tr>
        <td>{name}</td>
        <td colSpan={4} className="muted">
          אין גישה ליומן
        </td>
      </tr>
    );
  }
  const needed = m.openPoints * hoursPerPoint;
  const ratio = m.sprintFree ? needed / m.sprintFree : 0;
  return (
    <tr>
      <td>{name}</td>
      <td>{hoursText(m.weekFree)}</td>
      <td>{hoursText(m.sprintFree)}</td>
      <td>{hoursText(needed)}</td>
      <td>
        <span className={`health ${loadHealth(ratio)}`}>
          {loadText(ratio)} · {Math.round(ratio * 100)}%
        </span>
      </td>
    </tr>
  );
}
