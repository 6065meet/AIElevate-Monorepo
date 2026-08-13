import type { CalendarDate } from '@internationalized/date'
import { parseDate } from '@internationalized/date'
import type { RangeValue } from '@react-types/shared'
import { action, computed, makeObservable, observable } from 'mobx'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import {
  BASIC_DATE_RANGE_PICKER_STANDARD_RANGES,
  type StandardRangeId
} from '@/service-design-system'
import { WelcomeKPIResponseEntity } from '@/src/entities/WelcomeKPIResponseEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  ORGANIZATION_IDS_PARAM_KEY,
  serializeOrganizationIdsParam
} from '@/src/utils/organizationIdsSearchParam'
import { KPIResponseBodyEntity } from '../../entities/KPIResponseBodyEntity'
import {
  dateValueDateToISODateString,
  dateValueToNativeDate,
  getNativeDateRangeForDisplay
} from '../../libs/helpers/dates'
import { BarChartWidgetStore } from './BarChartWidgetStore'
import { DashboardAreaConfig } from './DashboardAreaConfig'
import { AREAS, LOCAL_STORAGE_KEY, URL_PARAM_KEY } from './DashboardConstants'
import { getComparisonRange } from './DashboardHelpers'
import {
  DashboardAreaEnum,
  type DashboardLocalState,
  DashboardRouteEnum,
  type DashboardWidgetConfig
} from './DashboardInterfacesAndEnums'
import { DashboardKPIWidgetStore } from './DashboardKPIWidgetStore'
import { DashboardRouteConfigStore } from './DashboardRouteConfigStore'
import { DashboardWelcomeWidgetStore } from './DashboardWelcomeWidgetStore'
import { DeniedClaimsExpandedWidgetStore } from './DeniedClaimsExpandedWidgetStore'
import { StackedBarChartWidgetStore } from './StackedBarChartWidgetStore'
import { VisibleDashboardArea } from './VisibleDashboardArea'

export type DashboardWidgetStore =
  | DashboardKPIWidgetStore
  | DashboardWelcomeWidgetStore
  | BarChartWidgetStore
  | StackedBarChartWidgetStore
  | DeniedClaimsExpandedWidgetStore

/**
 * Store for managing dashboard state, widgets, date ranges, and organization data
 */
export class DashboardStore extends BaseStore {
  @observable private $dateRange: RangeValue<CalendarDate> | null = null
  @observable private $standardDateRangeId: StandardRangeId | null = null

  private readonly _areaConfigs: DashboardAreaConfig[]
  private readonly _widgetConfigs: DashboardWidgetConfig[]
  private _routeConfigs: Partial<
    Record<DashboardRouteEnum, DashboardRouteConfigStore>
  > = {}

  private _widgetStores = {
    WELCOME: new DashboardWelcomeWidgetStore(this.rootStore),
    POTENTIAL_REVENUE: new DashboardKPIWidgetStore(this.rootStore, {
      id: 'potential_revenue',
      operation: 'sum',
      chartType: 'area',
      printBreakdownTranslationNamespace: 'common.units'
    }),
    DENIAL_CODES: new BarChartWidgetStore(this.rootStore, {
      id: 'denial_codes'
    }),
    DENIAL_CODES_BY_PAYER: new StackedBarChartWidgetStore(this.rootStore, {
      id: 'denial_codes_by_payer'
    }),
    DENIED_CLAIMS_EXPANDED: new DeniedClaimsExpandedWidgetStore(
      this.rootStore,
      {
        id: 'denied_claims_expanded'
      }
    ),
    REVENUE_RECOLLECTION_RATE: new DashboardKPIWidgetStore(this.rootStore, {
      id: 'revenue_recollection_rate',
      operation: 'avg',
      chartType: 'area'
    }),
    ACCOUNTS_RECEIVABLE: new DashboardKPIWidgetStore(this.rootStore, {
      id: 'accounts_receivable',
      operation: 'avg',
      chartType: 'area',
      printFactTranslationNamespace: 'common.unitsShort'
    }),
    WRITE_OFF_RATIO: new DashboardKPIWidgetStore(this.rootStore, {
      id: 'write_off_ratio',
      operation: 'avg',
      chartType: 'area'
    })
  }

