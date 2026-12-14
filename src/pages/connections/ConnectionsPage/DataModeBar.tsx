import type { ConnectionStatus, DataMode } from '@shared/types.ts';

type DataModeBarProps = {
  status: ConnectionStatus;
  busy: boolean;
  onMode: (mode: DataMode) => void;
  onSync: () => void;
};

// Mock or real data, and "sync now". Real data needs a source that was synced.
export default function DataModeBar({ status, busy, onMode, onSync }: DataModeBarProps) {
  const live = status.mode === 'live';
  return (
    <div className="orgfilter">
      <strong>מקור הנתונים:</strong>
      <button
        type="button"
        className={live ? '' : 'on'}
        disabled={busy}
        onClick={() => onMode('mock')}
      >
        נתוני דמה
      </button>
      <button
        type="button"
        className={live ? 'on' : ''}
        disabled={busy || !status.canUseLive}
        onClick={() => onMode('live')}
      >
        נתונים אמיתיים
      </button>
      <button type="button" disabled={busy || !status.anyConnected} onClick={onSync}>
        ↻ סנכרן עכשיו
      </button>
    </div>
  );
}
