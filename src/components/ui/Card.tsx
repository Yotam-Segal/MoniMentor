import type { ReactNode } from 'react';

type CardProps = { title?: ReactNode; className?: string; children?: ReactNode };

// A panel of a page, with an optional heading. The look is the global `.card`, which many screens share.
export default function Card({ title, className, children }: CardProps) {
  return (
    <div className={className ? `card ${className}` : 'card'}>
      {title && <h2>{title}</h2>}
      {children}
    </div>
  );
}
