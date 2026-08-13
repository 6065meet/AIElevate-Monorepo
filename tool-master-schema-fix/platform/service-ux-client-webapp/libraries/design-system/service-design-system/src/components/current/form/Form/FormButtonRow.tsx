import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { FormDisplaySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'

export interface FormButtonRowProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * A row container for form action buttons (e.g. Cancel and Submit).
 * Items are aligned to the right (flex-end) by default so buttons appear at
 * the trailing edge of the form, which is the conventional placement for
 * form actions.
 *
 * @example
 * // Cancel + Submit
 * <FormButtonRow>
 *   <Button variant="ghost" onPress={onCancel}>Cancel</Button>
 *   <Button variant="primary" type="submit">Save</Button>
 * </FormButtonRow>
 *
 * @example
 * // With custom alignment override
 * <FormButtonRow className="justify-start">
 *   <Button variant="destructive" onPress={onDelete}>Delete</Button>
 * </FormButtonRow>
 */
export const FormButtonRow = ({
  children,
  className,
  testId,
  testIdKey,
  ...props
}: FormButtonRowProps) => {
  return (
    <div
      data-testid={testId ?? FormDisplaySelectors.buttonRow.root}
      data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
      className={cn('flex flex-wrap items-center justify-end gap-2', className)}
      {...props}
    >
      {children}
    </div>
  )
}

FormButtonRow.displayName = 'FormButtonRow'
