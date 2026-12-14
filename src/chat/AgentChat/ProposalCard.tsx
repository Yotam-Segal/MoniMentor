import { STATE_LABEL, type Proposal } from './AgentChat.store.ts';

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
export default function ProposalCard({
  proposal: p,
  applying,
  onApprove,
  onReject,
  onOpened,
}: ProposalCardProps) {
  const working = p.state === 'working';
  return (
    <div className="card proposal">
      <h3>
        <bdi>{p.title}</bdi>
      </h3>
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
      {p.state === 'done' || p.state === 'rejected' ? (
        <span className="muted">
          {STATE_LABEL[p.state]}{' '}
          {p.state === 'done' && p.key && <a href={`#/task/${p.key}`}>{p.key}</a>}
          {p.state === 'done' && p.request?.url === '/api/schedules' && (
            <a href="#/schedules">למשימות המתוזמנות</a>
          )}
        </span>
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
      {p.failed && <p className="err">⚠️ {p.failed}</p>}
    </div>
  );
}
