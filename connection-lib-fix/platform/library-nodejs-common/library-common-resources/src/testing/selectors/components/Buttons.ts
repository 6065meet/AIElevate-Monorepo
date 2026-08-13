/**
 * Common Button Selectors
 * Reusable button selectors that can be used across different pages
 */
export const Buttons = {
  /**
   * Generic submit button selector
   */
  submit: 'button[type="submit"]'

  /**
   * Following ones are only examples.
   */

  // /**
  //  * Generic cancel button selector
  //  */
  // cancel: 'button[aria-label="Cancel"]',

  // /**
  //  * Primary action button (typically the main CTA)
  //  */
  // primary: 'button.btn-primary, button[data-variant="primary"]',

  // /**
  //  * Secondary action button
  //  */
  // secondary: 'button.btn-secondary, button[data-variant="secondary"]',

  // /**
  //  * Close/dismiss button (usually in modals or dialogs)
  //  */
  // close: 'button[aria-label="Close"]',

  // /**
  //  * Back button
  //  */
  // back: 'button[aria-label="Back"]',

  // /**
  //  * Save button
  //  */
  // save: 'button[aria-label="Save"]',

  // /**
  //  * Delete button
  //  */
  // delete: 'button[aria-label="Delete"]'
} as const

export type ButtonsSelectors = typeof Buttons
