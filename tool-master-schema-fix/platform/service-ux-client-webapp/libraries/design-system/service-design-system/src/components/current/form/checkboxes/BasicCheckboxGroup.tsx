import * as React from 'react'
import {
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { ErrorMessage } from '@/service-design-system/components/current/form/ErrorMessage'
import { useFormContext } from '@/service-design-system/components/current/form/Form/FormContext'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import {
  type ComponentSize,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'
import { CheckboxSelectors } from '@/service-design-system/selectors/components'

// BasicCheckboxGroup Context
interface BasicCheckboxGroupContextValue {
  isDisabled?: boolean
  size?: ComponentSize
}

const BasicCheckboxGroupContext = React.createContext<
  BasicCheckboxGroupContextValue | undefined
>(undefined)

export function useBasicCheckboxGroupContext() {
  return React.useContext(BasicCheckboxGroupContext)
}

export interface BasicCheckboxGroupProps extends AriaCheckboxGroupProps {
  /** Optional label for the checkbox group. Will be rendered using PositionableLabel if provided */
  label?: React.ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Position of the label relative to the checkbox group */
  labelPosition?: LabelPosition
  /** Whether to highlight the checkbox group with border-control-highlight-border */
  isHighlighted?: boolean
  /**
   * Whether to disable all checkboxes in the group by default.
   * Individual checkboxes can still override this with their own isDisabled prop.
   */
  isDisabled?: boolean
  /** Invalid state - when true, applies error styling to the control */
  isInvalid?: boolean
  /** errorMessage - when provided, shows error validation message below the control */
  errorMessage?: React.ReactNode
  /** An optional description to show below the label and above the control */
  description?: React.ReactNode
  /** Size of the checkbox group, affects spacing and label size */
  size?: ComponentSize | string
  /** Additional class name for the component */
  className?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

export function BasicCheckboxGroup({
  label: labelProp,
  labelPosition = 'top-left',
  isHighlighted = false,
  isDisabled: isDisabledProp = false,
  isInvalid = false,
  errorMessage,
  description,
  size = 'md',
  className,
  children,
  testId,
  testIdKey,
  labelId: labelIdProp,
  labelPortalTarget,
  ...props
}: BasicCheckboxGroupProps) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled ?? false

  const normalizedSize = normalizeSize(size)
  const labelPlacement = useLabelPlacement(labelPosition)
  const generatedLabelId = React.useId()
  const labelId = labelIdProp ?? generatedLabelId

  // Function to handle label click
  const handleLabelClick = () => {
    // Focus on the first checkbox in the group
    const container = document.getElementById(`checkbox-group-${labelId}`)
    if (container) {
      const firstCheckbox = container.querySelector(
        '[role="checkbox"]'
      ) as HTMLElement
      if (firstCheckbox) {
        firstCheckbox.focus()
      }
    }
  }

  return (
    <div
      className={cn(getLabelContainerClasses(labelPosition))}
      data-testid={testId || CheckboxSelectors.group.container}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && label && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(normalizedSize)}
          labelId={labelId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}

      <div className={cn('relative flex flex-col w-full', className)}>
        <BasicCheckboxGroupContext.Provider
          value={{ isDisabled, size: normalizedSize }}
        >
          <AriaCheckboxGroup
            id={`checkbox-group-${labelId}`}
            aria-labelledby={label ? labelId : undefined}
            isDisabled={isDisabled}
            isInvalid={isInvalid}
            className={cn(
              'group flex flex-col gap-2 rounded-md',
              // Add border for highlighted and invalid states around the entire group
              {
                'border border-control-highlight-border':
                  isHighlighted && !isInvalid,
                'border border-control-error-border': isInvalid,
                'p-3': isHighlighted || isInvalid // Add padding when border is shown
              }
            )}
            {...props}
          >
            {composeRenderProps(children, children => (
              <>
                {/* Description */}
                {description && (
                  <Text
                    className="text-sm text-muted-foreground"
                    slot="description"
                    data-testid={CheckboxSelectors.group.description}
                  >
                    {description}
                  </Text>
                )}

                {/* Checkbox items */}
                <div className="flex flex-col gap-2">{children}</div>
              </>
            ))}
          </AriaCheckboxGroup>
        </BasicCheckboxGroupContext.Provider>

        {/* Error message */}
        <ErrorMessage isInvalid={isInvalid}>{errorMessage}</ErrorMessage>
      </div>

      {/* Render label for inline-after position */}
      {labelPlacement.shouldRenderAfter && label && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(normalizedSize)}
          labelId={labelId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
        />
      )}
    </div>
  )
}
