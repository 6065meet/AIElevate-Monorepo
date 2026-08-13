import { DateTime } from 'luxon'
import { action, computed, makeObservable, observable, reaction } from 'mobx'
import { EhrConnectionRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { stringUtils } from '@/library-common-resources/utils/strings'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type {
  EhrConnectionColDef,
  EhrConnectionColumnField,
  EhrConnectionFilterKey,
  EhrConnectionUrlState,
  SortableEhrConnectionColumn
} from '@/src/components/routes/EhrConnectionRoute/schemas'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerStore } from '@/src/stores/DrawerStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig
} from '@/src/stores/GridStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { StepValidationResult } from '@/src/types/StepValidationResult'
import { getEhrVendorDisplayName } from '@/src/utils/ehrVendorDisplayName'
import { CreateOrganizationStore } from './CreateOrganizationStore'
import { COLUMNS_CONFIG } from './config'
import { EditOrganizationStore } from './EditOrganizationStore'
import {
  createEhrConnectionRowData,
  type EhrConnectionRowData
} from './EhrConnectionRowData'

const EHR_CONNECTION_LIST_PARAMS_FIELD_MAPPING = {
  columnIdToField: {
    name: 'name',
    system: 'ehr_vendor_id',
    updatedAt: 'updated_at',
    lastProcessedAt: 'last_processed_at',
    frequency: 'frequency',
    admins: 'administrators',
    database: 'database',
    description: 'description',
    status: 'status'
  },
  fieldToColumnId: {
    name: 'name',
    ehr_vendor_id: 'system',
    updated_at: 'updatedAt',
    last_processed_at: 'lastProcessedAt',
    frequency: 'frequency',
    administrators: 'admins',
    database: 'database',
    description: 'description',
    status: 'status'
  }
} as const

/**
 * Manages EHR connection table state and configuration
 */
export class EhrConnectionStore extends BaseDataGridStore<
  EhrConnectionRowData,
  EhrConnectionColumnField,
  SortableEhrConnectionColumn,
  EhrConnectionFilterKey,
  EhrConnectionUrlState
