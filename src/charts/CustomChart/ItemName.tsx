import type { ChartGroup } from '@shared/types.ts';
import { labelOf } from './CustomChart.utils.ts';

// A category's name, linked to its page when it has one.
export default function ItemName({ item }: { item: ChartGroup }) {
  return <>{item.href ? <a href={item.href}>{labelOf(item)}</a> : labelOf(item)}</>;
}
