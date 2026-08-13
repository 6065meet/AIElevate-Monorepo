import { action, computed, makeObservable, observable } from 'mobx'
import {
  ContractDomain,
  ContractModifierFieldMapping
} from '@/library-common-resources/validators/domains/Contract'
import { CONTRACT_MODIFIERS_SORTABLE_COLUMNS } from '@/library-common-resources/validators/domains/UserPreferences'
import type {
  ContractModifierColDef,
  ContractModifierColumnField,
  ContractModifierFilterKey,
  ContractModifiersUrlState,
  SortableModifierColumn
} from '@/src/components/routes/TruePayRoute/ContractDetailsRoute/ContractModifiersRoute/schemas'
import { ROUTES } from '@/src/config/routeConstants'
import { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { ContractModifierResponseEntity } from '@/src/entities/ContractModifierResponseEntity'
import {
  type ModifierFormField,
  NewContractModifierEntity
} from '@/src/entities/NewContractModifierEntity'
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
 * Default filter visibility configuration
 */
const DEFAULT_FILTER_VISIBILITY: Record<ContractModifierFilterKey, boolean> = {
  id: false,
  modifierDescription: false,
  modifierCode: true,
  licenseNumber: true,
  payerId: false,
  planType: true,
  payerModifierDescription: true,
  contractId: false
}

/**
 * Store for managing contract modifiers table data and state
 * Each instance is tied to a specific contract ID
 */
export class ContractModifiersStore extends BaseDataGridStore<
  ContractModifierEntity,
  ContractModifierColumnField,
  SortableModifierColumn,
  ContractModifierFilterKey,
  ContractModifiersUrlState
> {
  private readonly _contractId: string

  public readonly drawerStore: DrawerStore<ContractModifierEntity>

  @observable private $drawerModifierId: string | null = null
  @observable private $drawerForm = {
    modifierDescription: '',
    modifierCode: '',
    licenseNumber: '',
    planType: '',
    payerModifierDescription: '',
    payerId: '',
    validationErrors: {} as Partial<Record<ModifierFormField, string>>,
    isSaving: false
  }

  @observable private $drawerJustSaved: boolean = false

  // Track initial state for unsaved changes detection
  private drawerInitialState: {
    modifierDescription: string
    modifierCode: string
    licenseNumber: string
    planType: string
    payerModifierDescription: string
  } = {
    modifierDescription: '',
    modifierCode: '',
    licenseNumber: '',
    planType: '',
    payerModifierDescription: ''
  }

  /** Modifier loaders */
  public readonly modifierLoader = new LoaderStore(this.rootStore)
  public readonly modifierSaver = new LoaderStore(this.rootStore)
  public readonly modifierDeleter = new LoaderStore(this.rootStore)

  /** Track in-flight requests to prevent duplicate concurrent API calls */
  private _inFlightModifierRequests = new Map<
    string,
    Promise<ContractModifierEntity>
  >()

  /**
   * Constructs a new ContractModifiersStore instance for a specific contract
   */
  constructor(rootStore: RootStore, contractId: string) {
    const { t } = rootStore.i18nHelpers

    const config: BaseDataGridStoreConfig<
      ContractModifierEntity,
      ContractModifierFilterKey,
      ContractModifiersUrlState
    > = {
      gridName: 'contractModifiers',
      rowModelType: 'serverSide', // Use server-side row model for filtering/sorting/paging support
      filterPreferenceName: 'grid-filter-state-contract-modifiers',
      defaultFilterVisibility: DEFAULT_FILTER_VISIBILITY,
      urlFilterPersistence: {
        filterKeyToUrlKey: {
          modifierDescription: 'modifierDescription',
          modifierCode: 'modifierCode',
          licenseNumber: 'licenseNumber',
          planType: 'planType',
          payerModifierDescription: 'payerModifierDescription'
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
      filterConfigs: ContractModifiersStore._createFilterConfigs(
        rootStore,
        contractId
      ),
      searchPlaceholder: t(
        'routes.truePay.contractDetails.contractId.modifiers.search.placeholder'
      ),
      searchAriaLabel: t(
        'routes.truePay.contractDetails.contractId.modifiers.search.ariaLabel'
      ),
      getRowId: (params: { data: ContractModifierEntity }) => params.data.id
    }

    super(rootStore, config)

    this._contractId = contractId

    const baseModifiersPath = rootStore.router.buildLocation({
      to: ROUTES.TRUE_PAY_CONTRACT_MODIFIERS,
      params: { contractId }
    }).href

    this.drawerStore = new DrawerStore<ContractModifierEntity>(rootStore, {
      type: 'drawer',
      defaultWidth: 'xs',
      closeRoute: baseModifiersPath
    })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Initializes the drawer form with the contract's payer ID
   */
  initializeDrawerForm(payerId: string): void {
    this._resetDrawerForm()
    this._setDrawerPayerId(payerId)
    this.$drawerModifierId = null
    this.captureDrawerInitialState()
  }

  /**
   * Populates the drawer form from an existing modifier for editing
   */
  @action
  populateDrawerFromModifier(modifier: ContractDomain.ContractModifier): void {
    this.$drawerModifierId = modifier.id ?? null
    this.$drawerForm.modifierDescription = modifier.modifier_description
    this.$drawerForm.modifierCode = modifier.modifier_code
    this.$drawerForm.licenseNumber = modifier.license_number ?? ''
    this.$drawerForm.planType = modifier.plan_type
    this.$drawerForm.payerModifierDescription =
      modifier.payer_modifier_description ?? ''
    this.$drawerForm.payerId = modifier.payer_id
    this.$drawerForm.validationErrors = {}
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
      modifierDescription: this.$drawerForm.modifierDescription,
      modifierCode: this.$drawerForm.modifierCode,
      licenseNumber: this.$drawerForm.licenseNumber,
      planType: this.$drawerForm.planType,
      payerModifierDescription: this.$drawerForm.payerModifierDescription
    }
  }

  /**
   * Updates the drawer store data with a fresh modifier entity after save
   * This ensures the drawer reflects the latest data from the server
   */
  @action
  updateDrawerData(modifier: ContractModifierEntity): void {
    this.drawerStore.setData(modifier)
    // Update the form with the latest data
    this.populateDrawerFromModifier(modifier.raw)
  }

  /**
   * Creates or updates a contract modifier from current drawer form state
   * @throws Error if API call fails or validation fails
   */
  async saveDrawerModifier(): Promise<void> {
    const dto = this._createDTOFromDrawerState()

    if (!dto.isValid()) {
      throw new Error('Invalid modifier data')
    }

    this._setDrawerIsSaving(true)

    try {
      if (this.$drawerModifierId) {
        // Update existing modifier
        await this._updateModifier()
      } else {
        // Create new modifier
        await this._createModifier()
      }
      // mark as saved to prevent unsaved changes prompt
      this.markAsSaved()
      // Refresh the grid to show the new/updated modifier
      await this.refreshGrid()
    } catch (error) {
      this.logger.error('Failed to save modifier:', error)
      throw error
    } finally {
      this._setDrawerIsSaving(false)
    }
  }

  /**
   * Updates an existing contract modifier from the drawer form data
   * @returns The updated modifier entity
   * @throws Error if API call fails or modifier ID is missing
   */
  private async _updateModifier(): Promise<ContractModifierEntity> {
    if (!this.$drawerModifierId) {
      throw new Error('Cannot update modifier: missing modifier ID')
    }

    const payload: ContractDomain.ContractModifierPutRequest = {
      contract_id: this._contractId,
      payer_id: this.$drawerForm.payerId,
      modifier_code: this.$drawerForm.modifierCode,
      modifier_description: this.$drawerForm.modifierDescription,
      license_number: this.$drawerForm.licenseNumber,
      plan_type: this.$drawerForm
        .planType as ContractDomain.ContractModifier['plan_type'],
      payer_modifier_description: this.$drawerForm.payerModifierDescription
    }

    this.modifierSaver.setIsLoading(true)

    try {
      const updatedModifier =
        await this.environment.contractsRestService.updateContractModifier(
          this.$drawerModifierId,
          payload
        )

      const modifierEntity = new ContractModifierEntity(updatedModifier)

      // Update the drawer data with the fresh entity
      this.updateDrawerData(modifierEntity)

      // Mark as saved to bypass unsaved changes prompt
      this.markAsSaved()

      return modifierEntity
    } catch (error) {
      this.logger.error('Failed to update modifier:', error)
      this.modifierSaver.setError(error)
      throw error
    } finally {
      this.modifierSaver.setIsLoading(false)
    }
  }

  /**
   * Creates a new contract modifier from the drawer form data
   * @returns The created modifier entity
   * @throws Error if API call fails or validation fails
   */
  private async _createModifier(): Promise<ContractModifierEntity> {
    const dto = this._createDTOFromDrawerState()

    if (!dto.isValid()) {
      throw new Error('Invalid modifier data')
    }

    const payload = dto.toPayload()

    this.modifierSaver.setIsLoading(true)

    try {
      const createdModifier =
        await this.environment.contractsRestService.createContractModifier(
          payload
        )

      const modifierEntity = new ContractModifierEntity(createdModifier)

      // Update the drawer data with the fresh entity
      this.updateDrawerData(modifierEntity)

      // Mark as saved to bypass unsaved changes prompt
      this.markAsSaved()

      return modifierEntity
    } catch (error) {
      this.logger.error('Failed to create modifier:', error)
      this.modifierSaver.setError(error)
      throw error
    } finally {
      this.modifierSaver.setIsLoading(false)
    }
  }

  /**
   * Fetches a single contract modifier by ID
   * For server-side grids, data isn't cached in the store, so we fetch from API
   * @param modifierId - The ID of the modifier to fetch
   * @returns The modifier entity
   * @throws Error if modifier not found or API call fails
   */
  async getModifierById(modifierId: string): Promise<ContractModifierEntity> {
    // Check if there's already an in-flight request for this modifier
    const existingRequest = this._inFlightModifierRequests.get(modifierId)
    if (existingRequest) {
      this.logger.info('Returning existing request for modifier:', modifierId)
      return existingRequest
    }

    this.logger.info('Fetching modifier from API:', modifierId)

    // Create and store the promise
    const requestPromise = (async () => {
      try {
        // Build query params with ID filter
        const queryParams = BaseDataGridStore.buildListParamsQuery({
          startRow: 0,
          pageSize: 1,
          searchText: '',
          selectedFilters: { id: [modifierId] },
          sortModel: undefined,
          fieldMapping: ContractModifierFieldMapping
        })

        const response =
          await this.environment.contractsRestService.getContractModifiers(
            {
              id: this._contractId
            },
            queryParams
          )

        const responseEntity = new ContractModifierResponseEntity(response)

        if (responseEntity.modifiers.length === 0) {
          throw new Error(`Modifier not found: ${modifierId}`)
        }

        // Return the first (and only) modifier
        return responseEntity.modifiers[0]
      } catch (error) {
        this.logger.error('Failed to fetch modifier by ID:', error)
        throw error
      } finally {
        // Clean up the in-flight request once complete
        this._inFlightModifierRequests.delete(modifierId)
      }
    })()

    // Store the promise
    this._inFlightModifierRequests.set(modifierId, requestPromise)

    return requestPromise
  }

  /**
   * Loads a modifier for editing and populates the drawer form
   * Handles caching from drawer store and API fetching with loading/error states
   *
   * @param modifierId - The ID of the modifier to load
   * @param drawerStore - Optional drawer store to check for cached modifier
   * @returns The loaded modifier entity
   * @throws Error if modifier not found or API call fails
   */
  async loadModifierForEdit(
    modifierId: string,
    drawerStore?: {
      data: ContractModifierEntity | null
      setData: (data: ContractModifierEntity | null) => void
    }
  ): Promise<ContractModifierEntity> {
    this.modifierLoader.setIsLoading(true)

    try {
      let modifier = drawerStore?.data

      // If not in drawer store or different modifier, load from API
      if (!modifier || modifier.id !== modifierId) {
        this.logger.info('Loading modifier from API:', modifierId)
        modifier = await this.getModifierById(modifierId)
        // Update drawer store with the loaded modifier
        drawerStore?.setData(modifier)
      } else {
        this.logger.info('Using modifier from drawer store:', modifierId)
      }

      // Populate the drawer form with the modifier data
      this.populateDrawerFromModifier(modifier.raw)

      return modifier
    } catch (error) {
      this.logger.error('Failed to load modifier for edit:', error)
      this.modifierLoader.setError(error)
      throw error
    } finally {
      this.modifierLoader.setIsLoading(false)
    }
  }

  /**
   * Deletes a contract modifier
   * @param modifierId - The ID of the modifier to delete
   * @throws Error if API call fails
   */
  async deleteModifier(modifierId: string): Promise<void> {
    this.modifierDeleter.setIsLoading(true)
    try {
      // Call the API to delete the modifier
      await this.environment.contractsRestService.deleteContractModifier(
        modifierId
      )
      // Mark as saved to prevent unsaved changes prompt if drawer is open
      this.markAsSaved()
      // Refresh the grid to remove the deleted modifier
      await this.refreshGrid()
    } catch (error) {
      this.logger.error('Failed to delete modifier:', error)
      throw error
    } finally {
      this.modifierDeleter.setIsLoading(false)
    }
  }

  /**
   * Validates the drawer form and updates validation errors
   */
  validateDrawerForm(): boolean {
    const dto = this._createDTOFromDrawerState()
    const errors = dto.validate(this.rootStore.i18nHelpers.t)

    this._setDrawerValidationErrors({})

    for (const error of errors) {
      this._setDrawerFieldError(error.field, error.message)
    }

    return errors.length === 0
  }

  /**
   * Fetches rows for server-side row model using limit/offset pagination
   * Sends filter and sort parameters to the backend using list params format
   */
  async fetchRows(
    startRow: number,
    pageSize: number
  ): Promise<{ rows: ContractModifierEntity[]; totalRows: number }> {
    // Build query params using the generic method from BaseDataGridStore
    const queryParams = BaseDataGridStore.buildListParamsQuery({
      startRow,
      pageSize,
      searchText: this.searchInput,
      selectedFilters: this.selectedFilters,
      sortModel: this.sortModel,
      fieldMapping: ContractModifierFieldMapping
    })

    // Fetch modifiers from the backend with query params
    const response =
      await this.environment.contractsRestService.getContractModifiers(
        {
          id: this._contractId
        },
        queryParams
      )

    const responseEntity = new ContractModifierResponseEntity(response)

    // Calculate total rows accounting for any filtering that occurred
    const totalRows = BaseDataGridStore.calculateTotalRows(
      response.metadata.pagination,
      responseEntity.totalCount
    )

    return {
      rows: responseEntity.modifiers,
      totalRows
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the contract ID this store is managing
   */
  get contractId(): string {
    return this._contractId
  }

  /**
   * Checks if the drawer form is in edit mode
   */
  @computed
  get drawerIsEditMode(): boolean {
    return this.$drawerModifierId !== null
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

    const form = this.$drawerForm
    return (
      form.modifierDescription !==
        this.drawerInitialState.modifierDescription ||
      form.modifierCode !== this.drawerInitialState.modifierCode ||
      form.licenseNumber !== this.drawerInitialState.licenseNumber ||
      form.planType !== this.drawerInitialState.planType ||
      form.payerModifierDescription !==
        this.drawerInitialState.payerModifierDescription
    )
  }

  /**
   * Determines if the drawer save button should be disabled
   * Disabled only when currently saving
   */
  @computed
  get drawerIsSaveButtonDisabled(): boolean {
    return this.$drawerForm.isSaving
  }

  /**
   * Gets the drawer modifier description value
   */
  @computed
  get drawerModifierDescription(): string {
    return this.$drawerForm.modifierDescription
  }

  /**
   * Gets the drawer modifier code
   */
  @computed
  get drawerModifierCode(): string {
    return this.$drawerForm.modifierCode
  }

  /**
   * Gets the drawer license number
   */
  @computed
  get drawerLicenseNumber(): string {
    return this.$drawerForm.licenseNumber
  }

  /**
   * Gets the drawer plan type
   */
  @computed
  get drawerPlanType(): string {
    return this.$drawerForm.planType
  }

  /**
   * Gets the drawer payer modifier description
   */
  @computed
  get drawerPayerModifierDescription(): string {
    return this.$drawerForm.payerModifierDescription
  }

  /**
   * Gets the drawer saving state
   */
  @computed
  get drawerIsSaving(): boolean {
    return this.$drawerForm.isSaving
  }

  /**
   * Gets the validation error for a specific field
   */
  getDrawerFieldError(field: ModifierFormField): string {
    return this.$drawerForm.validationErrors[field] ?? ''
  }

  /**
   * Checks if a specific field has a validation error
   */
  hasDrawerFieldError(field: ModifierFormField): boolean {
    return this.getDrawerFieldError(field).trim() !== ''
  }

  /**
   * Actions
   */

  /**
   * Sets the drawer modifier description value
   */
  @action
  setDrawerModifierDescription(value: string): void {
    this.$drawerForm.modifierDescription = value
    this._clearDrawerFieldError('modifierDescription')
  }

  /**
   * Sets the drawer modifier code
   */
  @action
  setDrawerModifierCode(value: string): void {
    this.$drawerForm.modifierCode = value
    this._clearDrawerFieldError('modifierCode')
  }

  /**
   * Sets the drawer license number
   */
  @action
  setDrawerLicenseNumber(value: string): void {
    this.$drawerForm.licenseNumber = value
    this._clearDrawerFieldError('licenseNumber')
  }

  /**
   * Sets the drawer plan type
   */
  @action
  setDrawerPlanType(value: string): void {
    this.$drawerForm.planType = value
    this._clearDrawerFieldError('planType')
  }

  /**
   * Sets the drawer payer modifier description
   */
  @action
  setDrawerPayerModifierDescription(value: string): void {
    this.$drawerForm.payerModifierDescription = value
    this._clearDrawerFieldError('payerModifierDescription')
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
    this._resetDrawerForm()
  }

  /**
   * Private Methods
   */

  /**
   * Overrides the record count label to use "modifiers" instead of "records"
   */
  protected formatRecordCountLabel(count: number, isFiltered: boolean): string {
    if (isFiltered) {
      return this.rootStore.i18nHelpers.tPlural(
        'components.dataGrid.recordCount.results',
        { count }
      )
    }

    return this.rootStore.i18nHelpers.tPlural(
      'routes.truePay.recordCount.totalModifiers',
      { count }
    )
  }

  /**
   * Creates a DTO from the current drawer state
   */
  private _createDTOFromDrawerState(): NewContractModifierEntity {
    const form = this.$drawerForm
    return new NewContractModifierEntity(
      this._contractId,
      form.modifierDescription,
      form.modifierCode,
      form.licenseNumber,
      form.planType,
      form.payerModifierDescription,
      form.payerId
    )
  }

  /**
   * Resets the drawer form fields
   */
  @action
  private _resetDrawerForm(): void {
    this.$drawerModifierId = null
    this.$drawerForm.modifierDescription = ''
    this.$drawerForm.modifierCode = ''
    this.$drawerForm.licenseNumber = ''
    this.$drawerForm.planType = ''
    this.$drawerForm.payerModifierDescription = ''
    this.$drawerForm.validationErrors = {}
    this.$drawerJustSaved = false
    this.drawerInitialState = {
      modifierDescription: '',
      modifierCode: '',
      licenseNumber: '',
      planType: '',
      payerModifierDescription: ''
    }
  }

  /**
   * Sets the drawer payer ID
   */
  @action
  private _setDrawerPayerId(payerId: string): void {
    this.$drawerForm.payerId = payerId
  }

  /**
   * Sets the drawer saving state
   */
  @action
  private _setDrawerIsSaving(isSaving: boolean): void {
    this.$drawerForm.isSaving = isSaving
  }

  /**
   * Sets all validation errors
   */
  @action
  private _setDrawerValidationErrors(
    errors: Partial<Record<ModifierFormField, string>>
  ): void {
    this.$drawerForm.validationErrors = errors
  }

  /**
   * Sets a validation error for a specific field
   */
  @action
  private _setDrawerFieldError(
    field: ModifierFormField,
    message: string
  ): void {
    this.$drawerForm.validationErrors[field] = message
  }

  /**
   * Clears a validation error for a specific field
   */
  @action
  private _clearDrawerFieldError(field: ModifierFormField): void {
    delete this.$drawerForm.validationErrors[field]
  }

  /**
   * Creates filter configurations for the contract modifiers grid
   */
  private static _createFilterConfigs(
    rootStore: RootStore,
    contractId: string
  ): DataGridFilterConfig<ContractModifierFilterKey>[] {
    const { t, tPlural } = rootStore.i18nHelpers
    const basePath =
      'routes.truePay.contractDetails.contractId.modifiers.filters'

    return [
      {
        filterKey: 'modifierDescription',
        lang: {
          placeholder: t(`${basePath}.modifierDescription.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.modifierDescription.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifierDescription.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifierDescription.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'modifier_description')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct modifier descriptions from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'modifierCode',
        lang: {
          placeholder: t(`${basePath}.modifierCode.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.modifierCode.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifierCode.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifierCode.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'modifier_code')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct modifiers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'licenseNumber',
        lang: {
          placeholder: t(`${basePath}.licenseNumber.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.licenseNumber.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.licenseNumber.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.licenseNumber.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'license_number')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct license numbers from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
            label: value,
            value
          }))
        }
      },
      {
        filterKey: 'planType',
        lang: {
          placeholder: t(`${basePath}.planType.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.planType.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.planType.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.planType.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        staticOptions:
          ContractDomain.validators.ContractPlanTypeEnumSchema.options
            .map(planType => ({
              label: planType,
              value: planType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
      },
      {
        filterKey: 'payerModifierDescription',
        lang: {
          placeholder: t(`${basePath}.payerModifierDescription.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.payerModifierDescription.selectedCountLabel`, {
              count
            }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.payerModifierDescription.totalCountLabel`, {
              count
            }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.payerModifierDescription.activeFilterLabel`, {
              count,
              first: firstLabel ?? ''
            })
        },
        fetchOptions: async (searchTerm: string) => {
          // Build query params for distinct values endpoint
          const queryParams = new URLSearchParams()
          queryParams.append('field', 'payer_modifier_description')
          if (searchTerm) {
            queryParams.append('search', searchTerm)
          }
          queryParams.append('size', '100')

          // Fetch distinct descriptions from REST service
          const response =
            await rootStore.environment.contractsRestService.getContractModifiersDistinctValues(
              { id: contractId },
              queryParams
            )

          // Map to filter options
          return response.values.map(value => ({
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
   * Valid sortable columns
   */
  static readonly SORT_COLUMNS = CONTRACT_MODIFIERS_SORTABLE_COLUMNS

  /**
   * Checks if a given field is sortable
   */
  static isSortableField(
    field: string
  ): field is (typeof ContractModifiersStore.SORT_COLUMNS)[number] {
    return ContractModifiersStore.SORT_COLUMNS.includes(
      field as (typeof ContractModifiersStore.SORT_COLUMNS)[number]
    )
  }

  /**
   * Processes column definitions to automatically set properties based on conventions
   */
  static processColumnDefinitions(
    columnDefs: ContractModifierColDef[],
    t: UseTypedI18n['t']
  ): ContractModifierColDef[] {
    return columnDefs.map(colDef => {
      const processed = { ...colDef }

      // Auto-set sortable unless explicitly false
      if (colDef.sortable !== false) {
        const fieldId = colDef.field || colDef.colId
        const isSortable = fieldId
          ? ContractModifiersStore.isSortableField(fieldId)
          : false
        processed.sortable = isSortable
      }

      // Auto-generate headerName from field if not already set
      if (!processed.headerName && processed.field) {
        const translationKey =
          `routes.truePay.contractDetails.contractId.modifiers.columns.${processed.field}` as const
        processed.headerName = t(translationKey)
      }

      return processed
    })
  }
}
