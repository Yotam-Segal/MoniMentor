import PageTitle from '@/components/ui/PageTitle.tsx';
import { useApi } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import PageMessage from '@/components/ui/PageMessage.tsx';
import CreateByName from '@/components/ui/CreateByName.tsx';
import type { World } from '@shared/types.ts';
import WorldCard from './WorldCard.tsx';

// The content worlds: the knowledge behind the sprints, that their agents read.
export default function WorldsPage() {
  const { data: worlds, error } = useApi<World[]>('/api/worlds');

  const handleCreate = async (name: string) => {
    const { world } = await api<{ world: World }>('POST', '/api/worlds', { name });
    window.location.hash = `#/world/${world.id}`;
  };

  return (
    <section className="wide">
      <PageTitle icon="worlds">עולמות תוכן</PageTitle>
      <p className="muted">
        הידע שמאחורי הספרינטים. הסוכנים משתמשים בעולמות שמקושרים לספרינט כדי להחליט ולענות על שאלות.
      </p>
      <CreateByName
        buttonLabel="עולם תוכן חדש"
        fieldLabel="שם העולם"
        placeholder="למשל: תשתיות ואבטחה"
        onCreate={handleCreate}
      />
      {!worlds && <PageMessage error={error} />}
      {worlds?.length === 0 && <p className="muted">עוד אין עולמות תוכן.</p>}
      <div className="grid2 staggered">
        {worlds?.map((w) => (
          <WorldCard key={w.id} world={w} />
        ))}
      </div>
    </section>
  );
}
