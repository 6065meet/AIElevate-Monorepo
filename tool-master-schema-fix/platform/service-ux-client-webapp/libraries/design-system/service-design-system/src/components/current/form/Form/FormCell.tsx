import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

/**
 * How many grid columns this cell spans, or "full" to span the entire row.
 * Only meaningful when the parent `FormRow` has an explicit `columns` prop.
 */
export type FormCellColSpan = 1 | 2 | 3 | 4 | 5 | 6 | 'full'

/**
 * Which grid column this cell starts at.
 * Useful for leaving intentional gaps or pinning a cell to a specific position.
 * Only meaningful when the parent `FormRow` has an explicit `columns` prop.
 */
export type FormCellColStart = 1 | 2 | 3 | 4 | 5 | 6

export interface FormCellProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  /**
   * Number of grid columns this cell should span, or "full" to stretch across
   * the entire row. Requires the parent `FormRow` to have an explicit `columns`
   * prop for the span to have any effect.
   *
   * @default 1
   *
   * @example
   * // Description spans 2 of 3 columns
   * <FormRow columns={3}>
   *   <FormCell colSpan={2}><TextField label="Description" /></FormCell>
   *   <FormCell><TextField label="Code" /></FormCell>
   * </FormRow>
   *
   * @example
   * // Full-width notes field
   * <FormRow columns={2}>
   *   <TextField label="First" />
   *   <TextField label="Last" />
   *   <FormCell colSpan="full"><TextField label="Notes" /></FormCell>
   * </FormRow>
   */
  colSpan?: FormCellColSpan
  /**
   * Explicit grid column start position (1-based).
   * Use to leave a gap before this cell or pin it to a specific column.
   *
   * @example
   * // Button pinned to the 3rd column
   * <FormRow columns={3}>
   *   <TextField label="Name" />
   *   <FormCell colStart={3}><Button>Lookup</Button></FormCell>
   * </FormRow>
   */
  colStart?: FormCellColStart
  /**
   * Explicit width override for edge-case fixed-size fields.
   * Accepts any valid CSS width value (px, rem, %, etc.).
   * When set, the cell renders as a flex item with `flex: none` and the
   * specified width, stepping outside the grid flow for that column.
   *
   * Prefer `colSpan` for proportional sizing. Use `width` only when you
   * need a precise measurement that no grid fraction can describe.
   *
   * @example
   * <FormRow columns={3}>
   *   <FormCell width="200px"><TextField label="Short code" /></FormCell>
   *   <FormCell colSpan={2}><TextField label="Description" /></FormCell>
   * </FormRow>
   */
  width?: string
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

const COL_SPAN_CLASS: Record<FormCellColSpan, string> = {
  1: 'col-span-1',
  2: 'col-span-2',
  3: 'col-span-3',
  4: 'col-span-4',
  5: 'col-span-5',
  6: 'col-span-6',
  full: 'col-span-full'
}

const COL_START_CLASS: Record<FormCellColStart, string> = {
  1: 'col-start-1',
  2: 'col-start-2',
  3: 'col-start-3',
  4: 'col-start-4',
  5: 'col-start-5',
  6: 'col-start-6'
}

/**
 * A grid cell wrapper for use inside `FormRow`.
 *
 * Use `colSpan` to make a field occupy more than one grid column,
 * `colStart` to pin it to a specific position, or `width` for a
 * fixed pixel/rem/% size when proportional columns aren't sufficient.
 *
 * All three props require the parent `FormRow` to have an explicit
 * `columns` prop. In the default `auto-fit` row, `FormCell` is still
 * valid as a semantic wrapper but the span/start/width props have no
 * additional effect.
 *
 * @example
 * // 3-col row: description takes 2 cols, code takes 1
 * <FormRow columns={3}>
 *   <FormCell colSpan={2}>
 *     <TextField label="Description" />
 *   </FormCell>
 *   <FormCell>
 *     <TextField label="Code" />
 *   </FormCell>
 * </FormRow>
 *
 * @example
 * // Fixed-width field alongside a fluid field
 * <FormRow columns={3}>
 *   <FormCell width="120px">
 *     <TextField label="ZIP" />
 *   </FormCell>
 *   <FormCell colSpan={2}>
 *     <TextField label="City" />
 *   </FormCell>
 * </FormRow>
 */
export const FormCell = ({
  children,
  className,
  colSpan,
  colStart,
  width,
  testId,
  testIdKey,
  style,
  ...props
}: FormCellProps) => {
  const hasExplicitWidth = width !== undefined

  return (
    <div
      data-testid={testId}
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      className={cn(
        // When a fixed width is provided, step out of grid flow so the
        // width is respected without fighting grid-column sizing.
        hasExplicitWidth ? 'flex-none' : undefined,
        colSpan !== undefined ? COL_SPAN_CLASS[colSpan] : undefined,
        colStart !== undefined ? COL_START_CLASS[colStart] : undefined,
        className
      )}
      style={hasExplicitWidth ? { width, ...style } : style}
      {...props}
    >
      {children}
    </div>
  )
}

FormCell.displayName = 'FormCell'
