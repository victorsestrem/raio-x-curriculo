interface IconProps {
  readonly className?: string;
}

export function LogoMark({ className }: IconProps) {
  return (
    <svg viewBox="0 0 30 30" aria-hidden="true" className={className}>
      <rect width="30" height="30" rx="8" fill="#17181A" />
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
