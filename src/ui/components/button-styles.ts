const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full leading-none font-medium no-underline transition-[scale,translate,background-color,box-shadow] duration-200 ease-snappy active:scale-[.98] motion-reduce:transition-none';

const variants = {
  solid: 'bg-ink text-white hover:bg-ink-hover',
  // The one accent of the page: a little coloured depth, lifted on hover.
  blue: 'bg-blue text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(0_69_159/0.3),0_12px_24px_-12px_rgb(0_87_217/0.55)] hover:-translate-y-px hover:bg-blue-strong',
  // Secondary actions: paper with a hairline, never a fill that competes with the accent.
  ghost:
    'bg-paper text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong),0_1px_2px_rgb(22_23_26/0.05)] hover:shadow-[inset_0_0_0_1px_var(--color-faint),0_1px_2px_rgb(22_23_26/0.06)]',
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