  /**
   * Constructor
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    this._areaConfigs = [
      new DashboardAreaConfig(AREAS.WELCOME, {
        displayOrder: 1,
        visible: true
      }),
      new DashboardAreaConfig(AREAS.OVERVIEW, {
        displayOrder: 2,
        visible: true
      }),
      new DashboardAreaConfig(AREAS.PERFORMANCE, {
        displayOrder: 3,
        visible: true
      })
    ] as const

    // Note: displayOrder for widgets will inform their order both in an area and within the print view,
    // we do not have (nor yet need) a separate ordering mechanism for print
    this._widgetConfigs = [
      {
        widget: this._widgetStores.WELCOME,
        area: DashboardAreaEnum.WELCOME,
        displayOrder: 0,
        visible: true
      },
      {
        widget: this._widgetStores.DENIED_CLAIMS_EXPANDED,
        area: DashboardAreaEnum.OVERVIEW,
        displayOrder: 0,
        visible: true
      },
      {
        widget: this._widgetStores.POTENTIAL_REVENUE,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 0,
        visible: true
      },
      {
        widget: this._widgetStores.DENIAL_CODES_BY_PAYER,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 1,
        visible: true
        // Show in both dashboard and print
      },
      {
        widget: this._widgetStores.DENIAL_CODES,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 2,
        visible: true,
        dashboardOnly: true // Show on dashboard, hide in print
      },
      {
        widget: this._widgetStores.DENIAL_CODES,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 3,
        visible: true,
        printOnly: true // Show in print only as page 7
      },
      {
        widget: this._widgetStores.REVENUE_RECOLLECTION_RATE,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 4,
        visible: true
      },
      {
        widget: this._widgetStores.ACCOUNTS_RECEIVABLE,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 5,
        visible: true
      },
      {
        widget: this._widgetStores.WRITE_OFF_RATIO,
        area: DashboardAreaEnum.PERFORMANCE,
        displayOrder: 6,
        visible: true
      }
    ]

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Post construction initialization
   */
  init(): void {
    // Load the state. If it's in the url, use that, otherwise try local storage
    this.loadStateFromURLParam() || this.loadStateFromLocalStorage()
  }

  /**
   * Cleanup method to dispose of resources
   */
  dispose(): void {
    // Dispose all widget stores
    Object.values(this._widgetStores).forEach(widget => {
      widget.dispose()
    })
  }

  /**
   * Get the route config for a specific route - should be a singleton
   */
  getRouteConfig(route: DashboardRouteEnum = DashboardRouteEnum.HOME) {
    const existing = this._routeConfigs[route]

    if (existing) {
      return existing
    }

    const created = new DashboardRouteConfigStore(this, route)
    this._routeConfigs[route] = created
    return created
  }

  /**
   * Loads a single KPI. Used by the individual DashboardKPIWidget class to (re)fetch data
   */
  async loadKPIData(
    kpi: DashboardDomain.Kpi,
    request: DashboardDomain.DashboardKpiGetRequest
  ): Promise<KPIResponseBodyEntity> {
    return await this.environment.queryClient.fetchQuery({
      queryKey: this._getKPIRequestQueryKey(kpi, request),
      queryFn: async (): Promise<KPIResponseBodyEntity> => {
        const response = await this.environment.kpiRestService.getKpi(
          kpi,
          request
        )
        return KPIResponseBodyEntity.createEntity(kpi, response, this.rootStore)
      }
    })
  }

  /**
   * Loads welcome data for the welcome widget
   */
  async loadWelcomeData(
    request: DashboardDomain.DashboardWelcomeKpiGetRequest
  ): Promise<WelcomeKPIResponseEntity> {
    return await this.environment.queryClient.fetchQuery({
      queryKey: this._getWelcomeQueryKey(request),
      queryFn: async (): Promise<WelcomeKPIResponseEntity> => {
        const response =
          await this.environment.kpiRestService.getWelcome(request)
        return WelcomeKPIResponseEntity.createEntity(response)
      }
    })
  }

