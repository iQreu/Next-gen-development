/**
 * The mark: a slide mount whose window frames the edge of a planet.
 * Keep in step with src/app/icon.svg.
 */
export function SiteMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M3.5 1h17A2.5 2.5 0 0 1 23 3.5v17a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 1 20.5v-17A2.5 2.5 0 0 1 3.5 1Zm1.25 4A.75.75 0 0 0 4 5.75v9.5c0 .41.34.75.75.75h14.5a.75.75 0 0 0 .75-.75v-9.5a.75.75 0 0 0-.75-.75H4.75Z"
      />
      <path fill="currentColor" d="M6.6 16A9.6 9.6 0 0 1 20 9.3V16H6.6Z" />
    </svg>
  );
}
