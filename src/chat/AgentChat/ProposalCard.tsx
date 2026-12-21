import { useState } from 'react';
import Icon from '@/components/ui/Icon.tsx';
import { STATE_LABEL, type Proposal } from './AgentChat.store.ts';
import styles from './ProposalCard.module.css';

type ProposalCardProps = {
  proposal: Proposal;
  /** "Approve all" is running: no single proposal can be handled meanwhile. */
  applying: boolean;
  onApprove: () => void;
  onReject: () => void;
  /** The Outlook draft link was opened. */
  onOpened: () => void;
};

// A proposed action: what it does, and approve or cancel (or open the draft in Outlook).
// Once handled it folds into one line; its details can be opened again.
export default function ProposalCard({
  proposal: p,
  applying,
  onApprove,
  onReject,
  onOpened,
}: ProposalCardProps) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const working = p.state === 'working';
  const done = p.state === 'done';
  const handled = done || p.state === 'rejected';
  const folded = handled && !detailsOpen;
  return (
    <div className="card proposal">
      <h3>
        <bdi>{p.title}</bdi>
      </h3>
      <div className={folded ? `${styles.details} ${styles.folded}` : styles.details}>
        <dl>
          {p.rows.map(([k, v]) => (
            <div key={k} style={{ display: 'contents' }}>
              <dt>{k}</dt>
              <dd>
                <bdi>{v}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      {handled ? (
        <div className={`muted ${styles.outcome}`}>
          {done && (
            <span className={styles.check}>
              <Icon name="check" size={14} />
            </span>
          )}
          <span>{done ? STATE_LABEL.done : STATE_LABEL.rejected}</span>
          {done && p.key && <a href={`#/task/${p.key}`}>{p.key}</a>}
          {done && p.request?.url === '/api/schedules' && (
            <a href="#/schedules">למשימות המתוזמנות</a>
          )}
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen(!detailsOpen)}
          >
            {detailsOpen ? 'הסתר פרטים' : 'הצג פרטים'}
          </button>
        </div>
      ) : (
        <div className="orgfilter">
          {p.link ? (
            <a
              className="schedbtn"
              href={p.link}
              target="_blank"
              rel="noreferrer"
              onClick={onOpened}
            >
              פתח ב-Outlook
            </a>
          ) : (
            <button type="button" className="on" disabled={working || applying} onClick={onApprove}>
              {working ? 'מבצע…' : (p.approveLabel ?? 'אשר ובצע ב-Jira')}
            </button>
          )}
          <button type="button" disabled={working || applying} onClick={onReject}>
            בטל
          </button>
          {p.state === 'opened' && <span className="muted small">{STATE_LABEL.opened}</span>}
        </div>
      )}
      {p.failed && <p className="err">{p.failed}</p>}
    </div>
  );
}
