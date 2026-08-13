import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { FormDisplaySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

/** Number of explicit grid columns in a FormRow (1–6). */
export type FormRowColumns = 1 | 2 | 3 | 4 | 5 | 6

export interface FormRowProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  /**
   * Fix the number of grid columns instead of using auto-fit.
   * Required when you want children to span multiple columns via `FormCell`.
   * Without this prop the row uses `grid-cols-[repeat(auto-fit,minmax(0,1fr))]`
   * which distributes children equally regardless of count.
   *
   * @example
   * // 3-col grid: description spans 2, code spans 1
   * <FormRow columns={3}>
   *   <FormCell colSpan={2}><TextField label="Description" /></FormCell>
   *   <FormCell><TextField label="Code" /></FormCell>
   * </FormRow>
   */
  columns?: FormRowColumns
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * A row container for form field displays.
 * Can contain any number of form controls or other content.
 * By default children are distributed equally across the row via `auto-fit`.
 * Use the `columns` prop to fix the grid size and enable `FormCell` span control.
 *
 * @example
 * // Single field
 * <FormRow>
 *   <DisplayFormField label="Name" value={name} />
 * </FormRow>
 *
 * @example
 * // Two fields side by side (equal width — no FormCell needed)
 * <FormRow>
 *   <TextField label="First Name" />
 *   <TextField label="Last Name" />
 * </FormRow>
 *
 * @example
 * // 3-col grid: description spans 2 columns, code spans 1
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
 * // Full-width notes field in a 2-col row
 * <FormRow columns={2}>
 *   <TextField label="First Name" />
 *   <TextField label="Last Name" />
 *   <FormCell colSpan="full">
 *     <TextField label="Notes" />
 *   </FormCell>
 * </FormRow>
 *
 * @example
 * // Custom content
 * <FormRow>
 *   <div>Custom content here</div>
 * </FormRow>
 */

const COLS_CLASS: Record<FormRowColumns, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6'
}

export const FormRow = ({
  children,
  className,
  columns,
  testId,
  testIdKey,
  ...props
}: FormRowProps) => {
  return (
    <div
      data-testid={testId ?? FormDisplaySelectors.row.root}
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      className={cn(
        'grid gap-4',
        columns
          ? COLS_CLASS[columns]
          : 'grid-cols-[repeat(auto-fit,minmax(0,1fr))]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

FormRow.displayName = 'FormRow'
