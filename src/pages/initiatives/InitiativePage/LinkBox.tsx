import type { LinkKind } from './InitiativePage.tsx';

export type LinkProps = {
  /** The ids (repository names for repos) linked now. */
  linked: string[];
  busy: boolean;
  onLink: (kind: LinkKind, value: string, on: boolean) => void;
};

// The checkbox that links one sprint, world or repository to the project, saved at once.
export default function LinkBox({
  kind,
  value,
  linked,
  busy,
  onLink,
}: LinkProps & { kind: LinkKind; value: string }) {
  return (
    <input
      type="checkbox"
      checked={linked.includes(value)}
      disabled={busy}
      onChange={(e) => onLink(kind, value, e.target.checked)}
    />
  );
}
