import { forwardRef, type MouseEvent } from 'react';

type BackLinkProps = {
  /** Where the link leads, and where it goes when there is no history to go back to. */
  href: string;
  label?: string;
  /** Go back to the previous screen, whatever it was, instead of to href. */
  history?: boolean;
};

// "← חזרה" at the top of a page. The ref reaches the link, e.g. to scroll back to the top of the page.
const BackLink = forwardRef<HTMLAnchorElement, BackLinkProps>(function BackLink(
  { href, label = 'חזרה', history = false },
  ref
) {
  const goBack = (e: MouseEvent) => {
    if (!history) return;
    e.preventDefault();
    window.history.back();
  };

  return (
    <a ref={ref} className="back" href={href} onClick={goBack}>
      ← {label}
    </a>
  );
});

export default BackLink;
