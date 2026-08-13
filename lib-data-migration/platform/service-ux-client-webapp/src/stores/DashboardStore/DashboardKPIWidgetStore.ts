import { action, computed, makeObservable, override } from 'mobx'
import type { DashboardDomain } from '@/library-common-resources/validators/domains/Dashboard'
import type { KPIResponseBodyEntity } from '@/src/entities/KPIResponseBodyEntity'
import { dateStringToNativeDate } from '@/src/libs/helpers/dates'
import type { RootStore } from '@/src/stores/RootStore'
import { DashboardBaseWidgetStore } from './DashboardBaseWidgetStore'

export type ChartType = 'area' | 'bar' | 'stacked_bar'
export type SortOn = 'value' | 'label' | 'unchanged'
export type SortDirection = 'asc' | 'desc'
export type UnitNamespace =
  | 'common.units'
  | 'common.unitsFull'
  | 'common.unitsShort'
/**
 * Options interface for DashboardKPIWidgetStore
 */
interface DashboardKPIWidgetStoreOptions {
  id: DashboardDomain.Kpi
  operation?: DashboardDomain.Operation
  chartType?: ChartType
  groupSeriesBy?: DashboardDomain.GroupBy
  sortOn?: SortOn
  sortDirection?: SortDirection
  factTranslationNamespace?: UnitNamespace
  printFactTranslationNamespace?: UnitNamespace
  printBreakdownTranslationNamespace?: UnitNamespace
  yAxisUnitNamespace?: UnitNamespace
  tooltipUnitNamespace?: UnitNamespace
}

/**
 * Dashboard KPI Widget Store for managing KPI data visualization and interaction
 */
export class DashboardKPIWidgetStore extends DashboardBaseWidgetStore<
  DashboardDomain.DashboardKpiGetRequest,
  KPIResponseBodyEntity,
  DashboardKPIWidgetStoreOptions
