import { Globe, Lock, Mail, Phone, Search, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import {
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
  type ValidationResult as AriaValidationResult,
  composeRenderProps,
  Text
} from 'react-aria-components'
import { ClearButton } from '@/service-design-system/components/current/buttons/ClearButton'
import { TooltipButton } from '@/service-design-system/components/current/buttons/TooltipButton/TooltipButton'
import {
  convertButtonSizeToLabelSize,
  getLabelContainerClasses,
  type LabelPosition,
  PositionableLabel,
  useLabelPlacement
} from '@/service-design-system/components/current/labels/PositionableLabel'
import {
  Input,
  TextArea
} from '@/service-design-system/components/ui/textfield'
import {
  type ComponentSize,
  getClearButtonDimensionClasses,
  getDoubleTrailingIconPadding,
  getHeightClass,
  getIconPositionClasses,
  getIconSizeClass,
  getInputSizeClasses,
  getLeadingIconPositionClasses,
  getSecondaryTrailingIconPositionClasses,
  getTextClass,
  getTrailingIconPadding
} from '@/service-design-system/lib/componentSizes'
import { COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES } from '@/service-design-system/lib/compositeControlFocus'
import { useTextFieldTranslations } from '@/service-design-system/lib/translations/DesignSystemTranslationsContext'
import { cn } from '@/service-design-system/lib/utils'
import { InputSelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import { DisplayFormField } from '../../Form/DisplayFormField'
import { type ReadOnlyMode, useFormContext } from '../../Form/FormContext'
import { FieldError, FieldGroup, Label } from '../Field'

// Dynamic clear button icon based on size - will be overridden in component
const DEFAULT_CLEAR_BUTTON_ICON = <X size={14} />

export interface TextFieldClearButtonProps {
  className?: string
  'aria-label'?: string
  'aria-hidden'?: boolean
  tabIndex?: number
  icon?: React.ReactNode | null
  /** Override the data-testid attribute on the clear button */
  'data-testid'?: string
  /** Set the data-testid-key attribute on the clear button */
  'data-testid-key'?: string
}

// Define sensible defaults for the placeholders based on field types
export const TEXTFIELD_PLACEHOLDER_DEFAULTS = {
  search: 'Search…',
  email: 'Email',
  tel: 'Phone',
  url: 'Website URL',
  password: 'Enter Password'
}

// Helper function to get the default icon based on input type
// Lucide-react icons need explicit size prop (default is 24px)
// Icon sizes: sm=14px, md=16px, lg=24px
const getDefaultIcon = (
  type: string,
  size: ComponentSize = 'md'
): React.ReactNode => {
  let iconSize: number
  switch (size) {
    case 'sm':
    case 'icon':
      iconSize = 14
      break
    case 'lg':
      iconSize = 24
      break
    default:
      iconSize = 16
      break
  }
  switch (type) {
    case 'search':
      return <Search size={iconSize} />
    case 'email':
      return <Mail size={iconSize} />
    case 'tel':
      return <Phone size={iconSize} />
    case 'url':
      return <Globe size={iconSize} />
    case 'password':
      return <Lock size={iconSize} />
    default:
      return null
  }
}

export interface TextFieldProps extends AriaTextFieldProps {
  label?: React.ReactNode
  /** Optional id for the internal label element used for external aria-labelledby linkage. */
  labelId?: string
  /** Optional portal target for rendering the label container outside its parent tree. */
  labelPortalTarget?: Element | null
  /** Optional id for the input/textarea control used for external label htmlFor linkage. */
  controlId?: string
  description?: string
  errorMessage?: string | ((validation: AriaValidationResult) => string)
  textArea?: boolean
  placeholder?: string
  controlProps?: Record<string, unknown> //properties of the input or textarea
  hasClearButton?: boolean
  clearButtonProps?: TextFieldClearButtonProps
  /** Whether to always show the clear button when there is a value. Defaults to false (shows only on hover/focus). Set to true to always show the clear button. */
  alwaysShowClearButton?: boolean
  icon?: React.ReactNode | null
  resize?: 'none' | 'both' | 'x' | 'y'
  /** Position of the label relative to the text field control */
  labelPosition?: LabelPosition
  /** Whether to highlight the control with border-control-highlight-border */
  isHighlighted?: boolean
  /** Size of the text field */
  size?: ComponentSize
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
  /** Optional content to be rendered at the end, vertically centered with the input field (e.g., action buttons) */
  itemsEnd?: React.ReactNode
  /**
   * Optional tooltip content. When set, renders an info `TooltipButton` flush
   * inside the control's right side; the tooltip only shows on hover or
   * keyboard focus of that button, not of the field itself. When the clear
   * button is also showing, it moves one slot left to sit immediately beside
   * the info button instead of colliding with it.
   */
  tooltip?: React.ReactNode
  /** Delay in ms before `tooltip` opens on hover. Defaults to 300, matching TooltipButton's convention. */
  tooltipDelay?: number
  /**
   * Accessible name for the auto-rendered info button (see `tooltip`).
   * Falls back to TooltipButton's own default: the `tooltip` content itself
   * when it's a string, otherwise undefined.
   */
  tooltipButtonAriaLabel?: string
  /** Set the data-testid-key attribute on the auto-rendered info button (see `tooltip`). */
  tooltipTestIdKey?: string
  /**
   * When the field renders in static read-only mode (isReadOnly + readOnlyMode='static' from FormContext),
   * this formatter is called with the current value to produce the display string.
   * If omitted, the raw value is shown (password fields are automatically obscured).
   */
  readOnlyDisplayValue?: (value: string) => string | undefined
  /** Whether the field is in a loading state. Shows a skeleton instead of the value. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /**
   * Override the read-only rendering mode.
   * - 'static': renders as a plain label + DisplayValue (default when in FormContext with readOnlyMode='static')
   * - 'interactive': renders as a focusable read-only input
   * Falls back to FormContext.readOnlyMode if not provided.
   */
  readOnlyMode?: ReadOnlyMode
}
export const TEXTFIELD_DEFAULTS: TextFieldProps = {
  hasClearButton: true,
  clearButtonProps: {
    icon: DEFAULT_CLEAR_BUTTON_ICON,
    className: 'text-field-control ailds-textfield-clear',
    'aria-label': 'Clear input',
    'aria-hidden': true,
    tabIndex: -1
  }
}
/**
 * Wrapper component to conditionally add flex layout when itemsEnd is provided
 */
function TextFieldWithSlot({
  children,
  itemsEnd
}: {
  children: React.ReactNode
  itemsEnd?: React.ReactNode
}) {
  if (!itemsEnd) {
    return <>{children}</>
  }

  return (
    <div className="flex items-center gap-2">
      {children}
      <div>{itemsEnd}</div>
    </div>
  )
}

export function TextField({
  label: labelProp,
  description,
  errorMessage,
  textArea,
  className,
  placeholder,
  controlProps,
  hasClearButton = true,
  clearButtonProps = TEXTFIELD_DEFAULTS.clearButtonProps,
  alwaysShowClearButton = false,
  value: controlledValue,
  onChange,
  type: inputType,
  icon,
  isDisabled: isDisabledProp,
  isReadOnly: isReadOnlyProp,
  isLoading: isLoadingProp,
  readOnlyMode: readOnlyModeProp,
  resize = 'none',
  labelPosition = 'top-left',
  isHighlighted = false,
  size = 'md',
  testId,
  testIdKey,
  labelId: labelIdProp,
  labelPortalTarget,
  controlId: controlIdProp,
  id: fieldIdProp,
  itemsEnd,
  tooltip,
  tooltipDelay = 300,
  tooltipButtonAriaLabel,
  tooltipTestIdKey,
  readOnlyDisplayValue,
  ...props
}: TextFieldProps) {
  // Get context values
  const context = useFormContext()

  // Use prop value if provided, otherwise fall back to context
  const label = labelProp
  const isDisabled = isDisabledProp ?? context?.isDisabled
  const isReadOnly = isReadOnlyProp ?? context?.isReadOnly
  const isLoading = isLoadingProp ?? context?.isLoading
  const readOnlyMode = readOnlyModeProp ?? context?.readOnlyMode

  // Get translations
  const { translations } = useTextFieldTranslations()

  const type =
    inputType ||
    (controlProps?.type as
      | 'search'
      | 'text'
      | 'url'
      | 'tel'
      | 'email'
      | 'password'
      | (string & {})) ||
    'text'

  // Get translated clear button aria-label or fall back to default
  const clearAriaLabel = translations.clearButtonAriaLabel || 'Clear input'

  // Get appropriate placeholder from translations or defaults
  const getPlaceholder = () => {
    if (placeholder) return placeholder

    switch (type) {
      case 'search':
        return (
          translations.searchPlaceholder ||
          TEXTFIELD_PLACEHOLDER_DEFAULTS.search
        )
      case 'email':
        return (
          translations.emailPlaceholder || TEXTFIELD_PLACEHOLDER_DEFAULTS.email
        )
      case 'tel':
        return translations.telPlaceholder || TEXTFIELD_PLACEHOLDER_DEFAULTS.tel
      case 'url':
        return translations.urlPlaceholder || TEXTFIELD_PLACEHOLDER_DEFAULTS.url
      case 'password':
        return (
          translations.passwordPlaceholder ||
          TEXTFIELD_PLACEHOLDER_DEFAULTS.password
        )
      default:
        return placeholder
    }
  }

  // Merge translations with provided props
  const finalClearButtonProps = {
    ...TEXTFIELD_DEFAULTS.clearButtonProps,
    'aria-label': clearAriaLabel,
    ...clearButtonProps
  }

  const {
    icon: clearButtonIcon,
    className: clearButtonClassName,
    ...clearButtonPropsRest
  } = finalClearButtonProps
  // State for uncontrolled mode
  const [internalValue, setInternalValue] = useState(props.defaultValue ?? '')

  // Reference to the containing div element for finding and focusing the input
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Generate unique IDs for accessibility
  const uniqueId = useId()
  const textFieldId = fieldIdProp || `textfield-${uniqueId}`
  const controlId = controlIdProp || `${textFieldId}-input`
  const labelId = labelIdProp || (label ? `${textFieldId}-label` : undefined)
  const resolvedAriaLabelledby =
    props['aria-labelledby'] || (label ? labelId : undefined)

  // Use the label placement hook to determine positioning
  const labelPlacement = useLabelPlacement(labelPosition)

  // Determine if we're in controlled mode
  const isControlled = controlledValue !== undefined

  // The actual value to display is either the controlled value or our internal state
  const value = isControlled ? controlledValue : internalValue

  // In read-only mode, readOnlyDisplayValue may transform what is displayed (works in both static and interactive modes)
  const effectiveDisplayValue =
    isReadOnly && readOnlyDisplayValue
      ? (readOnlyDisplayValue(String(value ?? '')) ?? value)
      : undefined

  // Update internal value when controlled value changes
  useEffect(() => {
    if (isControlled && controlledValue !== undefined) {
      setInternalValue(controlledValue)
    }
  }, [isControlled, controlledValue])

  // Function to clear the input field
  const handleClear = () => {
    if (onChange) {
      // For both controlled and uncontrolled components, call the onChange callback
      onChange('')
    }
    if (!isControlled) {
      setInternalValue('')
    }

    // Set focus back to the input element after clearing
    if (wrapperRef.current) {
      const inputElement = wrapperRef.current.querySelector('input, textarea')
      if (inputElement instanceof HTMLElement) {
        inputElement.focus()
      }
    }

    // Set focus back to the input element after clearing
    if (wrapperRef.current) {
      wrapperRef.current.focus()
    }
  }

  // Function to handle label click
  const handleLabelClick = () => {
    // Focus on the input/textarea element if label is clicked
    if (wrapperRef.current) {
      const inputElement = wrapperRef.current.querySelector('input, textarea')
      if (inputElement instanceof HTMLElement) {
        inputElement.focus()
      }
    }
  }

  // Handle changes for both controlled and uncontrolled modes
  const handleInputChange = (newValue: string) => {
    // Update internal state for uncontrolled mode
    if (!isControlled) {
      setInternalValue(newValue)
    }

    // Call the onChange prop if provided
    if (onChange) {
      onChange(newValue)
    }
  }

  // Determine which icon to display: custom icon prop, default Search icon for search type, or none
  const displayIcon = icon !== undefined ? icon : getDefaultIcon(type, size)
  const hasIcon = displayIcon !== null
  const canChangeValue = !(isDisabled || isReadOnly)
  const showClearButton = Boolean(
    hasClearButton && canChangeValue && value && value.toString().length > 0
  )
  const hasTooltipButton = tooltip !== undefined && tooltip !== null
  // Both the clear button and the auto-rendered info button can show at once
  // on the right: when they do, the clear button sits in a secondary position
  // immediately to the left of the info button instead of its own default
  // spot (which the info button now occupies).
  const showBothTrailingSlots = hasTooltipButton && showClearButton

  // Loading: short-circuit to DisplayFormField in loading state
  if (isLoading) {
    return (
      <DisplayFormField
        label={label}
        value={undefined}
        isLoading
        readOnlyMode={readOnlyMode}
        labelPosition={labelPosition}
        size={size}
        textArea={textArea}
        testId={testId}
        testIdKey={testIdKey}
      />
    )
  }

  // Static read-only: short-circuit to DisplayFormField
  if (isReadOnly && readOnlyMode === 'static') {
    const rawValue = String(value ?? internalValue ?? '')
    const displayVal = readOnlyDisplayValue
      ? readOnlyDisplayValue(rawValue)
      : rawValue
    return (
      <DisplayFormField
        label={label}
        value={displayVal}
        obscured={type === 'password'}
        labelPosition={labelPosition}
        size={size}
        textArea={textArea}
        testId={testId}
        testIdKey={testIdKey}
      />
    )
  }

  const controlClasses = cn(
    'data-[disabled]:opacity-100 bg-transparent border-none focus-visible:ring-0 data-[focused]:ring-0 data-[focused]:border-none data-[focused]:ring-offset-0 font-medium',
    'group-data-[readonly]:text-control-read-only-text',
    /* Size variants using centralized system */
    getInputSizeClasses(size, hasIcon),
    /* Additional control-specific classes */
    {
      [getTrailingIconPadding(size)]:
        !textArea &&
        (hasTooltipButton || showClearButton) &&
        !showBothTrailingSlots,
      [getDoubleTrailingIconPadding(size)]: !textArea && showBothTrailingSlots,
      'resize-none': textArea && resize === 'none',
      resize: textArea && resize === 'both',
      'resize-x': textArea && resize === 'x',
      'resize-y': textArea && resize === 'y'
    }
  )
  return (
    <div
      className={cn(getLabelContainerClasses(labelPosition))}
      data-testid={testId || InputSelectors.wrapper}
      data-testid-key={testIdKey}
    >
      {/* Render label for top positions and inline-before */}
      {labelPlacement.shouldRenderBefore && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelId={labelId}
          labelPortalTarget={labelPortalTarget}
          htmlFor={controlId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
        />
      )}

      <AriaTextField
        className={composeRenderProps(className, className =>
          cn(
            'group flex flex-col gap-2',
            {
              'email-field': type === 'email',
              'has-clear-button': showClearButton,
              'has-icon': hasIcon
            },
            className
          )
        )}
        {...props}
        id={textFieldId}
        isDisabled={isDisabled}
        isReadOnly={isReadOnly}
        value={
          effectiveDisplayValue ??
          (isControlled ? controlledValue : internalValue)
        }
        onChange={handleInputChange}
        ref={wrapperRef}
        aria-labelledby={resolvedAriaLabelledby}
        data-testid={testId || InputSelectors.container}
        data-testid-key={getTestIdKey(testIdKey, props)}
      >
        {/* Only render the built-in label if not using positioned label */}
        {!labelPlacement.shouldRenderBefore &&
          !labelPlacement.shouldRenderAfter &&
          label && <Label>{label}</Label>}

        {/* Render the input or textarea with the appropriate props */}
        <TextFieldWithSlot itemsEnd={itemsEnd}>
          <FieldGroup
            variant="ghost"
            className={cn(
              'group relative flex items-center overflow-hidden rounded-md border transition-colors',
              COMPOSITE_CONTROL_FIELD_FOCUS_RING_CLASSES,
              'border-control-border bg-control-bg text-control-text ',
              'data-[disabled]:opacity-100 data-[disabled]:bg-control-disabled-bg data-[disabled]:text-control-disabled-text data-[disabled]:border-control-disabled-border',
              'group-data-[readonly]:bg-control-read-only-bg group-data-[readonly]:border-control-read-only-border group-data-[readonly]:text-control-read-only-text group-data-[readonly]:cursor-default',
              /* Size variants using centralized system - only height and text, no padding */
              {
                [getHeightClass(size)]: true,
                [getTextClass(size)]: true
              },
              /* Field-specific size overrides */
              {
                'h-auto': textArea, // Override height for textareas
                'password-field': type === 'password' && hasClearButton,
                // Search fields bind tokens/nav/bg per the Figma SearchBar
                // component (near-black in dark mode, vs form-field surfaces)
                'bg-[var(--tokens-nav-bg)]': type === 'search',
                'border-control-error-border': props.isInvalid,
                'border-control-highlight-border': isHighlighted,
                'w-fit': textArea && (resize === 'both' || resize === 'x'),
                'flex-1': !!itemsEnd
              }
            )}
            onMouseDown={(e: React.MouseEvent<HTMLDivElement>) => {
              // set this element to active
              if (!isDisabled && !isReadOnly) {
                e.currentTarget.setAttribute('data-active', 'true')
              }
            }}
            onMouseUp={(e: React.MouseEvent<HTMLDivElement>) => {
              // unset active state
              e.currentTarget.removeAttribute('data-active')
            }}
            onMouseLeave={(e: React.MouseEvent<HTMLDivElement>) => {
              // unset active state
              e.currentTarget.removeAttribute('data-active')
            }}
          >
            {hasIcon && (
              <div
                data-testid={InputSelectors.iconBefore}
                className={cn(
                  'absolute text-muted-foreground pointer-events-none',
                  getLeadingIconPositionClasses(size)
                )}
              >
                {displayIcon}
              </div>
            )}
            {textArea ? (
              <TextArea
                placeholder={getPlaceholder()}
                className={controlClasses}
                data-testid={InputSelectors.input}
                data-testid-key={getTestIdKey(testIdKey, props)}
                data-control-type={type}
                {...controlProps}
                id={controlId}
              />
            ) : (
              <Input
                placeholder={getPlaceholder()}
                className={controlClasses}
                data-testid={InputSelectors.input}
                data-testid-key={getTestIdKey(testIdKey, props)}
                data-control-type={type}
                type={type}
                {...controlProps}
                id={controlId}
              />
            )}
            {showClearButton && (
              <ClearButton
                onClear={handleClear}
                size={size}
                showOnGroupHover={!alwaysShowClearButton}
                showOnGroupFocus={!alwaysShowClearButton}
                // When the info button (tooltip) also occupies the trailing area,
                // the clear button moves one slot left instead of sitting in its
                // own default position, which the info button now uses.
                positionClasses={
                  showBothTrailingSlots
                    ? cn(
                        getSecondaryTrailingIconPositionClasses(size),
                        getClearButtonDimensionClasses(size),
                        'p-1'
                      )
                    : undefined
                }
                className={cn(
                  'ailds-textfield-clear',
                  {
                    // Add special styling for password fields to avoid conflicts with browser extensions
                    'z-10': type === 'password'
                  },
                  // Fix alignment issue due to relative positioning for TextField component differing from other controls like BasicSelect
                  !showBothTrailingSlots && 'translate-x-[1px]',
                  clearButtonClassName
                )}
                data-testid={InputSelectors.clearButton}
                data-testid-key={testIdKey}
                {...clearButtonPropsRest}
              />
            )}
            {hasTooltipButton && (
              <TooltipButton
                tooltip={tooltip}
                aria-label={tooltipButtonAriaLabel}
                tooltipDelay={tooltipDelay}
                // size-* (not w-*/h-*) so it actually overrides TooltipButton's
                // own default size-5 via tailwind-merge — see getIconSizeClass.
                className={cn(
                  'absolute p-1',
                  getIconPositionClasses(size),
                  getIconSizeClass(size)
                )}
                testId={InputSelectors.iconAfter}
                testIdKey={tooltipTestIdKey}
              />
            )}
          </FieldGroup>
        </TextFieldWithSlot>

        {description && (
          <Text
            className="text-sm text-muted-foreground"
            slot="description"
            data-testid={InputSelectors.description}
          >
            {description}
          </Text>
        )}
        <FieldError data-testid={InputSelectors.errorMessage}>
          {errorMessage}
        </FieldError>
      </AriaTextField>

      {/* Render label for bottom positions and inline-after */}
      {labelPlacement.shouldRenderAfter && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          labelId={labelId}
          labelPortalTarget={labelPortalTarget}
          htmlFor={controlId}
          testIdKey={testIdKey}
          onLabelClick={handleLabelClick}
          size={convertButtonSizeToLabelSize(size)}
        />
      )}
    </div>
  )
}
export { Input, TextArea }
