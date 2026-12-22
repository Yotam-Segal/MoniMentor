import PageTitle from '@/components/ui/PageTitle.tsx';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import PageMessage from '@/components/ui/PageMessage.tsx';
import CreateByName from '@/components/ui/CreateByName.tsx';
import type { Initiative } from '@shared/types.ts';
import InitiativeCard from './InitiativeCard.tsx';

// The user's projects, each tying sprints, content worlds and Git repositories together.
export default function InitiativesPage() {
  const { data: list, error } = useApi<Initiative[]>('/api/initiatives');

  const handleCreate = async (name: string) => {
    const { initiative } = await api<{ initiative: Initiative }>('POST', '/api/initiatives', {
      name,
    });
    window.location.hash = `#/initiative/${initiative.id}`;
  };

  return (
    <section className="wide">
      <PageTitle icon="initiatives">פרויקטים</PageTitle>
      <p className="muted">כל פרויקט מחבר בין ספרינטים, עולמות תוכן ומאגרי Git.</p>
      <CreateByName buttonLabel="פרויקט חדש" fieldLabel="שם הפרויקט" onCreate={handleCreate} />
      {!list && <PageMessage error={error} />}
      {list?.length === 0 && <p className="muted">עוד אין פרויקטים.</p>}
      <div className="grid2 staggered">
        {list?.map((x) => (
          <InitiativeCard key={x.id} initiative={x} />
        ))}
      </div>
    </section>
  );
}
