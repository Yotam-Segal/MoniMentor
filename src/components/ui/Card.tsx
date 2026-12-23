import { useContext, type ReactNode } from 'react';
import { HideCardContext } from './HideCardContext.ts';

type CardProps = { title?: ReactNode; className?: string; children?: ReactNode };

// A panel of a page, with an optional heading. The look is the global `.card`, which many screens share.
export default function Card({ title, className, children }: CardProps) {
  const hideable = useContext(HideCardContext);
  return (
    <div className={className ? `card ${className}` : 'card'}>
      {hideable ? (
        <div className="widgethead">
          <h2>{title}</h2>
          <span>
            <button type="button" disabled={hideable.busy} onClick={hideable.hide}>
              הסתר
            </button>
          </span>
        </div>
      ) : (
        title && <h2>{title}</h2>
      )}
      {children}
    </div>
  );
}
