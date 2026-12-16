import type { ReactNode, SVGProps } from "react";

// One set, one hand: 20 px grid, 1.6 px stroke, round joins. Solid shapes only
// for the transport controls of the slide show.
const PATHS = {
  search: (
    <>
      <circle cx="8.75" cy="8.75" r="5.25" />
      <path d="M12.75 12.75 17 17" />
    </>
  ),
  "zoom-in": <path d="M10 4v12M4 10h12" />,
  "zoom-out": <path d="M4 10h12" />,
  /** The glass that lies on the slide: a lens in a ring, no handle. */
  loupe: (
    <>
      <circle cx="10" cy="10" r="7" />
      <circle cx="10" cy="10" r="4.25" strokeWidth={1.2} />
      <path d="M8.3 9.4c.2-.7.7-1.2 1.4-1.4" strokeWidth={1.2} />
    </>
  ),
  list: (
    <>
      <path d="M8 5h9M8 10h9M8 15h9" />
      <path d="M3.25 5h1.5M3.25 10h1.5M3.25 15h1.5" />
    </>
  ),
  /** Slides scattered on the glass. */
  table: (
    <>
      <rect x="3" y="3.5" width="6" height="6" rx="1" />
      <rect x="11.5" y="5" width="5.5" height="5.5" rx="1" />
      <rect x="5" y="12" width="5" height="5" rx="1" />
      <path d="M13.5 14.5h3" />
    </>
  ),
  plus: <path d="M10 4v12M4 10h12" />,
  close: <path d="m5 5 10 10M15 5 5 15" />,
  edit: (
    <>
      <path d="m4 16 .9-3.6L13.4 3.9a1.6 1.6 0 0 1 2.3 0l.4.4a1.6 1.6 0 0 1 0 2.3l-8.5 8.5L4 16Z" />
      <path d="m11.9 5.4 2.7 2.7" />
    </>
  ),
  trash: (
    <>
      <path d="M3.75 5.75h12.5M8 5.5V3.75h4V5.5M5.25 5.75l.7 10a1 1 0 0 0 1 .95h6.1a1 1 0 0 0 1-.95l.7-10" />
      <path d="M8.5 9v4.5M11.5 9v4.5" />
    </>
  ),
  /** A slide box. */
  collection: (
    <>
      <path d="M3 8.5h14v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7Z" />
      <path d="M4.75 8.5V6h10.5v2.5M6.5 6V3.5h7V6M8 11.75h4" />
    </>
  ),
  play: <path d="M6.5 4.2v11.6a.6.6 0 0 0 .9.5l9.1-5.8a.6.6 0 0 0 0-1L7.4 3.7a.6.6 0 0 0-.9.5Z" fill="currentColor" stroke="none" />,
  pause: <path d="M5.5 4h3v12h-3zM11.5 4h3v12h-3z" fill="currentColor" stroke="none" />,
  prev: <path d="M12.5 4.5 7 10l5.5 5.5" />,
  next: <path d="M7.5 4.5 13 10l-5.5 5.5" />,

  check: <path d="m4 10.5 4 4 8-9" />,
  /** Lights on / off. */
  lamp: (
    <>
      <path d="M7.5 14.25c0-1.9-2.75-2.9-2.75-6.25a5.25 5.25 0 0 1 10.5 0c0 3.35-2.75 4.35-2.75 6.25h-5Z" />
      <path d="M8.25 17h3.5" />
    </>
  ),
  alert: (
    <>
      <path d="M10 3.25 17.5 16.5h-15L10 3.25Z" />
      <path d="M10 8v4M10 14.25v.1" />
    </>
  ),
  refresh: (
    <>
      <path d="M16 10a6 6 0 1 1-1.75-4.25L16 7.5" />
      <path d="M16 3.75V7.5h-3.75" />
    </>
  ),
  /** More options on the phone desk. */
  options: (
    <>
      <path d="M3 6.5h8M15 6.5h2M3 13.5h2M9 13.5h8" />
      <circle cx="13" cy="6.5" r="2" />
      <circle cx="7" cy="13.5" r="2" />
    </>
  ),

} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  /** Pixels, default 20. */
  size?: number;
}

/** Decorative by default (aria-hidden): the control around it carries the label. */
export function Icon({ name, size = 20, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
