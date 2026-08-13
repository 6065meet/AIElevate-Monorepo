// biome-ignore-all lint/suspicious/noExplicitAny: usage of any here is acceptable for flexibility, and any errors should only result in focus not being set if properly use in a setTimeout

/**
 * Global helper functions for field validation and focus management
 * Intended for use in forms with dynamic lists of fields (e.g., IP allow lists, domain lists, user profiles)
 * to standardize field identification and focus behavior on validation errors.
 */

/**
 * Interface for field validation error information
 */
export interface FieldToFocus {
  /** The type of entity (e.g., 'ip', 'domain', 'profile', etc.) */
  type: string
  /** The index of the item in the array */
  index: number
  /** The specific field name that has an error */
  field: string
}

/**
 * Focuses on a control element, looking for focusable children if needed
 * @param element - The HTML element to focus
 * @returns True if the element or a child was focused, false otherwise
 */
export function focusOnControl(element: Element): boolean {
  // Look for focusable elements within the control
  const notHiddenOrDisabledSelector =
    ':not([type="hidden"]):not([disabled]):not([hidden])'
  const selectorPrefixes = [
    'input',
    'textarea',
    'select',
    'button',
    '[role="combobox"]'
  ]
  const selector = selectorPrefixes
    .map(name => `${name}${notHiddenOrDisabledSelector}`)
    .join(',')
  let focusableElement: Element | null = element.querySelector(selector)
  const tryFocusNow = () => {
    if (
      !(
        focusableElement &&
        typeof (focusableElement as HTMLElement).focus === 'function'
      )
    )
      return false
    ;(focusableElement as HTMLElement).focus()

    try {
      // Select text content if it's a text input and has select method
      if (typeof (focusableElement as any).select === 'function') {
        ;(focusableElement as any).select()
      }
      // We also want to be sure we SEE the focus
      // Some controls (like buttons, which are used by for example BasicPicker and Select controls)
      // don't show focus unless we are using the keyboard (this is done via :focus-visible)
      focusableElement.setAttribute('data-focused', 'true')
      focusableElement.setAttribute('data-focus-visible', 'true')
      return true
    } catch {
      return false
    }
  }
  // if we have a focusable child, try to focus it
  if (focusableElement && tryFocusNow()) return true
  // If no focusable child found, try to focus the element itself
  focusableElement = element
  return tryFocusNow()
}

/**
 * Focuses on a specific field based on the provided field validation error information
 * @param fieldInfo - Information about the field to focus
 */
export function focusOnField(fieldInfo: FieldToFocus): boolean {
  const { type, index, field } = fieldInfo
  const fieldId = `${type}-${index}-${field}`

  // Find the element by its data-field-id attribute
  const fieldElement = document.querySelector(`[data-field-id="${fieldId}"]`)
  if (!fieldElement) {
    console.warn(`Could not find field element with data-field-id="${fieldId}"`)
    return false
  }

  const focused = focusOnControl(fieldElement)
  if (!focused) {
    console.warn(
      `Could not find focusable element within data-field-id="${fieldId}"`
    )
  }
  return focused
}

/**
 * Focuses the first invalid field found in the provided array that exists in the DOM
 * @param fields - Array of field validation errors
 * @returns True if a field was focused, false otherwise
 */
export function focusOnFirstField(fields: FieldToFocus[]): boolean {
  if (fields.length === 0) {
    return false
  }
  for (const fieldInfo of fields) {
    const focused = focusOnField(fieldInfo)
    if (focused) {
      return true
    }
  }
  return false
}

/**
 * Focuses the first control marked as invalid in the DOM
 * @param scope - Optional CSS selector to scope the search to a specific container
 * @returns True if a control was focused, false otherwise
 */
export function focusOnFirstInvalidControl(scope?: string): boolean {
  // Determine the container to search within
  const container = scope ? document.querySelector(scope) : document

  if (!container) {
    console.warn(`Could not find container with selector "${scope}"`)
    return false
  }

  // Find all elements marked as invalid
  const invalidElements = container.querySelectorAll(
    '.border-control-error-border,[data-control-invalid="true"],[aria-invalid="true"],[data-invalid="true"]'
  )

  if (invalidElements.length === 0) {
    console.warn('No invalid controls found to focus on')
    return false
  }

  // Try to focus the first invalid element or a focusable child within it
  for (const element of Array.from(invalidElements)) {
    const focused = focusOnControl(element)
    if (focused) {
      return true
    }
  }

  console.warn('Found invalid controls but none were focusable')
  return false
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
