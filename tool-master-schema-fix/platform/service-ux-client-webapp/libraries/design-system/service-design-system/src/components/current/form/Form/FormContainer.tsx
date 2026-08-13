import type React from 'react'
import { cn } from '@/service-design-system/lib/utils'
import { FormDisplaySelectors } from '@/service-design-system/selectors/components'
import { getTestIdKey } from '@/service-design-system/selectors/helpers/getTestIdKey'
import {
  FormContext,
  type FormContextValue,
  type ReadOnlyMode
} from './FormContext'

export interface FormContainerProps
  extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  /** Whether all form controls should be in read-only mode by default */
  isReadOnly?: boolean
  /** How to display controls when in read-only mode ('interactive' or 'static') */
  readOnlyMode?: ReadOnlyMode
  /** Whether all form controls should show loading state by default */
  isLoading?: boolean
  /** Whether all form fields should be disabled by default */
  isDisabled?: boolean
  /** Override the default data-testid selector */
  testId?: string
  /** Set the data-testid-key attribute */
  testIdKey?: string
}

/**
 * Container for form field displays.
 * Provides consistent spacing and layout for FormRow components.
 * Can provide readOnly and isLoading state to all nested FormControl components via context.
 *
 * @example
 * <FormContainer>
 *   <FormRow>
 *     <DisplayFormField label="Name" value={name} isLoading={loading} />
 *   </FormRow>
 *   <FormRow>
 *     <DisplayFormField label="Email" value={email} isLoading={loading} />
 *     <DisplayFormField label="Phone" value={phone} isLoading={loading} />
 *   </FormRow>
 * </FormContainer>
 *
 * @example
 * // With form-level state
 * <FormContainer isReadOnly={isReadOnly} isLoading={loading}>
 *   <FormRow>
 *     <FormControl label="Name" value={name} renderEdit={() => <TextField onChange={setName} />} />
 *   </FormRow>
 * </FormContainer>
 */
export const FormContainer = ({
  children,
  className,
  isReadOnly,
  readOnlyMode,
  isLoading,
  isDisabled,
  testId,
  testIdKey,
  ...props
}: FormContainerProps) => {
  const contextValue: FormContextValue = {
    isReadOnly,
    // Default to 'static' when isReadOnly is true and no explicit mode provided
    readOnlyMode: readOnlyMode ?? (isReadOnly ? 'static' : undefined),
    isLoading,
    isDisabled
  }

  return (
    <FormContext.Provider value={contextValue}>
      <div
        data-testid={testId ?? FormDisplaySelectors.container}
        data-testid-key={getTestIdKey(testIdKey, props) ?? undefined}
        className={cn('flex flex-col gap-4 my-4', className)}
        {...props}
      >
        {children}
      </div>
    </FormContext.Provider>
  )
}

FormContainer.displayName = 'FormContainer'
