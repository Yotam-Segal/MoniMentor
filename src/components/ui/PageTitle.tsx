import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon.tsx';

type PageTitleProps = {
  /** The screen's icon in the side menu. */
  icon: IconName;
  children: ReactNode;
};

// The title of a main screen, with its menu icon on a tile in the colour of its section.
export default function PageTitle({ icon, children }: PageTitleProps) {
  return (
    <h1 className="pagetitle withsoldier">
      <span className="titletile">
        <Icon name={icon} size={24} />
      </span>
      {children}
    </h1>
  );
}
