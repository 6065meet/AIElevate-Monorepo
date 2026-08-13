import type { ReactNode } from 'react'
import { DisplayValue, Paragraph } from '@/service-design-system'

const FIELD_WRAPPER_CLASS = 'flex flex-col gap-1'
const FULL_WIDTH_CONTAINER_CLASS = 'py-3 border-b border-token-base-border'
const TWO_COLUMN_ROW_CLASS =
  'grid grid-cols-2 gap-4 py-3 border-b border-token-base-border last:border-0'

export type FieldValue = string | number | null | undefined

interface FieldProps {
  label: string
  value: FieldValue
  formatter?: (val: string | number) => string
  testIdKey?: string
  /**
   * Custom render function for the value (e.g., for icons, badges, etc.)
   * If provided, value and formatter are ignored
   */
  renderValue?: () => ReactNode
}

/**
 * Renders a single field with label and value
 */
export function Field({
  label,
  value,
  formatter,
  testIdKey,
  renderValue
}: FieldProps) {
  // If custom render is provided, use it
  if (renderValue) {
    return (
      <div className={FIELD_WRAPPER_CLASS} data-testid={testIdKey}>
        <Paragraph tone="muted" variant="caption">
          {label}
        </Paragraph>
        <div className="font-medium text-token-base-text">{renderValue()}</div>
      </div>
    )
  }

  // Always attempt to format if formatter is provided and value is not null/undefined
  // This ensures '0' or empty strings are handled correctly by the formatter
  const formattedValue =
    value !== undefined && value !== null && value !== ''
      ? formatter
        ? formatter(value)
        : String(value)
      : undefined

  return (
    <div className={FIELD_WRAPPER_CLASS} data-testid={testIdKey}>
      <Paragraph tone="muted" variant="caption">
        {label}
      </Paragraph>
      <Paragraph tone="foreground" weight="medium" variant="caption">
        <DisplayValue value={formattedValue} />
      </Paragraph>
    </div>
  )
}

interface FieldRowProps {
  label1: string
  value1: FieldValue
  label2: string
  value2: FieldValue
  formatter?: (val: string | number) => string
  formatter1?: (val: string | number) => string
  formatter2?: (val: string | number) => string
  testIdKey1?: string
  testIdKey2?: string
}

/**
 * Renders two fields side-by-side in a grid layout
 * Can use either a single formatter for both fields, or separate formatters per field
 */
export function FieldRow({
  label1,
  value1,
  label2,
  value2,
  formatter,
  formatter1,
  formatter2,
  testIdKey1,
  testIdKey2
}: FieldRowProps) {
  return (
    <div className={TWO_COLUMN_ROW_CLASS}>
      <Field
        label={label1}
        value={value1}
        formatter={formatter1 ?? formatter}
        testIdKey={testIdKey1}
      />
      <Field
        label={label2}
        value={value2}
        formatter={formatter2 ?? formatter}
        testIdKey={testIdKey2}
      />
    </div>
  )
}

interface FullWidthFieldProps {
  label: string
  value: FieldValue
  formatter?: (val: string | number) => string
  testIdKey?: string
  /**
   * Custom render function for the value (e.g., for icons, badges, etc.)
   * If provided, value and formatter are ignored
   */
  renderValue?: () => ReactNode
}

/**
 * Renders a full-width field with label and value
 */
export function FullWidthField({
  label,
  value,
  formatter,
  testIdKey,
  renderValue
}: FullWidthFieldProps) {
  return (
    <div className={FULL_WIDTH_CONTAINER_CLASS}>
      <Field
        label={label}
        value={value}
        formatter={formatter}
        testIdKey={testIdKey}
        renderValue={renderValue}
      />
    </div>
  )
}