> {
  /**
   * Constructs a new DashboardKPIWidgetStore instance
   */
  constructor(rootStore: RootStore, options: DashboardKPIWidgetStoreOptions) {
    super(rootStore, options)
    this.$id = this._options.id
    makeObservable(this)
  }

  /**
   * Public Methods
   */
  get options() {
    return this._options
  }

  /**
   * Load widget data, but only if organizations are available
   */
  @action
  public async load(): Promise<void> {
    const orgStore = this.rootStore.stores.organizationFilterStore

    if (orgStore.isOrganizationsDataLoading) {
      console.log('Waiting for organization data to load...')

      const promise = new Promise<void>(resolve => {
        const interval = setInterval(() => {
          if (orgStore.hasOrganizationLoadCompleted) {
            clearInterval(interval)
            resolve()
          }
        }, 100)
      })

      await promise
    }

    // Early return if no data should be loaded
    if (!this.shouldLoadData) {
      this.$entity = null
      this.$error = null
      return
    }

    return super.load()
  }

  /**
   * Gets the formatted fact string for the current KPI value
   */
  public getFact(
    unitNamespace: UnitNamespace = this._options.factTranslationNamespace ||
      'common.units'
  ): string | undefined {
    // Early return for no organizations
    if (!this.hasOrganizations)
      return this.t('routes.dashboard.widget.default.noOrganizations')

    // Early return for no data
    if (!this.$entity) return undefined

    const value = this.$entity.currentValue
    if (!value) return this.t('common.noData')

    const factTranslationKey = `kpi.${this._options.id}.fact` as const
    const unitKeyOverride = `${this.translationNS}.units.${value.unit}` as const
    const countTokens = {
      count: value.value ?? 0
    }
    const formattedNumber = this.keyExistsInAnyForm(unitKeyOverride)
      ? this.tUnsafe(unitKeyOverride, countTokens)
      : this.tPlural(`${unitNamespace}.${value.unit}` as const, countTokens)

    if (this.keyExistsInAnyForm(factTranslationKey)) {
      return this.tUnsafe(factTranslationKey, {
        ...countTokens,
        formatted: formattedNumber
      })
    }

    return formattedNumber
  }

  getFactTooltip(): string | undefined {
    const tooltipKey = `${this.translationNS}.factTooltip` as const
    const fullValue = this.getFact('common.unitsFull')
    if (!fullValue) return undefined
    const fact = this.getFact()
    if (fact === fullValue) return undefined // No need for tooltip if fact already shows full value

    if (this.tExists(tooltipKey)) {
      return this.tUnsafe(tooltipKey, { fullValue })
    }
    return this.t('routes.dashboard.widget.default.factTooltip', { fullValue })
  }

  /**
   * Gets the formatted fact suffix for the current KPI value
   */
  public getFactSuffix(defaultValue: string = ''): string {
    const value = this.$entity?.currentValue
    if (!value) return defaultValue

    const suffixKey = `${this.translationNS}.factSuffix`
    if (!this.keyExistsInAnyForm(suffixKey)) return defaultValue

    return this.tUnsafe(suffixKey, {
      count: value.value ?? 0,
      defaultValue: defaultValue
    })
  }

  /**
   * Gets the details string showing comparison change information
   */
  public getDetails = (): string | undefined => {
    // Early return for no organizations
    if (!this.hasOrganizations) {
      return undefined
    }

    const comparisonChangeKey = this._comparisonChangeKey
    const comparisonChangePercent = this.$entity?.comparisonChangePercent

    if (!comparisonChangeKey || comparisonChangePercent === undefined)
      return undefined

    return this.tUnsafe(
      `common.${comparisonChangeKey}.${this._getChangeStatus(comparisonChangePercent)}`,
      {
        percent: Math.abs(comparisonChangePercent)
      }
    )
  }

  /**
   * Gets the X-axis label for chart display
   */
  public getXAxisLabel() {
    const key = `${this.translationNS}.xAxisLabel` as const
    if (this.tExists(key)) return this.tUnsafe(key)

    if (this._dateRangeIsWithinSameMonthAndYear) {
      return this.t('routes.dashboard.widget.default.print.xAxisLabelSameMonth')
    }

    return this.t('routes.dashboard.widget.default.print.xAxisLabel')
  }

  /**
   * Gets the Y-axis label for chart display
   *
   */
  public getYAxisLabel() {
    const key = `${this.translationNS}.yAxisLabel`
    if (this.tExists(key)) return this.tUnsafe(key)

    return this.getTitle()
  }

  private keyExistsInAnyForm(key: string) {
    const tExists = this.tExists
    return (
      tExists(key) ||
      tExists(`${key}_one`) ||
      tExists(`${key}_other`) ||
      tExists(`${key}_zero`)
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the sort field for grouped breakdown data
   */
  @computed
  public get sortOn(): SortOn {
    return this._options.sortOn ?? 'value'
  }

  /**
   * Determines whether the widget should attempt to load data
   */
  @computed
  public get shouldLoadData(): boolean {
    return this.hasOrganizations
  }

  /**
   * Gets the sort direction for grouped breakdown data
   */
  @computed
  public get sortDirection(): SortDirection {
    return this._options.sortDirection ?? 'desc'
  }

  /**
   * Determines whether the details returned from getDetails should be highlighted
   */
  @computed
  public get isDetailHighlighted(): boolean {
    return this.$entity?.isChangeGood === true
  }

  /**
   * Determines whether there is no data to display yet
   */
  @override
  @computed
  public get noDataToDisplayYet(): boolean {
    // Early return for no organizations
    if (!this.hasOrganizations) {
      return true
    }

    return (
      this.$entity !== null &&
      (this.$entity?.currentValue === undefined ||
        this.$entity?.currentValue === null)
    )
  }

  /**
   * Determines whether a chart was requested for this widget
   */
  @computed
  public get chartWasRequested(): boolean {
    return this.$request?.series !== undefined
  }

  /**
   * Gets the chart data for this widget
   */
  @computed
  public get chartData() {
    return this.$entity?.chartData
  }

  /**
   * Gets the breakdown data for this widget
   */
  @computed
  public get breakdownData() {
    return this.$entity?.breakdownData
  }

  /**
   * Gets the chart type for this widget
   */
  @computed
  public get chartType(): ChartType | undefined {
    if (!this.chartWasRequested || !this.chartData) return undefined
    return this._options.chartType
  }

  /**
   * Determines if the chart data is grouped data (ChartDataGroupByEntity)
   */
  @computed
  public get hasGroupedData(): boolean {
    return (
      this.chartWasRequested &&
      this.chartData !== undefined &&
      'supportsMultiSeries' in this.chartData &&
      this.chartData.supportsMultiSeries === true
    )
  }

  /**
   * Actions
   */

  /**
   * Private Methods
   */

  /**
   * Creates the request body for fetching KPI data
   */
  protected _createRequest(): DashboardDomain.DashboardKpiGetRequest {
    if (!this._options.operation) {
      throw new Error('KPI operation is required to create request')
    }

    const stores = this.rootStore.stores
    const dateRange = stores.dashboardStore.dateRangeForStorage
    const comparison = stores.dashboardStore.comparisonRange
    const organizationIds = stores.organizationFilterStore.ids || undefined

    const request: DashboardDomain.DashboardKpiGetRequest = {
      dateRange,
      operation: this._options.operation,
      organizationIds,
      comparison,
      series: { groupBy: this._options.groupSeriesBy },
      breakdown: true
    }

    return request
  }

  /**
   * Fetches widget data from the store using the provided request
   */
  protected async _fetchWidgetData(
    request: DashboardDomain.DashboardKpiGetRequest
  ): Promise<KPIResponseBodyEntity> {
    if (!this._options.id) {
      throw new Error('ID is required to fetch widget data')
    }

    return await this.rootStore.stores.dashboardStore.loadKPIData(
      this._options.id,
      request
    )
  }

  /**
   * Determines if the current date range falls within the same month and year
   */
  @computed
  private get _dateRangeIsWithinSameMonthAndYear(): boolean {
    const dateRange = this.$request?.dateRange
    if (!dateRange) return false

    const startDate = dateStringToNativeDate(dateRange.start)
    const endDate = dateStringToNativeDate(dateRange.end)

    return (
      startDate.getMonth() === endDate.getMonth() &&
      startDate.getFullYear() === endDate.getFullYear()
    )
  }

  /**
   * Determines the change status based on a numeric value
   */
  private _getChangeStatus = (value: number | null) => {
    if (value === null) return 'static' as const
    if (value > 0) return 'increase' as const
    if (value < 0) return 'decrease' as const
    return 'static' as const
  }

  /**
   * Gets the comparison change key based on the current custom range
   */
  private get _comparisonChangeKey() {
    switch (this.rootStore.stores.dashboardStore.standardDateRangeId) {
      case 'last-month':
        return 'percentChangeFromPreviousMonth' as const
      case 'last-quarter':
        return 'percentChangeFromPreviousQuarter' as const
      default:
        return undefined
    }
  }

  /**
   * Static Methods
   */
}
