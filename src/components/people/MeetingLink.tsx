import type { ReactNode } from 'react';
import styles from './MeetingLink.module.css';

type MeetingLinkProps = {
  id: string;
  children: ReactNode;
};

// A link to the preparation page of one of my meetings. Outlook's ids may hold slashes, hence the encoding.
export default function MeetingLink({ id, children }: MeetingLinkProps) {
  return (
    <a className={styles.link} href={`#/meeting/${encodeURIComponent(id)}`}>
      {children}
    </a>
  );
}
