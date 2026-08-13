import type { i18n } from 'i18next'
import { areaToString } from './DashboardHelpers'
import type {
  DashboardArea,
  DashboardRouteEnum
} from './DashboardInterfacesAndEnums'

/**
 * Configuration class for dashboard areas with display properties and localization support
 */
export class DashboardAreaConfig {
  // Public properties
  area: DashboardArea
  displayOrder: number = 0
  visible: boolean = true
  menuItems?: { label: string; onAction: () => void }[]
  routes?: DashboardRouteEnum[] // undefined means area is available for all routes

  constructor(area: DashboardArea, init: Partial<DashboardAreaConfig> = {}) {
    this.area = area
    Object.assign(this, init)
  }

  /**
   * Public API Methods
   */

  get testIdKey(): string {
    return `${areaToString(this.area.area)}_area`
  }

  /**
   * Gets localized title for the dashboard area
   */
  getTitle(i18n: i18n, name: string, defaultValue?: string): string {
    const titleKey = this.getTitleKey()

    return i18n.exists(titleKey)
      ? i18n.t(titleKey, { name })
      : (defaultValue ?? '')
  }

  /**
   * Private Implementation
   */

  private getTitleKey(): string {
    return `routes.dashboard.area.${areaToString(this.area.area)}.title`
  }
}
