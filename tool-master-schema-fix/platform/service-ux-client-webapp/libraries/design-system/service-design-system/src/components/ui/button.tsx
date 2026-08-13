import { cva, type VariantProps } from 'class-variance-authority'
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  composeRenderProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { ButtonSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

const DISABLED_TEXT_BUTTON_TEXT_CLASS =
  'data-[disabled]:text-[var(--tokens-button-primary-light-primary-disabled-text)]'

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors',
    /* Disabled */
    'data-[disabled]:pointer-events-none',
    /* Focus Visible */
    // z-10 lifts the focused control above adjacent siblings so the ring
    // isn't painted over by a neighbor's opaque background. NO `relative`
    // here: it would flip absolutely-positioned buttons (e.g. TextField's
    // tooltip button) into normal flow on focus and reflow their field.
    // z-index applies to positioned elements and flex/grid items; a static
    // block button that needs lifting adds data-[focus-visible]:relative
    // itself (see the config submenu section headers).
    'data-[focus-visible]:outline-none data-[focus-visible]:ring-2 data-[focus-visible]:ring-ring data-[focus-visible]:ring-offset-2  data-[focus-visible]:ring-offset-background data-[focus-visible]:z-10',
    /* Resets */
    'focus-visible:outline-none'
  ],
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow data-[hovered]:bg-primary-hover data-[hovered]:text-primary-hover-foreground data-[disabled]:bg-primary-disabled data-[disabled]:text-primary-disabled-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-sm data-[hovered]:bg-destructive-hover data-[hovered]:text-destructive-hover-foreground data-[disabled]:bg-destructive-disabled data-[disabled]:text-destructive-disabled-foreground',
        outline:
          'border border-input bg-transparent shadow-sm data-[hovered]:bg-outline data-[hovered]:text-accent-foreground data-[disabled]:text-outline-disabled-foreground data-[disabled]:border-outline-disabled-foreground data-[disabled]:bg-transparent',
        secondary:
          'bg-secondary text-secondary-foreground shadow-sm data-[hovered]:bg-secondary-hover data-[hovered]:text-secondary-hover-foreground data-[disabled]:bg-secondary-disabled data-[disabled]:text-secondary-disabled-foreground',
        ghost:
          `data-[hovered]:bg-accent data-[hovered]:text-accent-foreground ${DISABLED_TEXT_BUTTON_TEXT_CLASS}`,
        link: `text-primary underline-offset-4 data-[hovered]:underline ${DISABLED_TEXT_BUTTON_TEXT_CLASS}`,
        'inline-link':
          `inline-flex text-primary underline underline-offset-4 data-[disabled]:no-underline ${DISABLED_TEXT_BUTTON_TEXT_CLASS}`,
        unstyled: '',
        control:
          'border border-control-border bg-control-bg text-control-text data-[disabled]:opacity-100 data-[disabled]:bg-control-disabled-bg data-[disabled]:text-control-disabled-text data-[disabled]:border-control-disabled-border data-[readonly]:bg-control-read-only-bg  data-[readonly]:border-control-read-only-border data-[hovered]:text-control-button-hover-text data-[hovered]:bg-control-button-hover-bg'
      },
      size: {
        default: 'h-9 px-4 py-2',
        md: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-2 text-xs',
        lg: 'h-10 rounded-md px-8',
        icon: 'size-9'
      }
    },
    compoundVariants: [
      {
        variant: 'inline-link',
        class: 'h-auto p-0'
      },
      {
        // Strip size, spacing, and typography defaults — consumer owns all visuals.
        // Focus ring classes from the base are intentionally preserved for accessibility.
        variant: 'unstyled',
        class: 'h-auto p-0 font-normal whitespace-normal rounded-none'
      }
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
)

interface ButtonProps
  extends AriaButtonProps,
    VariantProps<typeof buttonVariants> {
  /**
   * Override the default data-testid selector
   */
  testId?: string
  /**
   * Set the data-testid-key attribute
   */
  testIdKey?: string
}

const Button = ({ className, variant, size, testId, testIdKey, ...props }: ButtonProps) => {
  return (
    <AriaButton
      data-testid={testId || ButtonSelectors.container}
      data-testid-key={testIdKey || getTestIdKey(props)}
      className={composeRenderProps(className, className =>
        cn(
          buttonVariants({
            variant,
            size,
            className
          }),
          // Force p-0 when variant is inline-link
          variant === 'inline-link' ? 'p-0' : ''
        )
      )}
      {...props}
    />
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
