import { createContext, useContext } from 'react'

/**
 * Read-only display mode for form controls
 * - 'interactive': Traditional readonly where controls remain focusable with labels (default)
 * - 'static': Non-interactive display using DisplayValue component
 */
export type ReadOnlyMode = 'interactive' | 'static'

export interface FormContextValue {
  /** Whether the entire form is in read-only mode */
  isReadOnly?: boolean
  /** How to display controls when in read-only mode */
  readOnlyMode?: ReadOnlyMode
  /** Whether the entire form is loading */
  isLoading?: boolean
  /** Whether all form fields should be disabled by default */
  isDisabled?: boolean
}

export const FormContext = createContext<FormContextValue | undefined>(
  undefined
)

/**
 * Hook to access the Form context
 * Returns undefined if not within a FormContainer with context values
 */
export const useFormContext = () => {
  return useContext(FormContext)
}
