import Card from '@/components/ui/Card.tsx';
import type { TaskDetail } from '@shared/types.ts';
import styles from './TaskPage.module.css';

export default function TaskDescription({ task: t }: { task: TaskDetail }) {
  return (
    <Card title="📄 תיאור">
      <p className={styles.description}>{t.description || 'אין תיאור למשימה.'}</p>
      {/* A blocked task already shows its note in red above. */}
      {t.note && t.status !== 'Blocked' && <p className="muted">הערה: {t.note}</p>}
    </Card>
  );
}
