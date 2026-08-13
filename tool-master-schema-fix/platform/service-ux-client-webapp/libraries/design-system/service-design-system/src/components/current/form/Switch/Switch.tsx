import { useId } from 'react'
import {
  Switch as AriaSwitch,
  type SwitchProps as AriaSwitchProps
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
import { Skeleton } from '@/service-design-system/components/current/misc/Skeleton/Skeleton'
import { FormDescription } from '@/service-design-system/components/ui/field'
import type { ComponentSize } from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'
import { SwitchSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import './Switch.css'

// Size-specific classes for the switch track and thumb
const getSwitchSizeClasses = (size: ComponentSize = 'md') => {
  const sizeMap = {
    sm: {
      track: 'h-5 w-9',
      thumb: 'size-4',
      thumbTranslate: 'translate-x-0 group-data-[selected]:translate-x-4'
    },
    md: {
      track: 'h-6 w-11',
      thumb: 'size-5',
      thumbTranslate: 'translate-x-0 group-data-[selected]:translate-x-5'
    },
    lg: {
      track: 'h-7 w-14',
      thumb: 'size-6',
      thumbTranslate: 'translate-x-0 group-data-[selected]:translate-x-7'
    },
    icon: {
      track: 'h-6 w-11', // Same as md for icon size
      thumb: 'size-5',
      thumbTranslate: 'translate-x-0 group-data-[selected]:translate-x-5'
    }
  }
  return sizeMap[size]
}

export interface SwitchProps extends AriaSwitchProps {
  className?: string
  /** Label for the switch. Will be positioned based on labelPosition */
  label?: React.ReactNode | string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Position of the label relative to the switch control */
  labelPosition?: LabelPosition
  /** Size of the switch control (affects both the switch and label sizing) */
  size?: ComponentSize
  description?: string
  errorMessage?: React.ReactNode
  isHighlighted?: boolean
  isInvalid?: boolean
  /** Whether the switch is in a loading state. Shows a skeleton instead of the control. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional id for the switch control used for external label htmlFor linkage. */
  controlId?: string
}
export function Switch({
  className,
  label: labelProp,
  labelPortalTarget,
  labelPosition = 'inline-after',
  size = 'md',
  description,
  errorMessage,
  isHighlighted = false,
  isInvalid = false,
  isLoading: isLoadingProp,
  testId,
  testIdKey,
  labelId: labelIdProp,
  controlId: controlIdProp,
  id: switchIdProp,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  ...props
}: SwitchProps) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isLoading = isLoadingProp ?? context?.isLoading

  // Generate unique IDs for accessibility
  const uniqueId = useId()
  const switchId = controlIdProp ?? switchIdProp ?? `switch-${uniqueId}`
  const labelId = labelIdProp ?? `switch-label-${uniqueId}`
  const resolvedAriaLabelledby = ariaLabelledby || (label ? labelId : undefined)

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  // Loading: render label + skeleton in place of the switch track
  if (isLoading) {
    const sizeClasses = getSwitchSizeClasses(size)
    return (
      <div
        className={cn(getLabelContainerClasses(labelPosition))}
        data-testid={testId || SwitchSelectors.container}
      >
        {labelPlacement.shouldRenderBefore && label && (
          <PositionableLabel
            labelId={labelId}
            label={label}
            position={labelPosition}
            labelPortalTarget={labelPortalTarget}
            size={convertButtonSizeToLabelSize(size)}
            testIdKey={testIdKey}
          />
        )}
        <Skeleton
          className={cn(sizeClasses.track, 'rounded-full')}
          testIdKey={testIdKey}
        />
        {labelPlacement.shouldRenderAfter && label && (
          <PositionableLabel
            labelId={labelId}
            label={label}
            position={labelPosition}
            labelPortalTarget={labelPortalTarget}
            size={convertButtonSizeToLabelSize(size)}
            testIdKey={testIdKey}
          />
        )}
      </div>
    )
  }

  const switchClassName = cn(
    'group flex flex-col gap-2',
    {
      'data-[invalid]:text-destructive': isInvalid
    },
    className
  )

  return (
    <div
      className={cn(getLabelContainerClasses(labelPosition))}
      data-testid={testId || SwitchSelectors.container}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          size={convertButtonSizeToLabelSize(size)}
          testIdKey={testIdKey}
          htmlFor={switchId}
        />
      )}

      <div className={switchClassName}>
        <div className="flex items-center gap-2 ailevate-switch">
          <AriaSwitch
            data-testid={SwitchSelectors.input}
            data-testid-key={getTestIdKey(testIdKey, props)}
            id={switchId}
            aria-label={ariaLabel}
            aria-labelledby={resolvedAriaLabelledby}
            isDisabled={isDisabled}
            isReadOnly={isReadOnly}
            {...props}
            className={cn(
              'group inline-flex items-center gap-2 text-sm font-medium leading-none data-[disabled]:cursor-not-allowed'
            )}
          >
            {(() => {
              const sizeClasses = getSwitchSizeClasses(size)
              return (
                <div
                  className={cn(
                    'peer inline-flex shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors',
                    sizeClasses.track,
                    /* Focus Visible */
                    'group-data-[focus-visible]:outline-none group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-ring group-data-[focus-visible]:ring-offset-2 group-data-[focus-visible]:ring-offset-background',
                    /* Disabled */
                    'group-data-[disabled]:cursor-not-allowed',
                    /* Readonly — prevent the thumb translate so the track appears in a fixed grey state */
                    'group-data-[readonly]:opacity-100',
                    /* Selected */
                    'bg-input group-data-[selected]:bg-primary',
                    /* Invalid */
                    {
                      'border-control-error-border': isInvalid,
                      'border-control-highlight-border': isHighlighted
                    },
                    /* Readonly */
                    'group-data-[readonly]:cursor-default',
                    /* Resets */
                    'focus-visible:outline-none'
                  )}
                >
                  <div
                    data-testid={SwitchSelectors.thumb}
                    className={cn(
                      'pointer-events-none block rounded-full bg-background shadow-lg ring-0 transition-transform',
                      sizeClasses.thumb,
                      sizeClasses.thumbTranslate
                    )}
                  />
                </div>
              )
            })()}
          </AriaSwitch>
          {/* Render inline-after label inside the switch container */}
          {labelPlacement.shouldRenderAfter &&
            labelPosition === 'inline-after' && (
              <PositionableLabel
                labelId={labelId}
                label={label}
                position={labelPosition}
                labelPortalTarget={labelPortalTarget}
                testIdKey={testIdKey}
                htmlFor={switchId}
                size={convertButtonSizeToLabelSize(size)}
              />
            )}
        </div>
        {description && (
          <FormDescription
            className="text-sm text-muted-foreground"
            data-testid={SwitchSelectors.description}
          >
            {description}
          </FormDescription>
        )}
        <ErrorMessage isInvalid={isInvalid}>{errorMessage}</ErrorMessage>
      </div>

      {/* Render label for bottom positions and inline-after (when not inline) */}
      {labelPlacement.shouldRenderAfter && labelPosition !== 'inline-after' && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          testIdKey={testIdKey}
          htmlFor={switchId}
          size={convertButtonSizeToLabelSize(size)}
        />
      )}
    </div>
  )
}
