import Icon, { type IconName } from './Icon.tsx';

type IconSwapProps = {
  /** Shown while `on` is false. */
  off: IconName;
  /** Shown while `on` is true. */
  onIcon: IconName;
  on: boolean;
  size?: number;
};

// Two icons in one place that melt into each other when the state changes, instead of jumping.
export default function IconSwap({ off, onIcon, on, size = 18 }: IconSwapProps) {
  return (
    <span className={on ? 'iconswap on' : 'iconswap'}>
      <Icon name={off} size={size} />
      <Icon name={onIcon} size={size} />
    </span>
  );
}
