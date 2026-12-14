import { STATUS_HE } from '@/charts/status.ts';
import type { TaskStatus } from '@shared/types.ts';

// The coloured status of a task ("בעבודה", "חסום"…). Colours come from the global `.status` classes.
export default function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`status ${status.replace(' ', '')}`}>{STATUS_HE[status]}</span>;
}
