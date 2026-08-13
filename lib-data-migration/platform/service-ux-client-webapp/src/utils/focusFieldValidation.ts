// biome-ignore-all lint/suspicious/noExplicitAny: usage of any here is acceptable for flexibility, and any errors should only result in focus not being set if properly use in a setTimeout

/**
 * Global helper functions for field validation and focus management
 * Intended for use in forms with dynamic lists of fields (e.g., IP allow lists, domain lists, user profiles)
 * to standardize field identification and focus behavior on validation errors.
 */

/**
 * Interface for field validation error information
 */
export interface FieldValidationError {
  /** The type of entity (e.g., 'ip', 'domain', 'profile', etc.) */
  type: string
  /** The index of the item in the array */
  index: number
  /** The specific field name that has an error */
  field: string
}

/**
 * Focuses the first invalid field using DOM manipulation based on data-field-id attribute
 * @param fieldInfo - Information about the invalid field to focus
 */
export function focusInvalidField(fieldInfo: FieldValidationError): void {
  const { type, index, field } = fieldInfo
  const fieldId = `${type}-${index}-${field}`

  // Find the element by its data-field-id attribute
  const fieldElement = document.querySelector(`[data-field-id="${fieldId}"]`)
  if (!fieldElement) {
    console.warn(`Could not find field element with data-field-id="${fieldId}"`)
    return
  }

  // Look for various input types within the element
  const inputElement = fieldElement.querySelector(
    'input,textarea,select,button,[role="combobox"]'
  )

  if (
    inputElement &&
    typeof (inputElement as HTMLElement).focus === 'function'
  ) {
    ;(inputElement as HTMLElement).focus()

    // Select text content if it's a text input and has select method
    if (typeof (inputElement as any).select === 'function') {
      ;(inputElement as any).select()
    }
    // we also want to be sure we SEE the focus
    // some controls (like buttons, which are used by for example BasicPicker and Select controls) don't show focus unless we are using the keyboard (this is done via :focus-visible)
    inputElement.setAttribute('data-focused', 'true')
    inputElement.setAttribute('data-focus-visible', 'true')
    return
  }

  // If no focusable element found, try to focus the container itself
  if (typeof (fieldElement as HTMLElement).focus === 'function') {
    ;(fieldElement as HTMLElement).focus()
  } else {
    console.warn(
      `Could not find focusable element within data-field-id="${fieldId}"`
    )
  }
}

/**
 * Focuses the first invalid field from a list of field validation errors
 * @param fieldErrors - Array of field validation errors
 */
export function focusFirstInvalidField(
  fieldErrors: FieldValidationError[]
): void {
  if (fieldErrors.length === 0) {
    return
  }

  focusInvalidField(fieldErrors[0])
}

/**
 * Creates a standardized data-field-id attribute value
 * @param type - The type of entity
 * @param index - The index of the item
 * @param field - The field name
 * @returns Formatted field ID string
 */
export function createFieldId(
  type: string,
  index: number,
  field: string
): string {
  return `${type}-${index}-${field}`
}
