/**
 * Common Button Selectors (Legacy)
 */
export const Buttons = {
  /**
   * Generic submit button selector
   */
  submit: 'button[type="submit"]'
} as const

export type ButtonsSelectors = typeof Buttons
