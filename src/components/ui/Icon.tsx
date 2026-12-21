// The app's line icons, one weight and one size, drawn in the colour of the text around them.
const PATHS = {
  // the screens of the side menu, and the menu itself
  desk: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  agents: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20c.8-3.8 3.9-5.5 7.5-5.5s6.7 1.7 7.5 5.5',
  projects: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  initiatives: 'M12 3l9 5-9 5-9-5ZM3 12.5l9 5 9-5M3 17l9 5 9-5',
  worlds: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 12h17M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18',
  org: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  feedback: 'M4 5h16v11H9l-5 4ZM8 9h8M8 12h5',
  connections: 'M9 15l6-6M10.5 6.5l1-1a4.2 4.2 0 0 1 6 6l-1 1M13.5 17.5l-1 1a4.2 4.2 0 0 1-6-6l1-1',
  settings:
    'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM9 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  collapse: 'M7 6l6 6-6 6M13 6l6 6-6 6',
  unfold: 'M17 6l-6 6 6 6M11 6l-6 6 6 6',
  // actions and states
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  pin: 'M9 4h6l-1 6 3 3H7l3-3ZM12 13v7',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  alert: 'M12 6v7M12 17.5v.5',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  idea: 'M9 17h6M10 20h4M8.5 14a5.5 5.5 0 1 1 7 0c-.6.6-.9 1.6-1 3h-5c-.1-1.4-.4-2.4-1-3Z',
  thumbUp:
    'M7 11v9H4v-9ZM7 11l4-7c1.5 0 2.5 1 2.3 2.5L13 10h5.5a1.5 1.5 0 0 1 1.5 1.8l-1.3 6.7A2 2 0 0 1 16.7 20H7',
  thumbDown:
    'M7 13V4H4v9ZM7 13l4 7c1.5 0 2.5-1 2.3-2.5L13 14h5.5a1.5 1.5 0 0 0 1.5-1.8l-1.3-6.7A2 2 0 0 0 16.7 4H7',
  person: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20c.8-3.8 3.9-5.5 7.5-5.5s6.7 1.7 7.5 5.5',
  task: 'M5 4h14v16H5zM9 9h6M9 13h6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
};

export type IconName = keyof typeof PATHS;

type IconProps = { name: IconName; size?: number };

// Decorative: the button or the text around it carries the name.
export default function Icon({ name, size = 18 }: IconProps) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
