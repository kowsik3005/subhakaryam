import type { IconKey } from "../content/site";

const PATHS: Record<IconKey, JSX.Element> = {
  ring: (
    <>
      <circle cx="16" cy="19" r="8" fill="none" stroke="#b3122e" strokeWidth="3" />
      <path d="M12 8l4-5 4 5-4 3z" fill="#f4b400" />
    </>
  ),
  cake: (
    <>
      <rect x="6" y="15" width="20" height="11" rx="2" fill="#b3122e" />
      <path d="M6 19h20" stroke="#f4b400" strokeWidth="2" />
      <path d="M16 7v6" stroke="#2f6b2f" strokeWidth="2" />
      <path d="M16 3c2 2 2 3 0 4-2-1-2-2 0-4z" fill="#f4b400" />
    </>
  ),
  cradle: (
    <>
      <path d="M5 14h22a11 9 0 01-22 0z" fill="#b3122e" />
      <path d="M8 14V8h16v6" fill="none" stroke="#f4b400" strokeWidth="2.5" />
      <circle cx="16" cy="18" r="3" fill="#f4b400" />
    </>
  ),
  house: (
    <>
      <path d="M5 15L16 6l11 9v12H5z" fill="#b3122e" />
      <rect x="13" y="19" width="6" height="8" fill="#f4b400" />
      <path d="M9 6h4" stroke="#2f6b2f" strokeWidth="3" />
    </>
  ),
  bloom: (
    <>
      <circle cx="16" cy="16" r="5" fill="#f4b400" />
      <g fill="#b3122e">
        <circle cx="16" cy="7" r="4" />
        <circle cx="25" cy="16" r="4" />
        <circle cx="16" cy="25" r="4" />
        <circle cx="7" cy="16" r="4" />
      </g>
    </>
  ),
  heart: <path d="M16 27S5 20 5 12a5.5 5.5 0 0111-2 5.5 5.5 0 0111 2c0 8-11 15-11 15z" fill="#b3122e" />,
  lamp: (
    <>
      <path d="M6 20h20l-4 6H10z" fill="#b3122e" />
      <path d="M16 6c3 4 3 8 0 11-3-3-3-7 0-11z" fill="#f4b400" />
    </>
  ),
};

export function FunctionIcon({ name, className = "h-8 w-8" }: { name: IconKey; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="#b3122e" />
      <circle cx="20" cy="20" r="17.2" fill="none" stroke="#f4b400" strokeOpacity=".6" />
      <path d="M20 8c4 6 4 10 0 14-4-4-4-8 0-14z" fill="#f4b400" />
      <path d="M11 26h18l-2 5H13z" fill="#f4b400" />
    </svg>
  );
}
