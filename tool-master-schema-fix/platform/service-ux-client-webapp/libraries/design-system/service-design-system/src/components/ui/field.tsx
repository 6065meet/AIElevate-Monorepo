import { cva, type VariantProps } from 'class-variance-authority'
import type { Ref } from 'react'
import {
  FieldError as AriaFieldError,
  type FieldErrorProps as AriaFieldErrorProps,
  Group as AriaGroup,
  type GroupProps as AriaGroupProps,
  Label as AriaLabel,
  type LabelProps as AriaLabelProps,
  Text as AriaText,
  type TextProps as AriaTextProps,
  composeRenderProps
} from 'react-aria-components'
import { cn } from '@/service-design-system/lib/utils'
import { FieldSelectors } from '@/service-design-system/selectors/components'

const labelVariants = cva([
  'text-sm font-medium leading-none text-label',
  /* Disabled */
  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-70'
])

const Label = ({ className, ...props }: AriaLabelProps) => (
  <AriaLabel
    data-testid={FieldSelectors.label}
    className={cn(labelVariants(), className)}
    {...props}
  />
)

function FormDescription({ className, ...props }: AriaTextProps) {
  return (
    <AriaText
      data-testid={FieldSelectors.description}
      className={cn('text-[0.8rem] text-muted-foreground', className)}
      {...props}
      slot="description"
    />
  )
}

function FieldError({ className, ...props }: AriaFieldErrorProps) {
  return (
    <AriaFieldError
      data-testid={FieldSelectors.error}
      className={cn('text-[0.8rem] font-medium text-destructive', className)}
      {...props}
    />
  )
}

const fieldGroupVariants = cva('', {
  variants: {
    variant: {
      default: [
        'relative flex h-9 w-full items-center overflow-hidden rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors',
        /* Focus Within */
        'data-[focus-within]:outline-none data-[focus-within]:ring-1 data-[focus-within]:ring-ring',
        /* Disabled */
        'data-[disabled]:opacity-50'
      ],
      ghost: ''
    }
  },
  defaultVariants: {
    variant: 'default'
  }
})

interface GroupProps
  extends AriaGroupProps,
    VariantProps<typeof fieldGroupVariants> {}

function FieldGroup({
  className,
  variant,
  ref,
  ...props
}: GroupProps & { ref?: Ref<HTMLDivElement> }) {
  return (
    <AriaGroup
      ref={ref}
      data-testid={FieldSelectors.group}
      className={composeRenderProps(className, className =>
        cn(fieldGroupVariants({ variant }), className)
      )}
      {...props}
    />
  )
}

export {
  Label,
  labelVariants,
  FieldGroup,
  fieldGroupVariants,
  FieldError,
  FormDescription
}
