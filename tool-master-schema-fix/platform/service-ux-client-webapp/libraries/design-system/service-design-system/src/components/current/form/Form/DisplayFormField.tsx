import type React from 'react'
import {
  type ComponentSize,
  getHeightClass
} from '@/service-design-system/lib/componentSizes'
import { cn } from '@/service-design-system/lib/utils'
import { FormDisplaySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import {
  convertButtonSizeToLabelSize,
  type LabelPosition,
  PositionableLabel
} from '../../labels/PositionableLabel'
import { DisplayValue } from '../../misc/DisplayValue/DisplayValue'
import { Skeleton } from '../../misc/Skeleton/Skeleton'
import { TextField } from '../inputs/TextField/TextField'
import { FormContext, type ReadOnlyMode, useFormContext } from './FormContext'

export interface DisplayFormFieldProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Label text to display above the value */
  label?: React.ReactNode
  /** Value to display, or null/undefined for empty state */
  value?: string | string[] | null
  /** Whether to obscure the value (e.g., for passwords) */
  obscured?: boolean
  /** Custom formatter for the value */
  formatter?: (val: string | string[]) => string | undefined
  /**
   * How to render the read-only field.
   * - 'static': label as span + DisplayValue (default)
   * - 'interactive': focusable read-only TextField that looks disabled
   * Falls back to FormContext.readOnlyMode if not provided.
   */
  readOnlyMode?: ReadOnlyMode
  /** Position of the label. Only applies in 'interactive' mode and affects label placement in 'static' mode. */
  labelPosition?: LabelPosition
  /** Size of the field control. Only applies in 'interactive' mode. */
  size?: ComponentSize
  /**
   * Whether the field represents a multi-line textarea rather than a single-line input.
   * - In 'interactive' mode: renders a read-only <textarea> instead of an <input>.
   * - In 'static' mode: preserves line breaks in the displayed value.
   * - In loading mode: adjusts the skeleton to a textarea-appropriate height.
   */
  textArea?: boolean
  /** Whether the field is in a loading state. Shows a skeleton instead of the value. Falls back to FormContext.isLoading if not provided. */
  isLoading?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Displays a single form field in read-only mode with label and value.
 * Automatically handles empty states using DisplayValue component.
 * Should be used directly inside a FormRow.
 *
 * @example
 * <DisplayFormField label="Name" value={user.name} />
 *
 * @example
 * // With obscured value (password)
 * <DisplayFormField label="Password" value={password} obscured />
 *
 * @example
 * // With custom formatter
 * <DisplayFormField
 *   label="Tags"
 *   value={tags}
 *   formatter={(val) => Array.isArray(val) ? val.join(', ') : val}
 * />
 */
export const DisplayFormField = ({
  label: labelProp,
  value: valueProp,
  obscured = false,
  formatter: formatterProp,
  readOnlyMode: readOnlyModeProp,
  labelPosition = 'top-left',
  size = 'md',
  textArea = false,
  isLoading: isLoadingProp,
  className,
  testId,
  testIdKey,
  ...props
}: DisplayFormFieldProps) => {
  const context = useFormContext()
  // Resolve mode: explicit prop → FormContext → default 'static'
  const readOnlyMode = readOnlyModeProp ?? context?.readOnlyMode ?? 'static'
  // Resolve isLoading: explicit prop → FormContext
  const isLoading = isLoadingProp ?? context?.isLoading
  // When rendering a loading skeleton, use interactive (input-height) sizing
  // unless readOnlyMode is explicitly 'static' (via prop or context).
  // This ensures standalone loading controls (no FormContainer) produce
  // correctly-sized skeletons matching the editable input they replace.
  const skeletonMode: 'interactive' | 'static' =
    readOnlyModeProp === 'static' || context?.readOnlyMode === 'static'
      ? 'static'
      : 'interactive'

  const label = labelProp
  const value = valueProp
  const formatter = formatterProp

  // Build the formatted display value
  const rawDisplay = obscured ? '••••••••' : value
  const formattedValue =
    rawDisplay !== undefined && rawDisplay !== null && rawDisplay !== ''
      ? formatter
        ? formatter(rawDisplay as string | string[])
        : Array.isArray(rawDisplay)
          ? rawDisplay.join(', ')
          : String(rawDisplay)
      : undefined

  // ── Loading mode ────────────────────────────────────────────────────────
  // Renders the label + a skeleton placeholder instead of the value.
  // Skeleton height reflects what the real control would look like:
  //   - 'static' mode  →  plain-text height (h-5, a single line of text)
  //   - 'interactive' / textarea  →  matches the real control dimensions
  if (isLoading) {
    // For interactive (TextField-shaped) skeletons, match the control height.
    // For textareas in any mode, use a taller default that mirrors the textarea.
    const skeletonClassName = (() => {
      if (textArea) {
        // Textarea: fixed multi-line height regardless of mode
        return 'h-20 w-full'
      }
      if (skeletonMode === 'interactive') {
        // Single-line interactive: match TextField height for this size
        return cn(getHeightClass(size), 'w-full')
      }
      // Static (plain text): a single line of text height
      return 'h-5 w-full'
    })()

    return (
      <div
        data-testid={testId ?? FormDisplaySelectors.field.root}
        data-testid-key={
          getTestIdKey(testIdKey, { label, value, obscured }) ?? undefined
        }
        className={cn('flex flex-col gap-2', className)}
        {...props}
      >
        {label && (
          <PositionableLabel
            label={label}
            position={labelPosition}
            size={convertButtonSizeToLabelSize(size)}
            isReadOnly
            testId={FormDisplaySelectors.field.label}
            testIdKey={testIdKey}
          />
        )}
        <Skeleton
          className={skeletonClassName}
          testId={FormDisplaySelectors.field.skeleton}
          testIdKey={testIdKey}
        />
      </div>
    )
  }

  // ── Interactive mode ────────────────────────────────────────────────────
  // Renders a focusable read-only TextField that looks like a disabled field.
  // We reset FormContext so the inner TextField doesn't recursively enter
  // its own read-only short-circuit via context.
  if (readOnlyMode === 'interactive') {
    return (
      <FormContext.Provider
        value={{
          isReadOnly: false,
          readOnlyMode: undefined,
          isDisabled: false,
          isLoading: false
        }}
      >
        <TextField
          isReadOnly
          isDisabled={false}
          value={formattedValue ?? ''}
          label={label}
          hasClearButton={false}
          icon={null}
          labelPosition={labelPosition}
          size={size}
          textArea={textArea}
          testId={testId}
          testIdKey={testIdKey}
        />
      </FormContext.Provider>
    )
  }

  // ── Static mode (default) ───────────────────────────────────────────────
  // Renders a span label (via PositionableLabel isReadOnly) + DisplayValue.
  return (
    <div
      data-testid={testId ?? FormDisplaySelectors.field.root}
      data-testid-key={
        getTestIdKey(testIdKey, { label, value, obscured }) ?? undefined
      }
      className={cn('flex flex-col gap-2', className)}
      {...props}
    >
      {label && (
        <PositionableLabel
          label={label}
          position={labelPosition}
          size={convertButtonSizeToLabelSize(size)}
          isReadOnly
          testId={FormDisplaySelectors.field.label}
          testIdKey={testIdKey}
        />
      )}
      <span
        data-testid={FormDisplaySelectors.field.value}
        data-testid-key={testIdKey}
        className={cn('text-sm font-medium text-foreground', {
          'whitespace-pre-wrap': textArea
        })}
      >
        <DisplayValue value={formattedValue} testIdKey={testIdKey} />
      </span>
    </div>
  )
}

DisplayFormField.displayName = 'DisplayFormField'
