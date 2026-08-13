import { computed, makeObservable, observable } from 'mobx'
import { routeToString } from './DashboardHelpers'
import type { DashboardRouteEnum } from './DashboardInterfacesAndEnums'
import type { DashboardStore, DashboardWidgetStore } from './DashboardStore'
import type { VisibleDashboardArea } from './VisibleDashboardArea'

export class DashboardRouteConfigStore {
  @observable route: DashboardRouteEnum
  @observable store: DashboardStore
  constructor(store: DashboardStore, route: DashboardRouteEnum) {
    this.route = route
    this.store = store
    makeObservable(this)
  }
  /**
   * Check if all widgets are loaded.
   * The data might still be null if that's a valid value for the widget,
   * so we check for loadAttempts instead of looking to see if there is data
   */
  @computed get isLoaded(): boolean {
    return this.widgets.every(
      widget => !widget.isLoading && widget.loadAttempts > 0
    )
  }
  @computed get translationKeyPrefix(): string {
    return `routes.dashboard.${routeToString(this.route)}.`
  }
  @computed get testId(): string {
    return `${routeToString(this.route)}_dashboard_route`
  }
  @computed get areas(): VisibleDashboardArea[] {
    return this.store.getVisibleDashboardAreasForRoute(this.route, false)
  }

  /**
   * Get areas for print view (includes print-only widgets)
   */
  getAreasForPrint(): VisibleDashboardArea[] {
    return this.store.getVisibleDashboardAreasForRoute(this.route, true)
  }

  @computed get widgets(): DashboardWidgetStore[] {
    //get all widgets for all areas
    return this.areas.flatMap(area => area.widgets)
  }
  /* Load all widget data, keeping track of errors and isLoading. set force to true to force a reload even if loadAttempts > 0 */
  async load(force: boolean = false): Promise<void> {
    for (const widget of this.widgets) {
      if (widget.loadAttempts < 1 || force) widget.load()
    }
  }
}
