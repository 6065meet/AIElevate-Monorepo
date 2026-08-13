/**
 * Loader default state component selectors (DefaultLoading / DefaultError)
 */
export const DefaultLoadingSelectors = {
  /** Root container element */
  container: 'default-loading--container',
  /** Loading label text */
  label: 'default-loading--label'
} as const

export const DefaultErrorSelectors = {
  /** Root container element */
  container: 'default-error--container',
  /** Error alert */
  alert: 'default-error--alert',
  /** Collapsible technical details block */
  details: 'default-error--details'
} as const
