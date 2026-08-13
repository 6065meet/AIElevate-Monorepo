import type * as React from 'react'
import {
  type CheckboxProps as AriaCheckboxProps,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { ErrorMessage } from '@/service-design-system/components/current/form/ErrorMessage'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import {
  type LabelSize,
  useLabelSizeClasses
} from '@/service-design-system/components/current/labels/PositionableLabel'
import { Skeleton } from '@/service-design-system/components/current/misc/Skeleton/Skeleton'
import {
  type ComponentSize,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'
import { CheckboxSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import { useBasicCheckboxGroupContext } from './BasicCheckboxGroup'
import { Checkbox } from './Checkbox'

type BasicCheckboxLabelPosition = 'before' | 'after'

/**
 * Converts ComponentSize to LabelSize for consistent sizing
 * ComponentSize: 'sm' | 'md' | 'lg' | 'icon'
 * LabelSize: 'sm' | 'md' | 'lg' | undefined
 */
function componentSizeToLabelSize(size: ComponentSize): LabelSize {
  switch (size) {
    case 'sm':
      return 'sm'
    case 'md':
      return 'md'
    case 'lg':
      return 'lg'
    case 'icon':
      return 'sm' // Icon size maps to small label
    default:
      return undefined
  }
}

export interface BasicCheckboxProps
  extends Omit<AriaCheckboxProps, 'children'> {
  /**
   * Label content for the checkbox. If not provided, children will be used.
   * This is an alias for children to maintain consistency with other form components.
   */
  label?: React.ReactNode
  /** Position of the label relative to the checkbox control */
  labelPosition?: BasicCheckboxLabelPosition
  /** Whether to highlight the checkbox with border-control-highlight-border */
  isHighlighted?: boolean
  /** Invalid state - when true, applies error styling to the control */
  isInvalid?: boolean
  /** errorMessage - when provided, shows error validation message below the control */
  errorMessage?: React.ReactNode
  /** An optional description to show below the label and above the control */
  description?: React.ReactNode
  /** Size of the checkbox, affects label size and spacing */
  size?: ComponentSize
  /** Additional class name for the component */
  className?: string
  /** Whether the checkbox is in a loading state. Shows a skeleton instead of the control. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /** Override the default data-testid on the container element */
  testId?: string
  /** Test ID key for testing purposes */
  testIdKey?: string
  /** Content for the checkbox (typically the text next to the checkbox) */
  children?: React.ReactNode
}

export function BasicCheckbox({
  label: labelProp,
  labelPosition = 'after',
  isHighlighted = false,
  isInvalid = false,
  errorMessage,
  description,
  size,
  className,
  children,
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  isLoading: isLoadingProp,
  testId,
  testIdKey,
  ...props
}: BasicCheckboxProps) {
  // Get context values
  const formContext = useFormContext()
  const groupContext = useBasicCheckboxGroupContext()

  // Use prop values if provided, otherwise fall back to form context, then group context, then defaults
  const label = labelProp
  const effectiveSize = size ?? groupContext?.size ?? 'md'
  const effectiveIsDisabled =
    isDisabledProp ?? formContext?.isDisabled ?? groupContext?.isDisabled
  const effectiveIsReadOnly = isReadOnlyProp ?? formContext?.isReadOnly
  const isLoading = isLoadingProp ?? formContext?.isLoading

  const normalizedSize = normalizeSize(effectiveSize)
  const labelSize = componentSizeToLabelSize(normalizedSize)
  const labelSizeClasses = useLabelSizeClasses(labelSize)

  // Use label prop as alias for children if provided, otherwise use children
  const labelContent = label ?? children

  // Loading: render a skeleton in place of the checkbox + label row
  if (isLoading) {
    const checkboxSizeClass =
      normalizedSize === 'sm'
        ? 'size-3'
        : normalizedSize === 'lg'
          ? 'size-5'
          : 'size-4'
    return (
      <div
        className="relative flex flex-col w-full"
        data-testid={testId ?? CheckboxSelectors.container}
        data-testid-key={getTestIdKey(testIdKey, {
          name: String(labelContent).toLowerCase().trim().replace(/\s+/g, '-')
        })}
      >
        <div className="flex items-center gap-2">
          <Skeleton
            className={cn(checkboxSizeClass, 'rounded-sm flex-shrink-0')}
            testIdKey={testIdKey}
          />
          {labelContent && (
            <span className={cn(labelSizeClasses, 'text-foreground')}>
              {labelContent}
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      className="relative flex flex-col w-full"
      data-testid={testId ?? CheckboxSelectors.container}
      data-testid-key={getTestIdKey(testIdKey, {
        name: String(labelContent).toLowerCase().trim().replace(/\s+/g, '-')
      })}
    >
      {/* Description */}
      {description && (
        <Text
          className="text-sm text-muted-foreground mb-2"
          slot="description"
          data-testid={CheckboxSelectors.description}
        >
          {description}
        </Text>
      )}

      {/* Checkbox container with label */}
      <div
        className={cn('flex items-start gap-2 group')}
        data-testid={CheckboxSelectors.labelContainer}
      >
        {/* Checkbox */}
        <Checkbox
          isInvalid={isInvalid}
          isDisabled={effectiveIsDisabled}
          isReadOnly={effectiveIsReadOnly}
          size={normalizedSize}
          className={composeRenderProps(className, className =>
            cn(
              {
                'border border-control-highlight-border rounded-md px-0 py-0':
                  isHighlighted && !isInvalid,
                'border border-control-error-border rounded-md p-[2px]':
                  isInvalid,
                'flex-row-reverse': labelPosition === 'before'
              },
              labelSizeClasses,
              className
            )
          )}
          {...props}
        >
          {labelContent}
        </Checkbox>
      </div>

      {/* Error message */}
      <ErrorMessage isInvalid={isInvalid}>{errorMessage}</ErrorMessage>
    </div>
  )
}
