const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full leading-none font-medium no-underline transition-[transform,background-color] duration-150 ease-snappy active:scale-[.98] motion-reduce:transition-none';

const variants = {
  solid: 'bg-ink text-white hover:bg-ink-hover',
  blue: 'bg-blue text-white hover:bg-blue-strong',
  ghost: 'bg-transparent text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:bg-paper',
} as const;

const sizes = {
  md: 'min-h-12 px-6 text-[15px]',
  lg: 'min-h-[54px] px-[30px] text-base',
} as const;

export type ButtonVariant = keyof typeof variants;

/** Class names for the pill buttons of the B blue layout. */
export function buttonClass(variant: ButtonVariant, size: 'md' | 'lg' = 'md'): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

/**
 * Text fields stay at 16px: below that, iOS Safari zooms in on focus (phones and iPads).
 * Height is set by the caller (`min-h-12` for inputs, taller for the textarea).
 */
export const fieldClass =
  'w-full rounded-field border border-line-strong bg-paper px-3.5 py-3 text-base leading-normal text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-placeholder focus:border-blue focus:shadow-[0_0_0_4px_var(--color-blue-bg)] focus:outline-none motion-reduce:transition-none';

export const labelClass = 'mb-2.5 block text-sm font-medium text-ink';

/** One step of the entry form: separated by hairlines instead of boxes. */
export const stepClass = 'grid border-b border-line py-6';
