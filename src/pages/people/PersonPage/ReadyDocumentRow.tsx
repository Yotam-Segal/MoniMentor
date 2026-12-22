import type { SyntheticEvent } from 'react';
import Markdown from '@/components/ui/Markdown.tsx';
import { shortDateTime } from '@/lib/format.ts';
import type { ReadyDocument } from '@shared/types.ts';
import styles from './PersonPage.module.css';

type ReadyDocumentRowProps = {
  document: ReadyDocument;
  /** It was opened for the first time. */
  onOpen: () => void;
};

// One prepared document: its name and time, and the text when it is opened.
export default function ReadyDocumentRow({ document: d, onOpen }: ReadyDocumentRowProps) {
  const handleToggle = (e: SyntheticEvent<HTMLDetailsElement>) => {
    if (e.currentTarget.open && !d.readAt) onOpen();
  };

  return (
    <details className={styles.ready} onToggle={handleToggle}>
      <summary>
        <bdi className={d.readAt ? '' : styles.unread}>{d.name}</bdi>
        {!d.readAt && <span className={styles.new}>חדש</span>}
        <small className="muted">
          {d.teamName && `${d.teamName} · `}
          {shortDateTime(d.at)}
        </small>
        {!d.ok && <small className="err">לא הצליח</small>}
      </summary>
      <div className={styles.document}>
        {d.note && <p className="err small">{d.note}</p>}
        {d.ok ? <Markdown text={d.markdown} /> : <p className="err">{d.error}</p>}
      </div>
    </details>
  );
}
