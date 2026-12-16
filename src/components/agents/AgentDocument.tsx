import type { ReactNode } from 'react';
import Loader from '@/components/ui/Loader.tsx';
import Markdown from '@/components/ui/Markdown.tsx';
import type { SoldierProps } from '@/components/ui/Soldier.tsx';

type AgentDocumentProps = {
  /** Leave out for no heading. */
  heading?: string;
  as: SoldierProps['as'];
  /** What the loader says while the document is written. */
  steps: string[];
  busy: boolean;
  error: string;
  markdown: string | null | undefined;
  /** Shown above the text, inside the document. */
  children?: ReactNode;
  /** Shown with the document, above it (outside its card). */
  above?: ReactNode;
};

// The document an agent writes: the loader while it works, the error if it failed, then the text.
export default function AgentDocument(props: AgentDocumentProps) {
  const { heading, as, steps, busy, error, markdown, children, above } = props;
  return (
    <>
      {heading && <h2 className="docheading">{heading}</h2>}
      {busy && <Loader as={as} steps={steps} />}
      {error && <p className="err">⚠️ {error}</p>}
      {markdown && (
        <>
          {above}
          <article className="card dailydoc">
            {children}
            <Markdown text={markdown} />
          </article>
        </>
      )}
    </>
  );
}
