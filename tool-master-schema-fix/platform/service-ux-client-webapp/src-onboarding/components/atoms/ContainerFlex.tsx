import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'

/**
 * Variant-driven flex container styles.
 */
const containerFlexVariants = cva('flex', {
  variants: {
    direction: {
      row: 'flex-row',
      col: 'flex-col',
      rowReverse: 'flex-row-reverse',
      colReverse: 'flex-col-reverse'
    },
    wrap: {
      nowrap: 'flex-nowrap',
      wrap: 'flex-wrap',
      wrapReverse: 'flex-wrap-reverse'
    },
    justify: {
      start: 'justify-start',
      end: 'justify-end',
      center: 'justify-center',
      between: 'justify-between',
      around: 'justify-around',
      evenly: 'justify-evenly'
    },
    align: {
      start: 'items-start',
      end: 'items-end',
      center: 'items-center',
      baseline: 'items-baseline',
      stretch: 'items-stretch'
    },
    alignContent: {
      start: 'content-start',
      end: 'content-end',
      center: 'content-center',
      between: 'content-between',
      around: 'content-around',
      evenly: 'content-evenly',
      stretch: 'content-stretch'
    },
    gap: {
      none: 'gap-0',
      xs: 'gap-1',
      sm: 'gap-2',
      md: 'gap-4',
      lg: 'gap-6',
      xl: 'gap-8'
    },
    grow: {
      0: 'grow-0',
      1: 'grow'
    },
    shrink: {
      0: 'shrink-0',
      1: 'shrink'
    },
    width: {
      auto: 'w-auto',
      full: 'w-full'
    },
    height: {
      auto: 'h-auto',
      full: 'h-full'
    }
  },
  defaultVariants: {
    direction: 'row',
    wrap: 'nowrap',
    justify: 'start',
    align: 'stretch',
    gap: 'none',
    grow: 0,
    shrink: 1,
    width: 'auto',
    height: 'auto'
  }
})

/**
 * Props for the ContainerFlex component.
 */
export interface ContainerFlexProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof containerFlexVariants> {
  debug?: boolean
}

/**
 * Generic flex container with cva-controlled Tailwind variants.
 */
export function ContainerFlex(props: ContainerFlexProps): React.ReactElement {
  const {
    direction,
    wrap,
    justify,
    align,
    alignContent,
    gap,
    grow,
    shrink,
    width,
    height,
    debug,
    className,
    ...restProps
  } = props

  const debugClassName = debug ? 'debug' : undefined
  const mergedClassName = [className, debugClassName].filter(Boolean).join(' ')

  return (
    <div
      className={containerFlexVariants({
        direction,
        wrap,
        justify,
        align,
        alignContent,
        gap,
        grow,
        shrink,
        width,
        height,
        className: mergedClassName
      })}
      {...restProps}
    />
  )
}
