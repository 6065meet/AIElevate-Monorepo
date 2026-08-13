import type { GetLocaleTextParams } from 'ag-grid-community'
import type { I18nHelpers } from '@/src/libs/i18n/i18nHelpers'

/**
 * Mapping of AG Grid locale keys to our translation keys
 * This maps AG Grid's internal locale keys to our i18n translation system
 */
const AG_GRID_LOCALE_KEY_MAP: Record<string, string> = {
  // Main menu items
  pinSubMenu: 'components.dataGrid.mainMenu.pinSubMenu',
  valueAggSubMenu: 'components.dataGrid.mainMenu.valueAggSubMenu',
  autoSizeThis: 'components.dataGrid.mainMenu.autoSizeThis',
  autoSizeAll: 'components.dataGrid.mainMenu.autoSizeAll',
  resetColumns: 'components.dataGrid.mainMenu.resetColumns',
  expandAll: 'components.dataGrid.mainMenu.expandAll',
  contractAll: 'components.dataGrid.mainMenu.contractAll',
  copyWithHeaders: 'components.dataGrid.mainMenu.copyWithHeaders',
  copyWithGroupHeaders: 'components.dataGrid.mainMenu.copyWithGroupHeaders',
  export: 'components.dataGrid.mainMenu.export',
  columnChooser: 'components.dataGrid.mainMenu.columnChooser'
}

/**
 * Creates a getLocaleText callback for AG Grid that integrates with our i18n system
 * This allows AG Grid to use our translation system for all its UI text
 *
 * @param i18nHelpers - The i18n helpers instance from rootStore or environment
 * @returns A callback function that AG Grid will use to get localized text
 *
 * @example
 * ```tsx
 * const gridOptions = {
 *   getLocaleText: createAgGridGetLocaleText(store.rootStore.i18nHelpers)
 * }
 * ```
 */
export function createAgGridGetLocaleText(i18nHelpers: I18nHelpers) {
  return (params: GetLocaleTextParams): string => {
    const translationKey = AG_GRID_LOCALE_KEY_MAP[params.key]

    if (translationKey) {
      return i18nHelpers.tUnsafe(translationKey)
    }

    // Return the default value if no translation is found
    return params.defaultValue
  }
}
