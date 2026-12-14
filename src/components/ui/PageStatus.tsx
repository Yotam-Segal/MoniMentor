import type { ReactNode } from 'react';
import PageMessage from './PageMessage.tsx';

type StatusProps = { error?: string | null };

// A whole page before its data is there: the error, or that it is loading.
// Instead of the whole page: `if (!data) return <PageStatus error={error} />;`
// `children` come above the message, e.g. the back link.
export default function PageStatus({ error, children }: StatusProps & { children?: ReactNode }) {
  return (
    <section className="wide">
      {children}
      <PageMessage error={error} />
    </section>
  );
}
