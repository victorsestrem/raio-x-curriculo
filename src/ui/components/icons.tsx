interface IconProps {
  readonly className?: string;
}

export function LogoMark({ className }: IconProps) {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" className={className}>
      <rect width="30" height="30" rx="8" fill="#16171A" />
      <rect x="7" y="13" width="16" height="6" rx="1.5" fill="#3D8BFF" />
      <rect x="7" y="8" width="11" height="2" rx="1" fill="#fff" />
      <rect x="7" y="21" width="13" height="2" rx="1" fill="#fff" opacity=".6" />
    </svg>
  );
}

export function LockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className}>
      <rect x="4" y="9" width="12" height="9" rx="2" fill="currentColor" />
      <path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

/** Thin line icons (1.75 stroke), drawn here so nothing is loaded from outside. */
const line = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export function UploadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...line}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M12 17v-6M9.5 13.5 12 11l2.5 2.5" />
    </svg>
  );
}

export function DownloadIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...line}>
      <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
    </svg>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} {...line}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
