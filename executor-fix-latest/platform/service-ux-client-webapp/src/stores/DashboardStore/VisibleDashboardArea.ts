import { DashboardAreaConfig } from './DashboardAreaConfig'
import type { DashboardArea } from './DashboardInterfacesAndEnums'
import type { DashboardWidgetStore } from './DashboardStore'

export class VisibleDashboardArea extends DashboardAreaConfig {
  widgets: DashboardWidgetStore[]
  constructor(
    area: DashboardArea,
    widgets: DashboardWidgetStore[],
    init: Partial<VisibleDashboardArea> = {}
  ) {
    super(area, init)
    this.widgets = widgets
  }
}