  /**
   * Get all visible areas that have visible widgets, in display order
   */
  getVisibleDashboardAreasForRoute(
    route: DashboardRouteEnum,
    isPrinting = false
  ): VisibleDashboardArea[] {
    const areaWidgets: Partial<
      Record<DashboardAreaEnum, DashboardWidgetStore[]>
    > = {}

    // Filter out non-visible areas and collect widgets for each area
    const filteredAreas = this._areaConfigs.filter(areaConfig => {
      if (!areaConfig.visible) return false

      if (areaConfig.routes && !areaConfig.routes.includes(route)) {
        return false
      }

      const visibleWidgets = this.getVisibleWidgetsForRouteAndArea(
        route,
        areaConfig.area.area,
        isPrinting
      )

      if (!visibleWidgets.length) return false

      areaWidgets[areaConfig.area.area] = visibleWidgets
      return true
    })

    // Sort areas by display order
    const sortedAreas = filteredAreas.sort(
      (a, b) => a.displayOrder - b.displayOrder
    )

    // Map to VisibleDashboardArea instances. Every sorted area passed the
    // filter above, which always records its widgets, so the fallback array
    // is never used in practice.
    return sortedAreas.map(areaConfig => {
      return new VisibleDashboardArea(
        areaConfig.area,
        areaWidgets[areaConfig.area.area] ?? [],
        areaConfig
      )
    })
  }

  /**
   * Get all visible widget configs for a specific area, in display order
   */
  getVisibleWidgetsForRouteAndArea(
    route: DashboardRouteEnum,
    area: DashboardAreaEnum,
    isPrinting = false
  ): DashboardWidgetStore[] {
    // Filter widgets by visibility, area, route, organization availability, and print/dashboard mode
    const filteredWidgets = this._widgetConfigs.filter(
      widgetConfig =>
        widgetConfig.visible &&
        widgetConfig.area === area &&
        (!widgetConfig.routes || widgetConfig.routes?.includes(route)) &&
        this._shouldWidgetBeVisibleBasedOnOrganizations(widgetConfig.widget) &&
        // Exclude printOnly widgets when not printing
        (isPrinting || !widgetConfig.printOnly) &&
        // Exclude dashboardOnly widgets when printing
        (!isPrinting || !widgetConfig.dashboardOnly)
    )

    // Sort widgets by display order
    const sortedWidgets = filteredWidgets.sort(
      (a, b) => a.displayOrder - b.displayOrder
    )

    // Extract widget stores
    return sortedWidgets.map(widgetConfig => widgetConfig.widget)
  }

  /**
   * Get all visible widgets for a route
   */
  getVisibleWidgetsForRoute(
    route: DashboardRouteEnum,
    isPrinting = false
  ): DashboardWidgetStore[] {
    // Filter widgets by visibility, route, organization availability, and print/dashboard mode
    const filteredWidgets = this._widgetConfigs.filter(
      widgetConfig =>
        widgetConfig.visible &&
        (!widgetConfig.routes || widgetConfig.routes?.includes(route)) &&
        this._shouldWidgetBeVisibleBasedOnOrganizations(widgetConfig.widget) &&
        // Exclude printOnly widgets when not printing
        (isPrinting || !widgetConfig.printOnly) &&
        // Exclude dashboardOnly widgets when printing
        (!isPrinting || !widgetConfig.dashboardOnly)
    )

    // Sort widgets by display order
    const sortedWidgets = filteredWidgets.sort(
      (a, b) => a.displayOrder - b.displayOrder
    )

    // Extract widget stores
    return sortedWidgets.map(widgetConfig => widgetConfig.widget)
  }

  /**
   * Get display format for date range
   */
  getDateRangeForDisplay(forceDateRange = false) {
    const nativeDateRange = this.nativeDateRange
    const rangeKey = forceDateRange ? 'custom' : this.standardDateRangeId
    return getNativeDateRangeForDisplay(
      this.rootStore.i18nHelpers,
      nativeDateRange,
      rangeKey
    )
  }

  /**
   * Save the current state of the dashboard as a URL parameter
   */
  saveStateAsURLParam(params: URLSearchParams) {
    params.set(URL_PARAM_KEY, this._convertStateToBase64())
  }

  /**
   * Restore the dashboard state from a URL parameter
   */
  loadStateFromURLParam() {
    //first check the url for a base64 encoded string
    const urlParams = new URLSearchParams(window.location.search)
    const base64 = urlParams.get(URL_PARAM_KEY)
    if (base64 && this._loadStateFromBase64(base64)) {
      //remove the base64 string from the url
      urlParams.delete(URL_PARAM_KEY)
      const urlParametersString = urlParams.toString()
      const newUrl = `${window.location.pathname}${urlParametersString ? '?' : ''}${urlParametersString}`
      window.history.replaceState({}, '', newUrl)
      return true
    }
    return false
  }

