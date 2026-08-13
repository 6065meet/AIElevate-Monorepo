import React, { type ReactNode, useId } from 'react'
import {
  Button as AriaButton,
  type ButtonProps as AriaButtonProps,
  ListBox as AriaListBox,
  type ListBoxProps as AriaListBoxProps,
  type PopoverProps as AriaPopoverProps,
  Select as AriaSelect,
  type SelectProps as AriaSelectProps,
  SelectValue as AriaSelectValue,
  type SelectValueProps as AriaSelectValueProps,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text
} from 'react-aria-components'
import {
  ClearButton,
  getClearButtonIcon
} from '@/service-design-system/components/current/buttons/ClearButton'
import { SelectionIcon } from '@/service-design-system/components/current/buttons/SelectionIcon'
import { DisplayFormField } from '@/service-design-system/components/current/form/Form/DisplayFormField'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import { FieldError, Label } from '@/service-design-system/components/ui/field'
import {
  type ComponentSize,
  getSizeClasses,
  getTrailingIconPadding,
  normalizeSize
} from '@/service-design-system/lib/componentSizes'
import { getPopoverOpenTriggerClasses } from '@/service-design-system/lib/popoverOpenControlStyles'
import { useTextFieldTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { SelectSelectors } from '@/service-design-system/selectors/components'
import { Popover } from '../../../ui/popover'
import {
  ListBoxCollection,
  ListBoxHeader,
  ListBoxItem,
  type ListBoxItemCustomProps,
  ListBoxSection
} from '../../collections/ListBox/ListBox'
import { useFormContext } from '../../form/Form/FormContext'

const Select = AriaSelect

const SelectItem = ListBoxItem

const SelectHeader = ListBoxHeader

const SelectSection = ListBoxSection

const SelectCollection = ListBoxCollection

const SelectValue = <T extends object>({
  className,
  ...props
}: AriaSelectValueProps<T>) => (
  <AriaSelectValue
    className={composeRenderProps(className, className =>
      cn(
        'line-clamp-1 data-[placeholder]:text-muted-foreground',
        /* Description */
        '[&>[slot=description]]:hidden',
        className
      )
    )}
    {...props}
  />
)

interface SelectTriggerProps extends AriaButtonProps {
  isInvalid?: boolean
  isHighlighted?: boolean
  iconAfter?: React.ReactNode
  size?: ComponentSize
}

const SelectTrigger = ({
  className,
  children,
  isInvalid,
  isHighlighted,
  iconAfter,
  size = 'md',
  ...props
}: SelectTriggerProps) => {
  return (
    <AriaButton
      data-error={isInvalid ? true : undefined}
      data-size={size}
      className={composeRenderProps(className, className =>
        cn(
          'flex w-full items-center justify-between rounded-md border text-sm font-medium whitespace-nowrap',
          'bg-control-bg border-control-border text-control-text',
          /* Size variants using centralized system */
          getSizeClasses(size),
          /* Hovered */
          'data-[hovered]:bg-control-button-hover-bg data-[hovered]:text-control-button-hover-text',
          /* Disabled */
          'data-[disabled]:cursor-not-allowed data-[disabled]:bg-control-disabled-bg data-[disabled]:text-control-disabled-text data-[disabled]:border-control-disabled-border',
          /* Focus — real CSS outline, not a Tailwind `ring` (box-shadow): inside
             transformed drawer/dialog sheets the box-shadow ring leaves stale
             "ghost line" repaint trails on Windows/Linux GPU compositing.
             `outline-none` is the base (Tailwind: `2px solid transparent`,
             supplying the solid style/width/offset) and `outline-ring` colors
             it. The themed outline overrides the UA focus outline. Keep as
             `outline-*`; do not revert to `ring-*` or bare `outline`. */
          'data-[focused]:outline-none data-[focused]:outline-2 data-[focused]:outline-offset-2 data-[focused]:outline-ring',
          'data-[focus-visible]:outline-none data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-ring',
          {
            'border-control-highlight-border': isHighlighted,
            'border-control-error-border': isInvalid
          },
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, children => (
        <>
          {children}
          {iconAfter === undefined ? <SelectionIcon size={size} /> : iconAfter}
        </>
      ))}
    </AriaButton>
  )
}

const SelectPopover = ({ className, ...props }: AriaPopoverProps) => (
  <Popover
    className={composeRenderProps(className, className =>
      cn('w-[--trigger-width]', className)
    )}
    {...props}
  />
)

const SelectListBox = <T extends object>({
  className,
  ...props
}: AriaListBoxProps<T>) => (
  <AriaListBox
    className={composeRenderProps(className, className =>
      cn(
        'max-h-[inherit] overflow-auto p-1 outline-none [clip-path:inset(0_0_0_0_round_calc(var(--radius)-2px))]',
        className
      )
    )}
    {...props}
  />
)

interface JollySelectProps<T extends object>
  extends Omit<AriaSelectProps<T>, 'children'> {
  label?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
  items?: Iterable<T>
  children: React.ReactNode | ((item: T) => React.ReactNode)
}

export {
  Select,
  SelectCollection,
  SelectHeader,
  SelectItem,
  SelectListBox,
  SelectPopover,
  SelectSection,
  SelectTrigger,
  SelectValue
}

export interface BasicSelectProps<T extends object>
  extends Omit<JollySelectProps<T>, 'label'> {
  label?: React.ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Optional id for the internal trigger button used for external label linkage (htmlFor). */
  controlId?: string
  /** Deprecated alias for controlId. */
  triggerId?: string
  triggerClassName?: string
  popoverClassName?: string
  renderTriggerLabel?: string | React.ReactNode
  /** Position of the label relative to the select control */
  labelPosition?: LabelPosition
  /** Size of the select trigger */
  size?: ComponentSize
  /** Whether to show a clear button when there is a selection. Defaults to false to better mimic a regular select. */
  isClearable?: boolean
  /** Whether the clear button should be part of the tab loop. Defaults to false. */
  isClearButtonFocusable?: boolean
  /** Aria label for the clear button. Falls back to translations context or default. */
  clearButtonAriaLabel?: string
  /** Icon for the clear button */
  clearButtonIcon?: ReactNode
  /** Whether to highlight the control with border-control-highlight-border */
  isHighlighted?: boolean
  /** Whether the select is in an invalid state */
  isInvalid?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /**
   * When the field renders in static read-only mode (isReadOnly + readOnlyMode='static' from FormContext),
   * this formatter is called with the selected key to produce the display string.
   * If omitted, the component attempts to derive the text from the children's textValue/children props.
   */
  readOnlyDisplayValue?: (
    key: string | number | null | undefined
  ) => string | undefined
  /** Whether the select is in read-only mode. Merged with FormContext. */
  isReadOnly?: boolean
  /** Whether the select is in a loading state. Shows a skeleton instead of the control. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /**
   * The currently selected value (controlled).
   * This is the preferred API. Adobe has deprecated selectedKey in favor of value/onChange.
   * Do not use both value and selectedKey at the same time.
   */
  value?: string | number | null
  /**
   * Called when the selection changes.
   * This is the preferred API. Adobe has deprecated onSelectionChange in favor of value/onChange.
   * Do not use both onChange and onSelectionChange at the same time.
   */
  onChange?: (value: string | number | null | undefined) => void
}
export function BasicSelect<T extends object>({
  label: labelProp,
  renderTriggerLabel,
  description,
  errorMessage,
  children,
  className,
  items,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledby,
  triggerClassName,
  popoverClassName,
  labelPosition = 'top-left',
  labelPortalTarget,
  size,
  isClearable = false, // to better mimic a regular select, default to false
  isClearButtonFocusable = false,
  clearButtonIcon = getClearButtonIcon(size),
  isHighlighted = false,
  isInvalid = false,
  testId,
  testIdKey,
  labelId: labelIdProp,
  controlId: controlIdProp,
  triggerId: triggerIdProp,
  value,
  onChange,
  selectedKey: deprecatedSelectedKey,
  onSelectionChange: deprecatedOnSelectionChange,
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  isLoading: isLoadingProp,
  readOnlyDisplayValue,
  ...props
}: BasicSelectProps<T>) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isLoading = isLoadingProp ?? context?.isLoading

  if (!label && !ariaLabel && !ariaLabelledby) {
    console.warn(
      'BasicSelect: You must provide either a label, aria-label, or aria-labelledby for accessibility'
    )
  }

  // Warn if both APIs are used simultaneously
  if (process.env.NODE_ENV !== 'production') {
    const hasNewAPI = value !== undefined || onChange !== undefined
    const hasDeprecatedAPI =
      deprecatedSelectedKey !== undefined ||
      deprecatedOnSelectionChange !== undefined

    if (hasNewAPI && hasDeprecatedAPI) {
      console.warn(
        'BasicSelect: Both value/onChange and selectedKey/onSelectionChange APIs are being used. ' +
          'Adobe has deprecated selectedKey/onSelectionChange in favor of value/onChange. ' +
          'Please use only value/onChange to avoid unexpected behavior.'
      )
    }
  }

  // Support both value/onChange and selectedKey/onSelectionChange APIs
  // Prefer value/onChange if provided, otherwise fall back to selectedKey/onSelectionChange
  let computedSelectedKey = value !== undefined ? value : deprecatedSelectedKey

  // Validate that the selected key exists in the items
  // If items is provided and the selected key doesn't exist in the items, set it to null
  // Note: null and undefined are treated as "no selection" and skip validation.
  // Empty string is treated as a valid selectable value if it exists in items.
  if (computedSelectedKey != null && items) {
    const itemsArray = Array.from(items)
    const keyExists = itemsArray.some((item: any) => {
      // Check if item has an id property that matches
      if (item && typeof item === 'object' && 'id' in item) {
        return item.id === computedSelectedKey
      }
      return false
    })

    if (!keyExists) {
      computedSelectedKey = null
    }
  }

  const selectedKey = computedSelectedKey
  const onSelectionChange =
    onChange !== undefined
      ? (key: AriaSelectProps<T>['selectedKey']) => {
          // Convert the Key type to our simplified type
          onChange(key as string | number | null | undefined)
        }
      : deprecatedOnSelectionChange

  // Get translations for clear button aria label
  const { translations: textFieldTranslations } = useTextFieldTranslations()
  const clearButtonAriaLabel =
    props.clearButtonAriaLabel ||
    textFieldTranslations.clearButtonAriaLabel ||
    'Clear selection'

  // Generate unique ID for the trigger button
  const uniqueId = useId()
  const triggerId =
    controlIdProp ?? triggerIdProp ?? `basic-select-trigger-${uniqueId}`
  const labelId = labelIdProp ?? `basic-select-label-${uniqueId}`
  const resolvedAriaLabelledby = ariaLabelledby || (label ? labelId : undefined)

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  // Function to handle label click
  const handleLabelClick = () => {
    const triggerElement = document.getElementById(triggerId)

    if (!(triggerElement instanceof HTMLElement)) {
      return
    }

    triggerElement.focus()
  }

  // Handler for the clear button
  const handleClearSelection = () => {
    // Clear the selection by setting selectedKey to null/undefined
    if (onSelectionChange) {
      onSelectionChange(null)
    }
  }

  // Read-only: unified short-circuit to DisplayFormField (handles both static and interactive modes)
  if (isReadOnly) {
    let displayVal: string | undefined
    if (readOnlyDisplayValue) {
      displayVal = readOnlyDisplayValue(selectedKey)
    } else if (typeof children !== 'function') {
      // Attempt to extract the display text from child ListBoxItem elements
      const extractText = (nodes: React.ReactNode): string | undefined => {
        let found: string | undefined
        React.Children.forEach(nodes, child => {
          if (found || !React.isValidElement(child)) return
          const p = child.props as {
            id?: unknown
            textValue?: string
            children?: React.ReactNode
          }
          if (String(p.id) === String(selectedKey)) {
            found =
              p.textValue ??
              (typeof p.children === 'string'
                ? p.children
                : String(selectedKey))
          }
          if (!found && p.children) {
            found = extractText(p.children as React.ReactNode)
          }
        })
        return found
      }
      displayVal =
        extractText(children as React.ReactNode) ??
        (selectedKey != null ? String(selectedKey) : undefined)
    } else {
      displayVal = selectedKey != null ? String(selectedKey) : undefined
    }
    return (
      <DisplayFormField
        readOnlyMode={context?.readOnlyMode}
        label={label}
        value={displayVal}
        labelPosition={labelPosition}
        size={size}
        testIdKey={testIdKey}
      />
    )
  }

  // Loading: short-circuit to DisplayFormField in loading state
  if (isLoading) {
    return (
      <DisplayFormField
        label={label}
        value={undefined}
        isLoading
        labelPosition={labelPosition}
        size={size}
        testIdKey={testIdKey}
      />
    )
  }

  // Determine if clear button should be shown
  // Note: Empty string is treated as a valid selection if it exists in items,
  // so we only check for null/undefined to determine if there's a selection
  // After the isReadOnly early-return above we are guaranteed !isReadOnly,
  // so clear button and Select isDisabled no longer need to check it.
  const showClearButton =
    isClearable &&
    selectedKey !== null &&
    selectedKey !== undefined &&
    !isDisabled

  return (
    <div
      data-testid={testId || SelectSelectors.container}
      data-testid-key={testIdKey}
      className={cn(getLabelContainerClasses(labelPosition))}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          testId={SelectSelectors.label}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
        />
      )}

      <Select
        {...props}
        isDisabled={isDisabled}
        className={composeRenderProps(className, className =>
          cn('group relative flex flex-col gap-2', className)
        )}
        aria-label={ariaLabel}
        aria-labelledby={resolvedAriaLabelledby}
        isInvalid={isInvalid}
        selectedKey={selectedKey}
        onSelectionChange={onSelectionChange}
      >
        {/* Only render the built-in label if not using positioned label */}
        {!labelPlacement.shouldRenderBefore &&
          !labelPlacement.shouldRenderAfter &&
          label && <Label className="cursor-default">{label}</Label>}

        <SelectTrigger
          data-testid={SelectSelectors.trigger}
          data-testid-key={testIdKey}
          id={triggerId}
          className={cn(
            getPopoverOpenTriggerClasses(),
            // Always apply padding for trailing icon (chevron or clear button)
            getTrailingIconPadding(size),
            triggerClassName
          )}
          isInvalid={isInvalid}
          isHighlighted={isHighlighted}
          size={size}
          iconAfter={
            !isDisabled ? (
              showClearButton ? (
                <SelectionIcon size={size} isInvisible />
              ) : undefined
            ) : undefined
          }
        >
          {renderTriggerLabel ? (
            <div>{renderTriggerLabel}</div>
          ) : (
            <SelectValue />
          )}
        </SelectTrigger>
        {/* Clear button that appears when there is a selection and isClearable is true */}
        {showClearButton && (
          <ClearButton
            onClear={handleClearSelection}
            size={normalizeSize(size)}
            icon={clearButtonIcon}
            tabIndex={isClearButtonFocusable ? 0 : -1}
            aria-label={clearButtonAriaLabel}
            data-testid={SelectSelectors.clearButton}
            data-testid-key={testIdKey}
          />
        )}
        {description && (
          <Text
            data-testid={SelectSelectors.description}
            className="text-sm text-muted-foreground"
            slot="description"
          >
            {description}
          </Text>
        )}
        <FieldError data-testid={SelectSelectors.errorMessage}>
          {errorMessage}
        </FieldError>
        <SelectPopover
          data-testid={SelectSelectors.popover}
          className={popoverClassName}
        >
          <SelectListBox data-testid={SelectSelectors.listbox} items={items}>
            {children}
          </SelectListBox>
        </SelectPopover>
      </Select>

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          labelId={labelId}
          label={label}
          position={labelPosition}
          labelPortalTarget={labelPortalTarget}
          testId={SelectSelectors.label}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
        />
      )}
    </div>
  )
}

export type { ListBoxItemProps as SelectItemProps } from 'react-aria-components'
export type {
  ListBoxItemCustomProps as SelectItemCustomProps,
  SelectTriggerProps
}
