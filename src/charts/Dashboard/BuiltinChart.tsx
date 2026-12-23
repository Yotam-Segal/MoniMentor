import Card from '@/components/ui/Card.tsx';
import type { DashboardBoard } from '@shared/types.ts';
import CustomChart from '../CustomChart/CustomChart.tsx';

type BuiltinChartProps = { graph: DashboardBoard['builtins'][number] };

// A graph a screen starts with that is a definition like an added one, so it has no request and cannot be deleted.
export default function BuiltinChart({ graph }: BuiltinChartProps) {
  return (
    <Card title={graph.title} className={graph.spec.chart === 'list' ? 'fullrow' : ''}>
      <CustomChart spec={graph.spec} data={graph.data} />
    </Card>
  );
}
