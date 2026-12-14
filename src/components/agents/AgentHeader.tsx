import type { ReactNode, Ref } from 'react';
import BackLink from '@/components/ui/BackLink.tsx';
import Soldier, { type SoldierProps } from '@/components/ui/Soldier.tsx';

type AgentHeaderProps = {
  /** The soldier drawn next to the title. */
  as: SoldierProps['as'];
  mood?: SoldierProps['mood'];
  title: string;
  /** Leave out on a page that is not reached from the agents page. */
  back?: boolean;
  /** Reaches the back link, the top of the page. */
  backRef?: Ref<HTMLAnchorElement>;
  /** What the agent does, under the title. */
  children?: ReactNode;
};

// The top of an agent's page: back to the agents, the agent's soldier and name, and what it does.
export default function AgentHeader(props: AgentHeaderProps) {
  const { as, mood, title, back = true, backRef, children } = props;
  return (
    <>
      {back && <BackLink ref={backRef} href="#/agent" label="חזרה לסוכנים" />}
      <h1 className="pagetitle withsoldier">
        <Soldier as={as} size={56} mood={mood} />
        {title}
      </h1>
      {children && <p className="muted">{children}</p>}
    </>
  );
}
