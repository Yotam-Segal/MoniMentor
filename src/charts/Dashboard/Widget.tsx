import { useState } from 'react';
import type { DashboardWidget } from '@shared/types.ts';
import CustomChart from '../CustomChart/CustomChart.tsx';

type WidgetProps = {
  widget: DashboardWidget;
  busy: boolean;
  onHide: () => void;
  onDelete: () => void;
};

// An added graph, with the request it was made from; it can be hidden or (after asking) deleted.
export default function Widget({ widget, busy, onHide, onDelete }: WidgetProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className={`card ${widget.spec.chart === 'list' ? 'fullrow' : ''}`}>
      <div className="widgethead">
        <h2>{widget.spec.title}</h2>
        {confirming ? (
          <span>
            <button type="button" disabled={busy} onClick={onDelete}>
              כן, מחק
            </button>
            <button type="button" onClick={() => setConfirming(false)}>
              לא
            </button>
          </span>
        ) : (
          <span>
            <button type="button" disabled={busy} onClick={onHide}>
              הסתר
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(true)}>
              מחק
            </button>
          </span>
        )}
      </div>
      <CustomChart spec={widget.spec} data={widget.data} />
      <p className="muted small asked">הבקשה: {widget.request}</p>
    </div>
  );
}