> {
  /**
   * Sortable fields handled by organizations ListParams endpoint.
   */
  static readonly SERVER_SORT_COLUMNS = [
    'name',
    'system',
    'updatedAt',
    'lastProcessedAt',
    'frequency',
    'admins',
    'database',
    'description',
    'status'
  ] as const

  static readonly SORT_COLUMNS = [
    ...EhrConnectionStore.SERVER_SORT_COLUMNS
  ] as const

  /**
   * Checks if a given field is sortable (static version)
   */
  static isSortableField(
    field: string
  ): field is (typeof EhrConnectionStore.SORT_COLUMNS)[number] {
    return EhrConnectionStore.SORT_COLUMNS.some(column => column === field)
  }

  /**
   * Checks if a given field is sortable on the server
   */
  static isServerSortableField(
    field: string
  ): field is (typeof EhrConnectionStore.SERVER_SORT_COLUMNS)[number] {
    return EhrConnectionStore.SERVER_SORT_COLUMNS.some(
      column => column === field
    )
  }

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *   routes.ehrConnection.columns.{field}
   * - hide: Set based on defaultVisible from COLUMNS_CONFIG
   */
  static processColumnDefinitions(
    columnDefs: EhrConnectionColDef[],
    t: UseTypedI18n['t']
  ): EhrConnectionColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? EhrConnectionStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-set hide based on defaultVisible from COLUMNS_CONFIG unless explicitly set
      if (processed.hide === undefined) {
        const fieldId = (processed.field || processed.colId) as
          | EhrConnectionColumnField
          | undefined
        if (fieldId) {
          const columnConfig = COLUMNS_CONFIG.find(c => c.id === fieldId)
          if (columnConfig) {
            processed.hide = !columnConfig.defaultVisible
          }
        }
      }

      // Auto-generate headerName from field if not already set
      if (processed.headerName === undefined) {
        if (processed.field) {
          const translationKey =
            `routes.ehrConnection.columns.${processed.field}` as const
          processed.headerName = t(translationKey)
        } else {
          switch (processed.colId) {
            case EhrConnectionRouteSelectors.columns.actions: {
              const translationKey =
                `routes.ehrConnection.columns.${processed.colId}` as const
              processed.headerName = t(translationKey)
              break
            }
          }
        }
      }

      return processed
    })
  }
  @observable private $isEdit: boolean = false
  @observable private $isTest: boolean = false
  @observable private $isDeleteModalOpen: boolean = false
  @observable private $isEhrNotesModalOpen: boolean = false
  @observable private $selectedOrganization: EhrConnectionRowData | null = null
  @observable private $isProcessing: boolean = false
  @observable private $hasDeleteError: boolean = false
  @observable private $ehrVendorData: EHRVendorDomain.EHRVendor[] = []
  @observable private $isEhrVendorLoading: boolean = false
  @observable private $ehrVendorError: Error | null = null
  @observable private $hasLoadedEhrVendorData: boolean = false

  private _hasInitializedOrganizationsSyncReaction: boolean = false
  private _loadEhrVendorDataPromise: Promise<void> | null = null
  private _initializeRouteDataPromise: Promise<void> | null = null

  /**
   * Drawer store for managing organization summary/edit drawer
   */
  public drawerStore: DrawerStore<EhrConnectionRowData>

  /**
   * Store for coordinating edit organization workflow
   */
  public readonly editOrganizationStore: EditOrganizationStore

  /**
   * Drawer store for managing create organization wizard
   */
  public createDrawerStore: DrawerStore<void>

  /**
   * Store for coordinating create organization workflow
   */
  public readonly createOrganizationStore: CreateOrganizationStore

  /**
   * Constructs a new EhrConnectionStore instance
   */
  constructor(rootStore: RootStore) {
    const config: BaseDataGridStoreConfig<
      EhrConnectionRowData,
      EhrConnectionFilterKey,
      EhrConnectionUrlState
    > = {
      gridName: 'ehrConnection',
      rowModelType: 'clientSide',
      filterPreferenceName: 'grid-filter-state-ehr-connection-v2',
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          name: 'names',
          system: 'systems',
          status: 'statuses',
          description: 'descriptions'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => [], // Columns created in component with translations
      filterConfigs: [],
      // Global search matches the organization name only; every other field is
      // covered by its dedicated filter (AI-14767).
      searchPlaceholder: rootStore.i18nHelpers.t(
        'routes.ehrConnection.searchPlaceholder'
      ),
      searchAriaLabel: rootStore.i18nHelpers.t(
        'routes.ehrConnection.searchAriaLabel'
      ),
      getRowId: params => params.data.id,
      customEmptyMessage: {
        title: rootStore.i18nHelpers.t('routes.ehrConnection.noRows.title')
      },
      showFilters: true,
      showSearch: true
    }

    super(rootStore, config)

    // Initialize drawer store for edit flow
    this.drawerStore = new DrawerStore<EhrConnectionRowData>(rootStore, {
      type: 'drawer',
      defaultPosition: 'right',
      closeRoute: '/ehr-connection/2'
    })

    // Initialize edit organization store
    this.editOrganizationStore = new EditOrganizationStore(rootStore, this)

    // Initialize drawer store for create flow
    this.createDrawerStore = new DrawerStore<void>(rootStore, {
      type: 'drawer',
      defaultPosition: 'right',
      closeRoute: '/ehr-connection/2'
    })

    // Initialize create organization store
    this.createOrganizationStore = new CreateOrganizationStore(rootStore, this)

    makeObservable(this)

    // Reset the create wizard whenever the create drawer closes so the form
    // is always fresh for the next open. Doing it here (on the store) rather
    // than in a component useEffect means React Fast Refresh / HMR remounts
    // never inadvertently reset in-progress form state.
    reaction(
      () => this.createDrawerStore.isOpen,
      isOpen => {
        if (!isOpen) {
          this.createOrganizationStore.reset()
          this.createOrganizationStore.resetCompletion()
        }
      }
    )

    // Reset the edit drawer session whenever it closes so transient connection
    // success/error UI never leaks into a future open for the same organization.
    // Persisted backend errors are re-hydrated from row data on the next open.
    reaction(
      () => this.drawerStore.isOpen,
      isOpen => {
        if (!isOpen) {
          this.editOrganizationStore.clear()
        }
      }
    )

    // Configure filter options now that `this` is fully initialized.
    // Uses fetchOptions for name/system/description (distinct values from loaded data)
    // and staticOptions for status (full enum, always present regardless of data).
    const TRANS_FILTERS = 'routes.ehrConnection.filters' as const
    this.setOptions({
      filterConfigs: [
        {
          filterKey: 'name',
          lang: {
            placeholder: this.t(`${TRANS_FILTERS}.name.placeholder`),
            selectedCountLabel: ({ count }) =>
              this.t(`${TRANS_FILTERS}.name.selectedCountLabel`, { count }),
            totalCountLabel: ({ count }) =>
              this.tPlural(`${TRANS_FILTERS}.name.totalCountLabel`, { count }),
            activeFilterLabel: ({ count, firstLabel }) =>
              this.tPlural(`${TRANS_FILTERS}.name.activeFilterLabel`, {
                count,
                first: firstLabel ?? ''
              })
          },
          fetchOptions: async (searchTerm: string) => {
            const lower = searchTerm.toLowerCase()
            return [
              ...new Set(
                this.clientSideSourceData
                  .map(r => r.name)
                  .filter(Boolean)
                  .filter(n => !lower || n.toLowerCase().includes(lower))
              )
            ]
              .sort()
              .map(n => ({ label: n, value: n }))
          }
        },
        {
          filterKey: 'system',
          lang: {
            placeholder: this.t(`${TRANS_FILTERS}.system.placeholder`),
            selectedCountLabel: ({ count }) =>
              this.t(`${TRANS_FILTERS}.system.selectedCountLabel`, { count }),
            totalCountLabel: ({ count }) =>
              this.tPlural(`${TRANS_FILTERS}.system.totalCountLabel`, {
                count
              }),
            activeFilterLabel: ({ count, firstLabel }) =>
              this.tPlural(`${TRANS_FILTERS}.system.activeFilterLabel`, {
                count,
                first: firstLabel ?? ''
              })
          },
          fetchOptions: async (searchTerm: string) => {
            const lower = searchTerm.toLowerCase()
            return [
              ...new Set(
                this.clientSideSourceData
                  .map(r => r.system)
                  .filter(Boolean)
                  .filter(s => !lower || s.toLowerCase().includes(lower))
              )
            ]
              .sort()
              .map(s => ({ label: s, value: s }))
          }
        },
        {
          filterKey: 'status',
          lang: {
            placeholder: this.t(`${TRANS_FILTERS}.status.placeholder`),
            selectedCountLabel: ({ count }) =>
              this.t(`${TRANS_FILTERS}.status.selectedCountLabel`, { count }),
            totalCountLabel: ({ count }) =>
              this.tPlural(`${TRANS_FILTERS}.status.totalCountLabel`, {
                count
              }),
            activeFilterLabel: ({ count, firstLabel }) =>
              this.tPlural(`${TRANS_FILTERS}.status.activeFilterLabel`, {
                count,
                first: firstLabel ?? ''
              })
          },
          // Show all enum values so users can filter for any status, even if
          // it isn't currently present in the loaded data.
          staticOptions: (
            ['healthy', 'disabled', 'error', 'unknown'] as const
          ).map(status => ({
            label: this.t(
              `routes.ehrConnection.createOrganization.statuses.${status}`
            ),
            value: status
          }))
        },
        {
          filterKey: 'description',
          lang: {
            placeholder: this.t(`${TRANS_FILTERS}.description.placeholder`),
            selectedCountLabel: ({ count }) =>
              this.t(`${TRANS_FILTERS}.description.selectedCountLabel`, {
                count
              }),
            totalCountLabel: ({ count }) =>
              this.tPlural(`${TRANS_FILTERS}.description.totalCountLabel`, {
                count
              }),
            activeFilterLabel: ({ count, firstLabel }) =>
              this.tPlural(`${TRANS_FILTERS}.description.activeFilterLabel`, {
                count,
                first: firstLabel ?? ''
              })
          },
          fetchOptions: async (searchTerm: string) => {
            const lower = searchTerm.toLowerCase()
            return [
              ...new Set(
                this.clientSideSourceData
                  .map(r => r.description)
                  .filter(Boolean)
                  .filter(d => !lower || d.toLowerCase().includes(lower))
              )
            ]
              .sort()
              .map(d => ({ label: d, value: d }))
          }
        }
      ]
    })
  }

  /**
   * Public Methods
   */

  /**
   * Fetches rows from organizations ListParams endpoint.
   */
  protected async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: EhrConnectionRowData[]; totalRows: number }> {
    const selectedFilters = this._getServerSideFilters()
    const serverSortModel = this._getServerSideSortModel()

    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      searchExtraAlternatives: this.searchExtraAlternatives,
      selectedFilters,
      sortModel: serverSortModel,
      fieldMapping: EHR_CONNECTION_LIST_PARAMS_FIELD_MAPPING
    })

    const response =
      await this.environment.restService.getOrganizationListWithListParams(
        queryParams
      )

    const rows = this.mapOrganizationDataToRows(response.data)

    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      rows.length
    )

    return { rows, totalRows }
  }

  /**
   * Overrides the record count label to use "connections" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total connections"
    return this.tPlural('routes.ehrConnection.recordCount.totalConnections', {
      count
    })
  }

  /**
   * Maps organization data to table row format
   */
  mapOrganizationDataToRows(
    organizationData: OrganizationDomain.OrganizationSummary[]
  ): EhrConnectionRowData[] {
    return this.mapOrganizationEntitiesToRows(
      organizationData.map(organization =>
        OrganizationEntity.fromApiData(organization)
      )
    )
  }

  mapOrganizationEntitiesToRows(
    organizationEntities: OrganizationEntity[]
  ): EhrConnectionRowData[] {
    return organizationEntities.map(organization =>
      this._createRowData(organization)
    )
  }

  /**
   * Builds a grid row from an organization entity, resolving the System column
   * to the translated vendor display name (raw backend name as fallback).
   */
  private _createRowData(entity: OrganizationEntity): EhrConnectionRowData {
    const { tUnsafe } = this.rootStore.i18nHelpers
    const notSpecifiedLabel = tUnsafe('common.labels.notSpecified')

    return createEhrConnectionRowData(
      entity,
      notSpecifiedLabel,
      getEhrVendorDisplayName(
        tUnsafe,
        entity.ehrVendorId,
        entity.getSystemName(notSpecifiedLabel)
      )
    )
  }

  /**
   * Returns organization rows suitable for edit/test flows.
   * Falls back to client rowData for compatibility in tests and legacy paths.
   */
  get organizationRows(): EhrConnectionRowData[] {
    if (this.clientSideSourceData.length > 0) {
      return this.clientSideSourceData
    }

    return this.$rowData ?? []
  }

  /**
   * Finds an organization row by id from the available source rows.
   */
  getOrganizationById(
    organizationId: string
  ): EhrConnectionRowData | undefined {
    return this.organizationRows.find(org => org.id === organizationId)
  }

  /**
   * Validates onboarding step
   */
  validateOnboardingStep(
    organizationData?: OrganizationEntity[]
  ): StepValidationResult {
    if (!organizationData || organizationData.length === 0) {
      return {
        isValid: false,
        errorMessage: this.t(
          'routes.onboarding.steps.create_organization.validation.required'
        )
      }
    }

    return { isValid: true }
  }

  /**
   * Saves onboarding step
   */
  async saveOnboardingStep(): Promise<boolean> {
    return true
  }

  /**
   * Checks for unsaved changes in onboarding step
   */
  hasUnsavedOnboardingChanges(): boolean {
    return false
  }

  /**
   * Formats a date for display
   */
  formatDateForDisplay(dateString: string): string {
    return this._formatDate(dateString)
  }

  /**
   * Checks if a status indicates disabled state
   */
  isStatusDisabled(status?: OrganizationDomain.OrganizationStatus): boolean {
    return this._isStatusDisabled(status)
  }

  /**
   * Gets formatted frequency display text
   */
  getFormattedFrequency(frequency: string): string {
    if (typeof frequency !== 'string' || frequency.length === 0) {
      return this.t('common.labels.notConfigured')
    }

    return stringUtils.capitalize(frequency)
  }

  /**
   * Gets status CSS classes for styling
   */
  getStatusClasses(status: OrganizationDomain.OrganizationStatus): string {
    let className = 'text-bold '

    // Semantic status tokens are mode-aware, so no dark: overrides are needed
    switch (status.toLowerCase()) {
      case 'healthy':
        className += 'text-token-success-text bg-token-success-bg'
        break
      case 'error':
        className += 'text-token-error-text bg-token-error-bg'
        break
      default:
        className += 'text-token-neutral-text bg-token-neutral-bg-50'
    }

    return className
  }

  /**
   * Gets status label for display
   */
  getStatusLabel(status: string): string {
    return this.rootStore.i18nHelpers.tUnsafe(
      `routes.ehrConnection.createOrganization.statuses.${status}`
    )
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current edit state
   */
  @computed
  get isEdit(): boolean {
    return this.$isEdit
  }

  /**
   * Gets the current test state
   */
  @computed
  get isTest(): boolean {
    return this.$isTest
  }

  /**
   * Gets the delete modal open state
   */
  @computed
  get isDeleteModalOpen(): boolean {
    return this.$isDeleteModalOpen
  }

  /**
   * Gets the EHR notes modal open state
   */
  @computed
  get isEhrNotesModalOpen(): boolean {
    return this.$isEhrNotesModalOpen
  }

  /**
   * Gets the selected organization
   */
  @computed
  get selectedOrganization(): EhrConnectionRowData | null {
    return this.$selectedOrganization
  }

  /**
   * Gets the processing state
   */
  @computed
  get isProcessing(): boolean {
    return this.$isProcessing
  }

  /**
   * Gets the delete error state
   */
  @computed
  get hasDeleteError(): boolean {
    return this.$hasDeleteError
  }

  /**
   * Gets the EHR vendor data
   */
  @computed
  get ehrVendorData(): EHRVendorDomain.EHRVendor[] {
    return this.$ehrVendorData
  }

  /**
   * Gets the EHR vendor loading state
   */
  @computed
  get isEhrVendorLoading(): boolean {
    return this.$isEhrVendorLoading
  }

  /**
   * Gets the EHR vendor error state
   */
  @computed
  get ehrVendorError(): Error | null {
    return this.$ehrVendorError
  }

  /**
   * Actions
   */

  /**
   * Updates row data with new or modified organization
   */
  @action
  updateRowDataWithOrganization(
    data: OrganizationDomain.OrganizationUpdateResponse,
    connections?: ConnectionDomain.ConnectionResponse[]
  ): void {
    const organizationData = this._createRowData(
      OrganizationEntity.fromApiData(
        EhrConnectionStore.toOrganizationSummary(data, connections)
      )
    )
    const currentData = this.$clientSideSourceData ?? this.$rowData ?? []
    const filteredData = currentData.filter(org => org.id !== data.id)

    this._replaceOrganizationRows([organizationData, ...filteredData])
  }

  /**
   * Mutation responses intentionally omit embedded connections, while table row
   * rendering still consumes the broader organization summary shape. Callers
   * that already know the connections just created/updated (e.g.
   * CreateOrganizationStore) can pass them in so the row doesn't briefly
   * render with connection-derived fields (frequency, etc.) missing.
   */
  private static toOrganizationSummary(
    data: OrganizationDomain.OrganizationUpdateResponse,
    connections?: ConnectionDomain.ConnectionResponse[]
  ): OrganizationDomain.OrganizationSummaryGetResponse {
    const summaryCandidate =
      data.status === 'error' && !data.error_code
        ? { ...data, error_code: 'backend_error' as const }
        : data

    return OrganizationDomain.validators.OrganizationSummaryGetResponseSchema.parse(
      connections?.length
        ? { ...summaryCandidate, connections }
        : summaryCandidate
    )
  }

  /**
   * Removes organization from row data
   */
  @action
  removeOrganizationFromRowData(organizationId: string): void {
    const currentData = this.$clientSideSourceData ?? this.$rowData ?? []

    this._replaceOrganizationRows(
      currentData.filter(org => org.id !== organizationId)
    )
  }

  private _replaceOrganizationRows(data: EhrConnectionRowData[]): void {
    if (this.$clientSideSourceData !== undefined) {
      this.setClientSideSourceData(data)
      return
    }

    this.setRowData(data)
  }

  /**
   * Sets the edit state
   */
  @action
  private _setIsEdit(isEdit: boolean): void {
    this.$isEdit = isEdit
  }

  /**
   * Sets the test state
   */
  @action
  private _setIsTest(isTest: boolean): void {
    this.$isTest = isTest
  }

  /**
   * Sets the delete modal open state
   */
  @action
  private _setIsDeleteModalOpen(isOpen: boolean): void {
    this.$isDeleteModalOpen = isOpen
  }

  /**
   * Sets the EHR notes modal open state
   */
  @action
  private _setIsEhrNotesModalOpen(isOpen: boolean): void {
    this.$isEhrNotesModalOpen = isOpen
  }

  /**
   * Sets the selected organization
   */
  @action
  private _setSelectedOrganization(
    organization: EhrConnectionRowData | null
  ): void {
    this.$selectedOrganization = organization
  }

  /**
   * Updates the selected organization with new data
   */
  @action
  updateSelectedOrganization(
    updates: Partial<
      Omit<OrganizationDomain.OrganizationSummaryGetResponse, 'connection'>
    > & {
      connection?: Partial<ConnectionDomain.ConnectionGetResponse>
    }
  ): void {
    if (!this.$selectedOrganization) return

    const updatedEntity =
      this.$selectedOrganization.organizationEntity.withUpdates(updates)
    this.$selectedOrganization = this._createRowData(updatedEntity)
  }

  /**
   * Sets the processing state
   */
  @action
  private _setIsProcessing(isProcessing: boolean): void {
    this.$isProcessing = isProcessing
  }

  /**
   * Sets the delete error state
   */
  @action
  private _setHasDeleteError(hasError: boolean): void {
    this.$hasDeleteError = hasError
  }

  /**
   * Sets the full (unfiltered) row data and applies any active filters.
   * Invalidates filter option caches so pickers reflect the latest distinct values.
   */
  @action
  setClientSideRowData(data: EhrConnectionRowData[]): void {
    this.setClientSideSourceData(data)
  }

  /**
   * Implements the generic BaseDataGridStore client-side filtering hook.
   * The base class recomputes displayed rows automatically when selected filters change.
   */
  protected override filterClientSideRows(
    data: EhrConnectionRowData[]
  ): EhrConnectionRowData[] {
    let result = data

    const nameFilter = this.$selectedFilters.name
    if (nameFilter && nameFilter.length > 0) {
      result = result.filter(row => nameFilter.includes(row.name))
    }

    const systemFilter = this.$selectedFilters.system
    if (systemFilter && systemFilter.length > 0) {
      result = result.filter(row => systemFilter.includes(row.system))
    }

    const descriptionFilter = this.$selectedFilters.description
    if (descriptionFilter && descriptionFilter.length > 0) {
      result = result.filter(row => descriptionFilter.includes(row.description))
    }

    const statusFilter = this.$selectedFilters.status
    if (statusFilter && statusFilter.length > 0) {
      result = result.filter(row => statusFilter.includes(row.status))
    }

    return result
  }

  /**
   * Restricts global search matching to the organization name. Vendor, status,
   * description, etc. are intentionally excluded — each has a dedicated filter
   * (AI-14767).
   */
  protected override getClientSideSearchableText(
    row: EhrConnectionRowData
  ): string {
    return row.name
  }

  /**
   * Sets the EHR vendor data
   */
  @action
  setEhrVendorData(data: EHRVendorDomain.EHRVendor[]): void {
    this.$ehrVendorData = data
    this.$hasLoadedEhrVendorData = true
  }

  /**
   * Initializes route prerequisites needed before the grid can render.
   * Safe to call repeatedly from route mount effects.
   */
  async initializeRouteData(): Promise<void> {
    this._initializeOrganizationsSyncReaction()

    // Capture before init so we know whether this is a revisit.
    const isRevisit = this.stores.organizationsStore.hasLoaded

    if (this._initializeRouteDataPromise) {
      return this._initializeRouteDataPromise
    }

    this.gridLoader.setIsLoading(true)

    this._initializeRouteDataPromise = this._performInitializeRouteData()

    try {
      await this._initializeRouteDataPromise
    } finally {
      this._initializeRouteDataPromise = null
    }

    // On tab revisits the data was already loaded, so fire a silent background
    // refetch so the grid reflects any changes (role demotions, deletions, etc.)
    // made while on other tabs. The existing reaction picks up the new data.
    if (isRevisit) {
      void this.stores.organizationsStore.refetchOrganizations()
    }
  }

  /**
   * Initializes the organizations synchronization reaction once.
   * This must not run in the constructor because `this.stores` can be
   * unavailable while RootStore is still instantiating all stores.
   */
  private _initializeOrganizationsSyncReaction(): void {
    if (this._hasInitializedOrganizationsSyncReaction) {
      return
    }

    this._hasInitializedOrganizationsSyncReaction = true

    // Keep grid data synchronized with organizations source-of-truth.
    // This covers first load, polling refreshes, and mutation-driven refetches.
    reaction(
      () => ({
        organizations: this.stores.organizationsStore.allOrganizations,
        organizationsError:
          this.stores.organizationsStore.organizationsDataError,
        hasLoadedEhrVendors: this.$hasLoadedEhrVendorData
      }),
      ({ organizations, organizationsError, hasLoadedEhrVendors }) => {
        if (organizationsError) {
          this.gridLoader.setError(organizationsError)
          return
        }

        if (!hasLoadedEhrVendors || organizations === null) {
          return
        }

        // Clear any stale loader error from transient failures before syncing.
        this.gridLoader.reset()
        this._syncRowsFromOrganizationEntities(organizations)
      }
    )
  }

  /**
   * Loads EHR vendor data once, with in-flight request deduping.
   */
  async loadEhrVendorData(): Promise<void> {
    if (this.$hasLoadedEhrVendorData) {
      return
    }

    if (this._loadEhrVendorDataPromise) {
      return this._loadEhrVendorDataPromise
    }

    this._setEhrVendorLoading(true)
    this._setEhrVendorError(null)

    this._loadEhrVendorDataPromise = (async () => {
      try {
        const vendors = await this.environment.restService.getEhrVendorData({})
        this.setEhrVendorData(vendors)
      } catch (error) {
        const resolvedError =
          error instanceof Error ? error : new Error(String(error))
        this._setEhrVendorError(resolvedError)
        throw resolvedError
      } finally {
        this._setEhrVendorLoading(false)
      }
    })()

    try {
      await this._loadEhrVendorDataPromise
    } finally {
      this._loadEhrVendorDataPromise = null
    }
  }

  /**
   * Opens the create organization modal
   */
  @action
  openCreateModal(): void {
    this._setIsEdit(false)
    this._setIsTest(false)
  }

  /**
   * Opens the edit modal for a specific organization
   */
  @action
  openEditModal(organization: EhrConnectionRowData): void {
    this._setSelectedOrganization(organization)
    this._setIsEdit(true)
    this._setIsTest(false)
  }

  /**
   * Opens the test modal for a specific organization
   */
  @action
  openTestModal(organization: EhrConnectionRowData): void {
    this._setSelectedOrganization(organization)
    this._setIsEdit(false)
    this._setIsTest(true)
  }

  /**
   * Opens the delete modal for a specific organization
   */
  @action
  openDeleteModal(organization: EhrConnectionRowData): void {
    this._setSelectedOrganization(organization)
    this._setHasDeleteError(false)
    this._setIsDeleteModalOpen(true)
  }

  /**
   * Closes the delete modal and resets related state
   */
  @action
  closeDeleteModal(): void {
    this._setIsDeleteModalOpen(false)
    this._setSelectedOrganization(null)
  }

  /**
   * Opens the EHR notes modal for a specific organization
   */
  @action
  openEhrNotesModal(organization: EhrConnectionRowData): void {
    this._setSelectedOrganization(organization)
    this._setIsEhrNotesModalOpen(true)
  }

  /**
   * Closes the EHR notes modal
   */
  @action
  closeEhrNotesModal(): void {
    this._setIsEhrNotesModalOpen(false)
  }

  /**
   * Sets the processing state
   */
  @action
  setIsProcessing(isProcessing: boolean): void {
    this._setIsProcessing(isProcessing)
  }

  /**
   * Sets the delete error state
   */
  @action
  setHasDeleteError(hasError: boolean): void {
    this._setHasDeleteError(hasError)
  }

  /**
   * Private Methods
   */

  /**
   * Formats a date string to a localized format
   */
  private _formatDate(dateString: string): string {
    try {
      let dateTime: DateTime

      if (dateString.includes('T') || dateString.includes('-')) {
        dateTime = DateTime.fromISO(dateString)
      } else {
        dateTime = DateTime.fromJSDate(new Date(dateString))
      }

      if (dateTime.isValid) {
        return dateTime.toFormat('MM/dd/yyyy, h:mm a')
      }

      this.logger.warn(
        `[EhrConnectionStore] Invalid date string: '${dateString}'`
      )

      return dateString
    } catch (error) {
      this.logger.error('Date parsing failed:', error)
      return dateString
    }
  }

  /**
   * Checks if status indicates disabled state
   */
  private _isStatusDisabled(
    status?: OrganizationDomain.OrganizationStatus
  ): boolean {
    return isDefined(status) && status !== 'healthy' && status !== 'error'
  }

  /**
   * Converts grid filters to ListParams-supported filter fields.
   * EHR system filters are normalized to vendor IDs for backend matching.
   */
  private _getServerSideFilters(): Partial<
    Record<EhrConnectionFilterKey, string[]>
  > {
    const filters: Partial<Record<EhrConnectionFilterKey, string[]>> = {
      ...this.selectedFilters
    }

    const systemFilters = filters.system
    if (systemFilters && systemFilters.length > 0) {
      const { tUnsafe } = this.rootStore.i18nHelpers
      filters.system = systemFilters.map(value => {
        const normalized = value.trim().toLowerCase()
        const vendorById = this.$ehrVendorData.find(
          vendor => vendor.id.toLowerCase() === normalized
        )
        if (vendorById) return vendorById.id

        // Filter values hold display names, which may be the translated vendor
        // name rather than the raw backend name — match against both.
        const vendorByName = this.$ehrVendorData.find(
          vendor =>
            vendor.name.toLowerCase() === normalized ||
            getEhrVendorDisplayName(
              tUnsafe,
              vendor.id,
              vendor.name
            ).toLowerCase() === normalized
        )
        return vendorByName?.id ?? value
      })
    }

    return filters
  }

  /**
   * Returns a supported server-side sort model or undefined when unsupported.
   */
  private _getServerSideSortModel():
    | { colId: SortableEhrConnectionColumn; sort: 'asc' | 'desc' }
    | undefined {
    if (!this.sortModel) {
      return undefined
    }

    return EhrConnectionStore.isServerSortableField(this.sortModel.colId)
      ? this.sortModel
      : undefined
  }

  /**
   * Runs route initialization and propagates failures to gridLoader
   * so DataGrid renders standard loader error state.
   */
  private async _performInitializeRouteData(): Promise<void> {
    try {
      await Promise.all([
        this.stores.organizationsStore.init(),
        this.loadEhrVendorData()
      ])

      if (this.stores.organizationsStore.organizationsDataError) {
        throw this.stores.organizationsStore.organizationsDataError
      }

      const organizations = this.stores.organizationsStore.allOrganizations
      if (organizations === null) {
        throw new Error('Organizations data is not available')
      }

      this._syncRowsFromOrganizationEntities(organizations)
    } catch (error) {
      this.gridLoader.setError(error)
    }
  }

  /**
   * Synchronizes grid rows from organizations source-of-truth.
   */
  private _syncRowsFromOrganizationEntities(
    organizations: OrganizationEntity[]
  ): void {
    const mappedData = this.mapOrganizationEntitiesToRows(organizations)
    this.setClientSideRowData(mappedData)
  }

  @action
  private _setEhrVendorLoading(isLoading: boolean): void {
    this.$isEhrVendorLoading = isLoading
  }

  @action
  private _setEhrVendorError(error: Error | null): void {
    this.$ehrVendorError = error
  }

  /**
   * Static Methods
   */

  /**
   * Generates valid time values at 30-minute intervals
   */
  static generateValidTimeValues(): string[] {
    const validTimes: string[] = []

    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const dt = DateTime.fromObject({ hour, minute })
        validTimes.push(dt.toFormat('HH:mm'))
      }
    }

    return validTimes
  }

  /**
   * Validates and normalizes time values
   */
  static validateAndNormalizeTime(timeValue: string): string {
    if (!timeValue) return '00:00'

    const timeOnly =
      timeValue.split(':').length === 3 ? timeValue.slice(0, 5) : timeValue

    const validTimes = EhrConnectionStore.generateValidTimeValues()

    if (validTimes.includes(timeOnly)) {
      return timeOnly
    }

    console.error(
      `[EhrConnectionStore] Invalid time value: '${timeValue}' normalized to '00:00'`
    )

    return '00:00'
  }

  /**
   * Generates time options at 30-minute intervals
   */
  static generateTimeOptions(
    locale?: string
  ): { value: string; display: string }[] {
    const options: { value: string; display: string }[] = []
    const validTimeValues = EhrConnectionStore.generateValidTimeValues()

    for (const timeValue of validTimeValues) {
      const [hour, minute] = timeValue.split(':').map(Number)
      const dt = DateTime.fromObject({ hour, minute }, { locale })
      const timeDisplay = dt.toLocaleString(DateTime.TIME_SIMPLE)

      options.push({ value: timeValue, display: timeDisplay })
    }

    return options
  }
}
