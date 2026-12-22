import { useEffect, useRef, useState, type HTMLAttributes } from 'react';

// How much of the element has to be on screen before it starts.
const VISIBLE_PART = 0.4;

// A div whose animations wait until it is scrolled into view, so a chart further down is seen drawing itself.
// Every prop goes to the div.
export default function DrawOnView({ className = '', ...props }: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  // A subscription to the browser's own tracking of what is on screen; it ends at the first sight.
  useEffect(() => {
    if (seen || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setSeen(true),
      { threshold: VISIBLE_PART }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [seen]);

  return <div ref={ref} className={seen ? className : `${className} undrawn`} {...props} />;
}
