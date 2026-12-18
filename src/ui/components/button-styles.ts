const base =
  'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-[15px] leading-none font-semibold no-underline transition-[transform,background-color] duration-150 ease-snappy active:translate-y-px active:scale-[.98]';

const variants = {
  solid: 'bg-ink text-white hover:bg-ink-hover',
  blue: 'bg-blue text-white hover:bg-blue-strong',
  ghost: 'bg-transparent text-ink shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:bg-paper',
} as const;

export type ButtonVariant = keyof typeof variants;

/** Class names for the pill buttons of the B blue layout. */
export function buttonClass(variant: ButtonVariant, size: 'md' | 'lg' = 'md'): string {
  const sizeClass = size === 'lg' ? 'min-h-14 px-[30px] text-base' : '';
  return `${base} ${variants[variant]} ${sizeClass}`.trim();
}

/** Text fields stay at 16px: below that, iOS Safari zooms in on focus (phones and iPads). */
export const fieldClass =
  'w-full min-h-12 rounded-field border-[1.5px] border-line bg-paper px-3.5 py-3 text-base leading-normal text-ink placeholder:text-faint focus:border-blue focus:outline-none';

export const labelClass = 'mb-2 block text-sm font-semibold';
