/**
 * Breadcrumb Page Selectors
 * Organized by sections and components within the breadcrumb navigation
 */
export const BreadcrumbPage = {
  /**
   * Main breadcrumb container
   */
  container: {
    breadcrumb: 'header.ailds--basic-header'
  },

  /**
   * Navigation buttons
   */
  buttons: {
    configurationButton: 'a[aria-label="Configuration"]',
    magicLinkButton: 'a[href="/config/auth/magiclink"]'
  },

  /**
   * Truncation and tooltips
   */
  truncation: {
    threeDotsEllipses: 'span[role="presentation"]:contains("…")',
    tooltipMessage:
      'span.absolute.left-2.flex.size-4.items-center.justify-center'
  }
} as const

export type BreadcrumbPageSelectors = typeof BreadcrumbPage
