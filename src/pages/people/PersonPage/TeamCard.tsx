import Card from '@/components/ui/Card.tsx';
import Avatar from '@/components/ui/Avatar.tsx';
import type { PublicPerson } from '@shared/types.ts';

// The people who report to this person.
export default function TeamCard({ reports }: { reports: PublicPerson[] }) {
  return (
    <Card className="fullrow" title="👥 הצוות">
      <div className="reports">
        {reports.map((r) => (
          <a key={r.id} className="orgnode" href={`#/person/${r.id}`}>
            <Avatar person={r} size={52} />
            <strong>{r.fullName}</strong>
            <small>{r.role}</small>
          </a>
        ))}
      </div>
    </Card>
  );
}
