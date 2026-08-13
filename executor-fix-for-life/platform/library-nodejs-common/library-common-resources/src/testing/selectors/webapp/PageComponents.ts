/**
 * Page Component Selectors
 * Webapp-specific page layout components that can appear across multiple pages.
 */

export const PageContentSelectors = {
  /** Root page content wrapper */
  container: 'page-content'
} as const

export const PageContentBodySelectors = {
  /** Page content body area */
  container: 'page-content-body'
} as const

export const PageContentHeaderSelectors = {
  /** Page content header */
  container: 'page-content-header'
} as const

export const PageContentLoadingSelectors = {
  /** Loading skeletons container */
  container: 'loading-skeletons'
} as const

export const PageContentRowSelectors = {
  /** Page content row */
  container: 'page-content-row'
} as const

export const PageContentRowHeaderSelectors = {
  /** Page content row header */
  container: 'page-content-row-header'
} as const

export const PageContentRowSubtitleSelectors = {
  /** Page content row subtitle */
  container: 'page-content-row-subtitle'
} as const

export const PageInstructionsSelectors = {
  /** Page instructions text */
  container: 'page-instructions'
} as const

export const PageSectionSelectors = {
  /** Page section container */
  container: 'page-section',
  /** Error message within page section */
  error: 'page-section-error'
} as const
