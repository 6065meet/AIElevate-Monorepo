/** Define valid tabs of the modal */
export const validTabs = [
  'overview',
  'services',
  'recommendation',
  'log',
  'files'
] as const

export const defaultTab = validTabs[0]

/** Union of valid tab values */
export type ValidTab = (typeof validTabs)[number]

/**
 * Verify if a given tab is valid.
 */
export function isValidTab(tab?: string): tab is ValidTab {
  return validTabs.some(validTab => validTab === tab)
}

/**
 * Check if the current tab is in the given list of tabs.
 */
export function isOnGivenTabs(tabs: ValidTab[], currentTab: ValidTab): boolean {
  return tabs.includes(currentTab)
}
