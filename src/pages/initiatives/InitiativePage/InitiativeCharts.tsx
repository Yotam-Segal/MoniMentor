import Dashboard from '@/charts/Dashboard/Dashboard.tsx';
import type { UsageSummary } from '@shared/types.ts';
import UsageStats from './UsageStats.tsx';

type InitiativeChartsProps = {
  id: string;
  /** Changes when the sprints or repositories of the project change, so the graphs follow. */
  version: number;
  /** This week's numbers, when a Matomo site is linked. */
  usage: UsageSummary | null;
};

// The graphs of a project: the ones it starts with, and any the user adds in words.
export default function InitiativeCharts({ id, version, usage }: InitiativeChartsProps) {
  return (
    <Dashboard
      url={`/api/initiatives/${id}/widgets`}
      version={version}
      builtins={usage ? { week: <UsageStats usage={usage} /> } : {}}
      legend="גרפים שמוצגים בפרויקט"
      example="נקודות פתוחות לכל ספרינט בפרויקט, מחולקות לפי סטטוס"
    />
  );
}