  /**
   * Restore the dashboard state from localStorage
   */
  loadStateFromLocalStorage() {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (stored) {
      try {
        // Cast: JSON.parse of a value this store wrote itself. loadStateFromState
        // treats every field as optional and the try/catch handles corrupt data,
        // so a runtime schema validation layer would add little here.
        return this.loadStateFromState(
          JSON.parse(stored) as DashboardLocalState
        )
      } catch (e) {
        console.warn('Failed to parse stored state from localStorage:', e)
      }
    }
    return false
  }

  /**
   * Restore the dashboard state from a given state object
   */
  @action
  loadStateFromState(state: DashboardLocalState) {
    this.$dateRange = {
      start: parseDate(state.dateRange.start),
      end: parseDate(state.dateRange.end)
    }
    this.$standardDateRangeId = state.standardDateRangeId
    return true
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the date range
   */
  @computed
  get dateRange(): RangeValue<CalendarDate> {
    if (this.$dateRange) return this.$dateRange
    const defaultDateRangeRange = this.defaultDateRangeRange
    if (defaultDateRangeRange) return defaultDateRangeRange

    throw new Error(
      `Default date range with id ${this.defaultDateRangeId} not found in the list of standard ranges`
    )
  }

  @computed
  get dateRangeOrNull(): RangeValue<CalendarDate> | null {
    return this.$dateRange
  }

  /**
   * Gets the custom range ID
   */
  @computed
  get standardDateRangeId(): StandardRangeId {
    return this.$standardDateRangeId || this.defaultDateRangeId
  }

  /**
   * Gets the comparison range
   */
  @computed
  get comparisonRange() {
    return getComparisonRange(this.dateRange, this.standardDateRangeId)
  }

  /**
   * Gets the date range formatted for storage
   */
  @computed
  get dateRangeForStorage() {
    const dateRange = this.dateRange
    return {
      start: dateValueDateToISODateString(dateRange.start),
      end: dateValueDateToISODateString(dateRange.end)
    }
  }

  /**
   * Gets the native date range
   */
  @computed
  get nativeDateRange() {
    const dateRange = this.dateRange
    const start = dateValueToNativeDate(dateRange.start)
    const end = dateValueToNativeDate(dateRange.end)
    return {
      start,
      end
    }
  }

  /**
   * Gets the top 5 denial codes from the DENIAL_CODES widget
   * This ensures consistent ordering across all denial code related widgets
   */
  @computed
  get top5DenialCodes(): string[] {
    return this._widgetStores.DENIAL_CODES.top5DenialCodes
  }

  /**
   * Gets the top 5 payers ordered by total denied amount from the DENIAL_CODES_BY_PAYER widget
   * This ensures consistent payer ordering and color assignment across all payer-based widgets
   */
  @computed
  get top5Payers(): string[] {
    return this._widgetStores.DENIAL_CODES_BY_PAYER.top5Payers
  }

  /**
   * The default range ID from config
   */
  @computed
  get defaultDateRangeId(): StandardRangeId {
    return this.environment.config.DEFAULT_RANGE_ID
  }

  /**
   * The default date range for the dashboard
   */
  @computed
  get defaultDateRangeRange(): RangeValue<CalendarDate> | null {
    return (
      BASIC_DATE_RANGE_PICKER_STANDARD_RANGES.find(
        range => range.id === this.defaultDateRangeId
      )?.range || null
    )
  }

  @computed
  get isShowingDefaultRange(): boolean {
    return (
      this.$standardDateRangeId === null ||
      this.$standardDateRangeId === this.defaultDateRangeId
    )
  }

  /**
   * Actions
   */

  /**
   * Sets the date range ID
   */
  @action
  setStandardDateRangeId(value: StandardRangeId | null): void {
    this.$standardDateRangeId = value
    this._saveToLocalStorage()
  }

  /**
   * Sets the date range
   */
  @action
  setDateRange(value: RangeValue<CalendarDate> | null): void {
    this.$dateRange = value
    this._saveToLocalStorage()
  }

  @action
  clearDateRange(): void {
    // reset to default range by setting both to null
    this.$dateRange = null
    this.$standardDateRangeId = null
    this._saveToLocalStorage()
  }

  /**
   * Private Methods
   */

  /**
   * Save current state to localStorage
   */
  private _saveToLocalStorage(): void {
    //if all keys items that make up the state are falsy, remove from local storage
    if (!isDefined(this.$dateRange) && !isDefined(this.$standardDateRangeId)) {
      localStorage.removeItem(LOCAL_STORAGE_KEY)
      return
    }
    const state = {
      dateRange: this.dateRangeForStorage,
      standardDateRangeId: this.standardDateRangeId
    }
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state))
  }

  /**
   * Get KPI request query key for caching
   */
  private _getKPIRequestQueryKey(
    kpi: DashboardDomain.Kpi,
    request: DashboardDomain.DashboardKpiGetRequest
  ) {
    return [kpi, JSON.stringify(request)]
  }

  /**
   * Get welcome query key for caching
   */
  private _getWelcomeQueryKey(
    request: DashboardDomain.DashboardWelcomeKpiGetRequest
  ) {
    return ['welcome', JSON.stringify(request)]
  }

  /**
   * Determines if a widget should be visible based on organization availability
   */
  private _shouldWidgetBeVisibleBasedOnOrganizations(
    widget: DashboardWidgetStore
  ): boolean {
    // KPI widgets, BarChartWidget, StackedBarChartWidget, and DeniedClaimsExpandedWidget should only be visible if there are organizations
    if (
      widget instanceof DashboardKPIWidgetStore ||
      widget instanceof BarChartWidgetStore ||
      widget instanceof StackedBarChartWidgetStore ||
      widget instanceof DeniedClaimsExpandedWidgetStore
    ) {
      return this.stores.organizationsStore.hasOrganizations
    }
    return true
  }

  /**
   * Convert current state to base64 string
   */
  @action
  private _convertStateToBase64() {
    const dateRange = this.dateRangeForStorage
    const standardDateRangeId = this.$standardDateRangeId
    const state: DashboardLocalState = {
      dateRange,
      standardDateRangeId
    }
    return btoa(JSON.stringify(state))
  }

  /**
   * Load state from base64 string
   */
  @action
  private _loadStateFromBase64(base64: string) {
    if (!base64) {
      console.warn('No base64 string provided')
      return
    }
    try {
      const decoded = atob(base64)
      // Cast: JSON.parse of state this store itself encoded into the URL.
      // loadStateFromState treats fields as optional and the try/catch handles
      // malformed input, so a schema validation layer would add little here.
      return this.loadStateFromState(JSON.parse(decoded) as DashboardLocalState)
    } catch (e) {
      console.warn('Failed to parse stored state from base64:', e)
    }
    return false
  }

  /**
   * Static Methods
   */

  /**
   * Builds a dashboard URL with embedded org filter and date range state so the
   * dashboard can restore both filters on load.
   *
   * Both stores read their respective URL params during `init()`:
   *   - OrganizationsStore reads `organizationIds` (comma-separated; empty means "all")
   *   - DashboardStore reads `dashboardStore` (base64 `{ dateRange, standardDateRangeId }`)
   *
   * organizationIds are the IDs to pre-select (`null` means "all organizations");
   * startDate/endDate are ISO date strings (YYYY-MM-DD) for the range, or null.
   */
  static buildStateUrl(
    organizationIds: readonly string[] | null,
    startDate: string | null,
    endDate: string | null
  ): string {
    const url = new URL('/dashboard', window.location.origin)

    // A null/empty selection encodes "all organizations" as an empty `organizationIds=` value.
    const ids = organizationIds ? [...organizationIds] : null
    url.searchParams.set(
      ORGANIZATION_IDS_PARAM_KEY,
      serializeOrganizationIdsParam(ids, true) ?? ''
    )

    if (startDate && endDate) {
      const dashboardState: DashboardLocalState = {
        dateRange: { start: startDate, end: endDate },
        standardDateRangeId: 'custom'
      }
      url.searchParams.set(URL_PARAM_KEY, btoa(JSON.stringify(dashboardState)))
    }

    return url.toString()
  }
}
