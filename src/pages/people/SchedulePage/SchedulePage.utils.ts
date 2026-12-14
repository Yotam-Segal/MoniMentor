// The arithmetic of the schedule page: times, hours, load, and placing overlapping meetings.
import type { ClockTime, Health, ScheduleEvent } from '@shared/types.ts';

/** 09:30 → 570 */
export const toMin = (t: ClockTime): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** 2.5 → "2.5 ש׳" */
export const hoursText = (n: number): string => `${Number(n.toFixed(2))} ש׳`;

/** How full the time is: the needed hours divided by the free ones. */
export const loadHealth = (ratio: number): Health =>
  ratio > 1 ? 'at_risk' : ratio > 0.8 ? 'watch' : 'on_track';
export const loadText = (ratio: number): string =>
  ratio > 1 ? 'חריגה מהזמן' : ratio > 0.8 ? 'עמוס' : 'יש מקום';

/** A meeting with its place across: lane `lane` of `lanes` side by side. */
export type PlacedEvent = ScheduleEvent & { lane: number; lanes: number };

// Overlapping meetings are drawn side by side.
export function placeEvents(events: ScheduleEvent[]): PlacedEvent[] {
  const out: PlacedEvent[] = [];
  let cluster: PlacedEvent[] = [];
  let clusterEnd = 0;
  const flush = () => {
    const lanes: number[] = [];
    for (const e of cluster) {
      let lane = lanes.findIndex((end) => end <= toMin(e.start));
      if (lane === -1) lane = lanes.length;
      lanes[lane] = toMin(e.end);
      e.lane = lane;
    }
    for (const e of cluster) out.push({ ...e, lanes: lanes.length });
    cluster = [];
  };
  for (const e of [...events].sort((a, b) => toMin(a.start) - toMin(b.start))) {
    if (cluster.length && toMin(e.start) >= clusterEnd) flush();
    cluster.push({ ...e, lane: 0, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, toMin(e.end));
  }
  flush();
  return out;
}
