const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control leading-none font-medium no-underline transition-[scale,background-color,border-color,box-shadow] duration-150 ease-snappy active:scale-[.98] motion-reduce:transition-none';

const variants = {
  solid: 'bg-ink text-white hover:bg-ink-hover',
  // The one accent of the page, with a soft blue shadow below.
  blue: 'bg-blue font-semibold text-white shadow-[0_1px_2px_rgb(0_69_159/0.25),0_6px_16px_-8px_rgb(0_87_217/0.45)] hover:bg-blue-strong',
  // Secondary actions: paper with a hairline, never a fill that competes with the accent.
  ghost:
    'border border-line-strong bg-paper text-ink shadow-[0_1px_1px_rgb(22_23_26/0.03)] hover:border-placeholder hover:bg-bg',
} as const;

/**
 * Controls are 44px with a mouse and 48px on touch screens (the `ui-ux` gate: 44pt Apple,
 * 48dp Material). Below `lg` every screen is treated as touch.
 */
export const controlHeight = 'min-h-11 max-lg:min-h-12 pointer-coarse:min-h-12';

const sizes = {
  md: `${controlHeight} px-4 text-sm`,
  lg: `${controlHeight} px-5 text-[15px]`,
} as const;

export type ButtonVariant = keyof typeof variants;

/** Class names for the buttons of the entry screen: small radius, never a pill. */
export function buttonClass(variant: ButtonVariant, size: 'md' | 'lg' = 'md'): string {
  return `${base} ${variants[variant]} ${sizes[size]}`;
}

/**
 * Text fields stay at 16px: below that, iOS Safari zooms in on focus (phones and iPads).
 * Height is set by the caller (`controlHeight` for inputs, taller for the textarea).
 */
export const fieldClass =
  'w-full rounded-control border border-line-strong bg-paper px-3.5 py-2 text-base leading-normal text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-placeholder hover:border-placeholder focus:border-blue focus:shadow-[0_0_0_3px_var(--color-blue-bg)] focus:outline-none motion-reduce:transition-none';

/** Field labels: small, spaced capitals in grey, as in the SLabs HQ forms. */
export const labelClass = 'mb-2 block text-xs font-medium tracking-[0.08em] text-faint uppercase';

/** One step of the entry form: grouped by spacing (the form's gap), no dividers or boxes. */
export const stepClass = 'grid';
