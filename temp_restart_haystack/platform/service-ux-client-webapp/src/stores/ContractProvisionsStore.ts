import { action, computed, makeObservable, observable } from 'mobx'
import { extractDistinctValues } from '@/library-common-resources/validators/domains/Common/entities/listParams'
import {
  ContractDomain,
  ContractProvisionFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_PROVISIONS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractProvisionColDef,
  ContractProvisionColumnField,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState,
  SortableProvisionColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractProvisionsRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'
import { ContractProvisionEntity } from '@/src/entities/ContractProvisionEntity'
import { ContractProvisionResponseEntity } from '@/src/entities/ContractProvisionResponseEntity'
import {
  NewContractProvisionEntity,
  type ProvisionFormField,
  type ProvisionValidationError
} from '@/src/entities/NewContractProvisionEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { DrawerStore } from '@/src/stores/DrawerStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import {
  BaseDataGridStore,
  type BaseDataGridStoreConfig,
  type DataGridFilterConfig,
  type FilterLanguageContext
} from './GridStore'

/**
 * Field validation state (for individual field error display)
 */
export interface ProvisionFieldValidation {
  isInvalid: boolean
  errorMessage: string
}

/**
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY: Record<ContractProvisionFilterKey, boolean> = {
  id: false,
  payerId: false,
  plan: true,
  description: false,
  contractId: false
}

/**
 * Store for managing contract provisions table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractProvisionsStore extends BaseDataGridStore<
  ContractProvisionEntity,
  ContractProvisionColumnField,
  SortableProvisionColumn,
  ContractProvisionFilterKey,
  ContractProvisionsUrlState
> {
  private readonly _contractId: string

  public readonly drawerStore: DrawerStore<ContractProvisionEntity>

  /**
   * Drawer form observables
   * These manage the state of the provision being created or edited
   */
  @observable private $drawerProvisionId: string | null = null
  @observable private $drawerPlanType: string = ''
  @observable private $drawerDescription: string = ''
  @observable private $drawerPayerId: string = ''
  @observable private $drawerValidationErrors: Partial<
    Record<ProvisionFormField, string>
  > = {}
  @observable private $drawerJustSaved: boolean = false

  // Track initial state for unsaved changes detection
  private drawerInitialState: {
    planType: string
    description: string
  } = {
    planType: '',
    description: ''
  }

  /** Provision loaders */
  public readonly provisionLoader = new LoaderStore(this.rootStore)
  public readonly provisionSaver = new LoaderStore(this.rootStore)
  public readonly provisionDeleter = new LoaderStore(this.rootStore)

  /** Track in-flight requests to prevent duplicate concurrent API calls */
  private _inFlightProvisionRequests = new Map<
    string,
    Promise<ContractProvisionEntity>
  >()

  /**
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = CONTRACT_PROVISIONS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   * @param field - The field name to check
   * @returns True if the field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractProvisionsStore.SORT_COLUMNS)[number] {
    return ContractProvisionsStore.SORT_COLUMNS.includes(
      field as (typeof ContractProvisionsStore.SORT_COLUMNS)[number]
    )
  }

  /**
   * Constructs a new ContractProvisionsStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    /**
     * Initialize Grid configuration.
     */

    const config: BaseDataGridStoreConfig<
      ContractProvisionEntity,
      ContractProvisionFilterKey,
      ContractProvisionsUrlState
    > = {
      gridName: 'contractProvisions',
      rowModelType: 'serverSide', // Use server-side row model for filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contract-provisions',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          plan: 'plan',
          description: 'description'
        },
        sortUrlKey: 'sort',
        sortOrderUrlKey: 'sortOrder'
      },
      createColumnDefinitions: () => {
        // Column definitions will be created dynamically with translations
        // This is a placeholder that returns empty array
        // Actual columns are created in the component with translations
        return []
      },
      filterConfigs: ContractProvisionsStore._createFilterConfigs(
        rootStore,
        contractId
      ),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.provisions.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.provisions.search.ariaLabel'
      ),
      getRowId: (params: { data: ContractProvisionEntity }) => params.data.id,
      customEmptyMessage: {
        title: t(
          'routes.truePay.contractDetails.contractId.provisions.emptyState.title'
        )
      }
    }

    super(rootStore, config)

    this._contractId = contractId

    /**
     * Initialize DrawerStore routes.
     */

    const baseProvisionsPath = rootStore.router.buildLocation({
      to: ROUTES.TRUE_PAY_CONTRACT_PROVISIONS,
      params: { contractId }
    }).href

    this.drawerStore = new DrawerStore<ContractProvisionEntity>(rootStore, {
      type: 'drawer',
      closeRoute: baseProvisionsPath
    })

    // Initialize MobX observables and actions
    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Drawer Form Management Methods
   */

  /**
   * Sets the plan type for the drawer form
   */
  @action
  setDrawerPlanType(value: string): void {
    this.$drawerPlanType = value
    this.clearDrawerValidationError('planType')
  }

  /**
   * Sets the description for the drawer form
   */
  @action
  setDrawerDescription(value: string): void {
    this.$drawerDescription = value
    this.clearDrawerValidationError('description')
  }

  /**
   * Sets the payer ID for the drawer form
   */
  @action
  setDrawerPayerId(value: string): void {
    this.$drawerPayerId = value
    this.clearDrawerValidationError('payer')
  }

  /**
   * Initializes the drawer form for creating a new provision
   */
  @action
  initializeDrawerForm(payerId: string): void {
    this.$drawerProvisionId = null
    this.$drawerPlanType = ''
    this.$drawerDescription = ''
    this.$drawerPayerId = payerId
    this.$drawerValidationErrors = {}
    this.$drawerJustSaved = false
    this.captureDrawerInitialState()
  }

  /**
   * Populates the drawer form from an existing provision for editing
   */
  @action
  populateDrawerFromProvision(
    provision: ContractDomain.ContractProvision
  ): void {
    this.$drawerProvisionId = provision.id ?? null
    this.$drawerPlanType = provision.plan_type
    this.$drawerDescription = provision.description
    this.$drawerPayerId = provision.payer_id
    this.$drawerValidationErrors = {}
    this.$drawerJustSaved = false
    this.captureDrawerInitialState()
  }

  /**
   * Captures the current drawer form state as the initial state for change tracking
   * Public so it can be called after successful save to mark form as "saved"
   */
  @action
  captureDrawerInitialState(): void {
    this.drawerInitialState = {
      planType: this.$drawerPlanType,
      description: this.$drawerDescription
    }
  }

  /**
   * Updates the drawer store data with a fresh provision entity after save
   * This ensures the drawer reflects the latest data from the server
   */
  @action
  updateDrawerData(provision: ContractProvisionEntity): void {
    this.drawerStore.setData(provision)
    // Update the form with the latest data
    this.populateDrawerFromProvision(provision.raw)
  }

  /**
   * Marks the drawer form as just saved successfully
   * This prevents unsaved changes prompt during navigation after save
   */
  @action
  markAsSaved(): void {
    this.$drawerJustSaved = true
  }

  /**
   * Resets the drawer form to initial state
   */
  @action
  resetDrawerForm(): void {
    this.$drawerProvisionId = null
    this.$drawerPlanType = ''
    this.$drawerDescription = ''
    this.$drawerValidationErrors = {}
    this.$drawerJustSaved = false
    this.drawerInitialState = {
      planType: '',
      description: ''
    }
    // Keep payerId as it's typically set from parent context
  }

  /**
   * Validates the drawer form and updates field validation
   * Returns validation errors array
   */
  @action
  validateDrawerForm(): ProvisionValidationError[] {
    const dto = this._createDTOFromDrawerState()
    const errors = dto.validate(this.t)

    // Convert array to object for storage
    this.$drawerValidationErrors = {}
    for (const error of errors) {
      this.$drawerValidationErrors[error.field] = error.message
    }

    return errors
  }

  /**
   * Gets the error message for a specific drawer form field
   */
  getDrawerFieldError(field: ProvisionFormField): string {
    return this.$drawerValidationErrors[field] ?? ''
  }

  /**
   * Clears all drawer form validation errors
   */
  @action
  clearDrawerErrors(): void {
    this.$drawerValidationErrors = {}
  }

  /**
   * Clears validation error for a specific drawer form field
   */
  @action
  private clearDrawerValidationError(field: ProvisionFormField): void {
    delete this.$drawerValidationErrors[field]
  }

  /**
   * Gets the validation state for drawer form fields
   */
  @computed
  get drawerFieldValidation(): Record<
    ProvisionFormField,
    ProvisionFieldValidation
  > {
    return {
      planType: {
        isInvalid: this.getDrawerFieldError('planType') !== '',
        errorMessage: this.getDrawerFieldError('planType')
      },
      description: {
        isInvalid: this.getDrawerFieldError('description') !== '',
        errorMessage: this.getDrawerFieldError('description')
      },
      payer: {
        isInvalid: this.getDrawerFieldError('payer') !== '',
        errorMessage: this.getDrawerFieldError('payer')
      }
    }
  }

  /**
   * Checks if the drawer form has unsaved changes
   */
  @computed
  get drawerHasUnsavedChanges(): boolean {
    // If we just saved successfully, don't show unsaved changes prompt
    if (this.$drawerJustSaved) {
      return false
    }
    return (
      this.$drawerPlanType !== this.drawerInitialState.planType ||
      this.$drawerDescription !== this.drawerInitialState.description
    )
  }

  /**
   * Determines if the drawer save button should be disabled
   * Disabled only when currently saving
   */
  @computed
  get drawerIsSaveButtonDisabled(): boolean {
    return this.provisionSaver.isLoading
  }

  /**
   * Checks if the drawer form is in edit mode
   */
  @computed
  get drawerIsEditMode(): boolean {
    return this.$drawerProvisionId !== null
  }

  /**
   * Creates or updates a contract provision from current drawer form state
   * @throws Error if API call fails or validation fails
   */
  async saveDrawerProvision(): Promise<void> {
    const dto = this._createDTOFromDrawerState()

    if (!dto.isValid()) {
      throw new Error('Invalid provision data')
    }

    this.provisionSaver.setIsLoading(true)

    try {
      if (this.$drawerProvisionId) {
        // Update existing provision
        await this._updateProvision()
      } else {
        // Create new provision
        await this._createProvision()
      }
      // mark as saved to prevent unsaved changes prompt
      this.markAsSaved()
      // Refresh the grid to show the new/updated provision
      await this.refreshGrid()
    } catch (error) {
      this.logger.error('Failed to save provision:', error)
      throw error
    } finally {
      this.provisionSaver.setIsLoading(false)
    }
  }

  /**
   * Creates a new contract provision from the drawer form data
   * @returns The created provision entity
   * @throws Error if API call fails or validation fails
   */
  private async _createProvision(): Promise<ContractProvisionEntity> {
    const dto = this._createDTOFromDrawerState()

    if (!dto.isValid()) {
      throw new Error('Invalid provision data')
    }

    const payload = dto.toPayload()

    try {
      // Call the API to create the provision
      const createdProvision =
        await this.environment.contractsRestService.createContractProvision(
          payload
        )

      const provisionEntity = new ContractProvisionEntity(createdProvision)

      // Update the drawer data with the fresh entity
      this.updateDrawerData(provisionEntity)

      // Mark as saved to bypass unsaved changes prompt
      this.markAsSaved()

      return provisionEntity
    } catch (error) {
      this.logger.error('Failed to create provision:', error)
      this.provisionSaver.setError(error)
      throw error
    }
  }

  /**
   * Updates an existing contract provision from the drawer form data
   * @returns The updated provision entity
   * @throws Error if API call fails or provision ID is missing
   */
  private async _updateProvision(): Promise<ContractProvisionEntity> {
    if (!this.$drawerProvisionId) {
      throw new Error('Cannot update provision: missing provision ID')
    }

    const payload: ContractDomain.ContractProvisionPutRequest =
      this._createDTOFromDrawerState().toPayload()

    try {
      // Call the API to update the provision
      const updatedProvision =
        await this.environment.contractsRestService.updateContractProvision(
          this.$drawerProvisionId,
          payload
        )

      const provisionEntity = new ContractProvisionEntity(updatedProvision)

      // Update the drawer data with the fresh entity
      this.updateDrawerData(provisionEntity)

      // Mark as saved to bypass unsaved changes prompt
      this.markAsSaved()

      return provisionEntity
    } catch (error) {
      this.logger.error('Failed to update provision:', error)
      this.provisionSaver.setError(error)
      throw error
    }
  }

  /**
   * Fetches a single contract provision by ID
   * For server-side grids, data isn't cached in the store, so we fetch from API
   * @param provisionId - The ID of the provision to fetch
   * @returns The provision entity
   * @throws Error if provision not found or API call fails
   */
  async getProvisionById(
    provisionId: string
  ): Promise<ContractProvisionEntity> {
    // Check if there's already an in-flight request for this provision
    const existingRequest = this._inFlightProvisionRequests.get(provisionId)
    if (existingRequest) {
      this.logger.info('Returning existing request for provision:', provisionId)
      return existingRequest
    }

    this.logger.info('Fetching provision from API:', provisionId)

    // Create and store the promise
    const requestPromise = (async () => {
      try {
        // Build query params with ID filter
        const queryParams = BaseDataGridStore.buildListParamsQuery({
          startRow: 0,
          pageSize: 1,
          searchText: '',
          selectedFilters: { id: [provisionId] },
          sortModel: undefined,
          fieldMapping: ContractProvisionFieldMapping
        })

        const response =
          await this.environment.contractsRestService.getContractProvisions(
            {
              id: this._contractId
            },
            queryParams
          )

        const responseEntity = new ContractProvisionResponseEntity(response)

        if (responseEntity.provisions.length === 0) {
          throw new Error(`Provision not found: ${provisionId}`)
        }

        // Return the first (and only) provision
        return responseEntity.provisions[0]
      } catch (error) {
        this.logger.error('Failed to fetch provision by ID:', error)
        throw error
      } finally {
        // Clean up the in-flight request once complete
        this._inFlightProvisionRequests.delete(provisionId)
      }
    })()

    // Store the promise
    this._inFlightProvisionRequests.set(provisionId, requestPromise)

    return requestPromise
  }

  /**
   * Loads a provision for editing and populates the drawer form
   * Handles caching from drawer store and API fetching with loading/error states
   *
   * @param provisionId - The ID of the provision to load
   * @param drawerStore - Optional drawer store to check for cached provision
   * @returns The loaded provision entity
   * @throws Error if provision not found or API call fails
   */
  async loadProvisionForEdit(
    provisionId: string,
    drawerStore?: {
      data: ContractProvisionEntity | null
      setData: (data: ContractProvisionEntity | null) => void
    }
  ): Promise<ContractProvisionEntity> {
    this.provisionLoader.setIsLoading(true)

    try {
      let provision = drawerStore?.data

      // If not in drawer store or different provision, load from API
      if (!provision || provision.id !== provisionId) {
        this.logger.info('Loading provision from API:', provisionId)
        provision = await this.getProvisionById(provisionId)
        // Update drawer store with the loaded provision
        drawerStore?.setData(provision)
      } else {
        this.logger.info('Using provision from drawer store:', provisionId)
      }

      // Populate the drawer form with the provision data
      this.populateDrawerFromProvision(provision.raw)

      return provision
    } catch (error) {
      this.logger.error('Failed to load provision for edit:', error)
      this.provisionLoader.setError(error)
      throw error
    } finally {
      this.provisionLoader.setIsLoading(false)
    }
  }

  /**
   * Deletes a contract provision
   * @param provisionId - The ID of the provision to delete
   * @throws Error if API call fails
   */
  async deleteProvision(provisionId: string): Promise<void> {
    this.provisionDeleter.setIsLoading(true)
    try {
      // Call the API to delete the provision
      await this.environment.contractsRestService.deleteContractProvision(
        provisionId
      )
      // Mark as saved to prevent unsaved changes prompt
      this.markAsSaved()
      // Refresh the grid to remove the deleted provision
      await this.refreshGrid()
    } catch (error) {
      this.logger.error('Failed to delete provision:', error)
      this.provisionDeleter.setError(error)
      throw error
    } finally {
      this.provisionDeleter.setIsLoading(false)
    }
  }

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractProvisionEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractProvisionFieldMapping
    })

    // Fetch provisions from the backend with query params
    const response =
      await this.environment.contractsRestService.getContractProvisions(
        {
          id: this._contractId
        },
        queryParams
      )

    const responseEntity = new ContractProvisionResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.provisions,
      totalRows
    }
  }

  /**
   * Overrides the record count label to use "provisions" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      // When filtered/searched, always use "results"
      return this.tPlural('components.dataGrid.recordCount.results', { count })
    }

    // When not filtered, use "total provisions"
    return this.tPlural('routes.truePay.recordCount.totalProvisions', { count })
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   */
  @computed
  get contractId(): string {
    return this._contractId
  }

  /**
   * Gets the current plan type from the drawer form
   */
  @computed
  get drawerPlanType(): string {
    return this.$drawerPlanType
  }

  /**
   * Gets the current description from the drawer form
   */
  @computed
  get drawerDescription(): string {
    return this.$drawerDescription
  }

  /**
   * Gets plan type options with payer name prefix
   * Returns options formatted as: "{PayerName} {PlanType}"
   * If payer info is not available, returns plain plan type options
   */
  @computed
  get planTypeOptions(): Array<{ value: string; label: string }> {
    // Get base plan type options from schema
    const planTypeEnum = ContractDomain.validators.ContractPlanTypeEnumSchema
    const baseOptions = planTypeEnum.options.map(value => ({
      value,
      label: value
    }))

    // Get contract details to access payer info
    const contractDetailsStore =
      this.rootStore.stores.contractsStore.getDetailsStore(this._contractId)
    const payerId = contractDetailsStore.contractDetails?.payerId

    // If no payer ID, return base options
    if (!payerId) {
      return baseOptions
    }

    // Get payer name
    const payer = this.rootStore.stores.payersStore.getPayerById(payerId)
    const payerName = payer?.name

    // If no payer name, return base options
    if (!payerName) {
      return baseOptions
    }

    // Return options with payer name prefix
    return baseOptions.map(option => ({
      value: option.value,
      label: `${payerName} ${option.label}`
    }))
  }

  /**
   * Private Methods
   */

  /**
   * Creates a DTO from the current drawer state
   */
  private _createDTOFromDrawerState(): NewContractProvisionEntity {
    return new NewContractProvisionEntity(
      this._contractId,
      this.$drawerPlanType,
      this.$drawerDescription,
      this.$drawerPayerId
    )
  }

  /**
   * Creates filter configurations for the contract provisions grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig<ContractProvisionFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.provisions.filters'

    return [
      {
        filterKey: 'plan',
        lang: {
          placeholder: t(`${basePath}.plan.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.plan.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.plan.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractPlanTypeEnumSchema.options.map(
            value => ({
              label: value,
              value
            })
          )
      },
      {
        filterKey: 'description',
        lang: {
          placeholder: t(`${basePath}.description.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.description.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.description.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Fetch distinct descriptions using ListParams distinct mode
          const queryParams = BaseDataGridStore.buildListParamsQuery({
            startRow: 0,
            pageSize: 100,
            selectedFilters: {},
            fieldMapping: ContractProvisionFieldMapping,
            distinctFields: ['description'],
            advancedFilters: searchTerm
              ? [
                  {
                    field: 'description',
                    operator: 'contains',
                    value: searchTerm
                  }
                ]
              : undefined
          })

          const response =
            await rootStore.environment.contractsRestService.getContractProvisions(
              { id: contractId },
              queryParams
            )

          const values = extractDistinctValues(response, 'description')

          return values.map(value => ({
            label: value,
            value
          }))
        }
      }
    ]
  }

  /**
   * Static Methods
   */

  /**
   * Processes column definitions to automatically set properties based on conventions:
   * - sortable: Set based on the sortable fields schema
   * - headerName: Auto-generated from field using translation key pattern
   *
   * @param columnDefs - Array of column definitions
   * @param t - Translation function
   * @returns Processed column definitions with auto-generated properties
   */
  static processColumnDefinitions(
    columnDefs: ContractProvisionColDef[],
    t: UseTypedI18n['t']
  ): ContractProvisionColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractProvisionsStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contractDetails.contractId.provisions.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }
}
