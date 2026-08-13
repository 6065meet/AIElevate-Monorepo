import { Check, Minus } from 'lucide-react'
import {
  Checkbox as AriaCheckbox,
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
  type CheckboxProps as AriaCheckboxProps,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text
} from 'react-aria-components'
import type { ComponentSize } from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'
import { CheckboxSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import { FieldError, Label, labelVariants } from './field'

const CheckboxGroup = AriaCheckboxGroup

interface CheckboxProps extends AriaCheckboxProps {
  size?: ComponentSize
}

const Checkbox = ({
  className,
  children,
  size = 'md',
  ...props
}: CheckboxProps) => {
  // Generate size-based classes for checkbox and icons
  const checkboxSizeClass = (() => {
    switch (size) {
      case 'sm':
        return 'size-3'
      case 'md':
        return 'size-4'
      case 'lg':
        return 'size-5'
      case 'icon':
        return 'size-4'
      default:
        return 'size-4'
    }
  })()

  const iconSizeClass = (() => {
    switch (size) {
      case 'sm':
        return 'size-3'
      case 'md':
        return 'size-4'
      case 'lg':
        return 'size-5'
      case 'icon':
        return 'size-4'
      default:
        return 'size-4'
    }
  })()

  return (
    <AriaCheckbox
      data-testid={CheckboxSelectors.input}
      data-testid-key={getTestIdKey(props)}
      className={composeRenderProps(className, className =>
        cn(
          'group/checkbox flex items-center gap-x-2',
          /* Disabled */
          'data-[disabled]:cursor-not-allowed',
          labelVariants,
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children, renderProps) => (
        <>
          <div
            className={cn(
              'flex shrink-0 items-center justify-center rounded-sm border border-primary text-current ring-offset-background',
              checkboxSizeClass,
              /* Focus Visible */
              'group-data-[focus-visible]/checkbox:outline-none group-data-[focus-visible]/checkbox:ring-2 group-data-[focus-visible]/checkbox:ring-ring group-data-[focus-visible]/checkbox:ring-offset-2',
              /* Selected */
              'group-data-[indeterminate]/checkbox:bg-primary group-data-[selected]/checkbox:bg-primary group-data-[indeterminate]/checkbox:text-primary-foreground  group-data-[selected]/checkbox:text-primary-foreground',
              /* Disabled — identical grey fill for both checked and unchecked; dark check icon */
              'group-data-[disabled]/checkbox:cursor-not-allowed group-data-[disabled]/checkbox:border-muted-foreground/40 group-data-[disabled]/checkbox:bg-muted-foreground/30 group-data-[disabled]/checkbox:group-data-[selected]/checkbox:bg-muted-foreground/30 group-data-[disabled]/checkbox:group-data-[selected]/checkbox:text-foreground',
              /* Read-only — same grey treatment as disabled */
              'group-data-[readonly]/checkbox:cursor-default group-data-[readonly]/checkbox:border-muted-foreground/40 group-data-[readonly]/checkbox:bg-muted-foreground/30 group-data-[readonly]/checkbox:group-data-[selected]/checkbox:bg-muted-foreground/30 group-data-[readonly]/checkbox:group-data-[selected]/checkbox:text-foreground',
              /* Invalid */
              'group-data-[invalid]/checkbox:border-destructive group-data-[invalid]/checkbox:group-data-[selected]/checkbox:bg-destructive group-data-[invalid]/checkbox:group-data-[selected]/checkbox:text-destructive-foreground',
              /* Resets */
              'focus:outline-none focus-visible:outline-none'
            )}
          >
            {renderProps.isIndeterminate ? (
              <Minus className={iconSizeClass} />
            ) : renderProps.isSelected ? (
              <Check className={iconSizeClass} />
            ) : null}
          </div>
          {children && (
            <span data-testid={CheckboxSelectors.label}>{children}</span>
          )}
        </>
      ))}
    </AriaCheckbox>
  )
}

interface JollyCheckboxGroupProps extends AriaCheckboxGroupProps {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
}

function JollyCheckboxGroup({
  label,
  description,
  errorMessage,
  className,
  children,
  ...props
}: JollyCheckboxGroupProps) {
  return (
    <CheckboxGroup
      data-testid={CheckboxSelectors.group.container}
      className={composeRenderProps(className, className =>
        cn('group flex flex-col gap-2', className)
      )}
      {...props}
    >
      {composeRenderProps(children, children => (
        <>
          <Label data-testid={CheckboxSelectors.group.label}>{label}</Label>
          {children}
          {description && (
            <Text
              className="text-sm text-muted-foreground"
              slot="description"
              data-testid={CheckboxSelectors.group.description}
            >
              {description}
            </Text>
          )}
          <FieldError data-testid={CheckboxSelectors.group.errorMessage}>
            {errorMessage}
          </FieldError>
        </>
      ))}
    </CheckboxGroup>
  )
}

export { Checkbox, CheckboxGroup, JollyCheckboxGroup }
export type { CheckboxProps, JollyCheckboxGroupProps }
