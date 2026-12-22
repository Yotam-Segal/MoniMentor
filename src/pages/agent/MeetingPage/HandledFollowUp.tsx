import TaskLink from '@/components/projects/TaskLink.tsx';
import { api } from '@/lib/api.ts';
import { useAction } from '@/lib/hooks.ts';
import type { MeetingFollowUp, MeetingPrep } from '@shared/types.ts';
import styles from './MeetingPage.module.css';

type HandledFollowUpProps = {
  /** The proposal's address in the API. */
  url: string;
  followUp: MeetingFollowUp;
  onRestored: (prep: MeetingPrep) => void;
};

// A proposal that was approved (leads to its task) or dismissed (can be brought back), in one line.
export default function HandledFollowUp({ url, followUp, onRestored }: HandledFollowUpProps) {
  const { busy, error, run } = useAction();
  const handleRestore = () =>
    run(async () => onRestored(await api<MeetingPrep>('PUT', url, { state: 'pending' })));

  if (followUp.key)
    return (
      <li>
        נוצרה <TaskLink id={followUp.key} /> {followUp.title}
      </li>
    );
  return (
    <li className="muted">
      לא נוצרה: {followUp.title}{' '}
      <button type="button" className={styles.restore} disabled={busy} onClick={handleRestore}>
        החזר
      </button>
      {error && <span className="err"> {error}</span>}
    </li>
  );
}
