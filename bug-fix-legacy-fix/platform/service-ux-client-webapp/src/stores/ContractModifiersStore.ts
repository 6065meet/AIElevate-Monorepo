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
import type { ContractModifierEntity } from '@/src/entities/ContractModifierEntity'
import { ContractModifierResponseEntity } from '@/src/entities/ContractModifierResponseEntity'
import {
  type ModifierFormField,
  NewContractModifierEntity
} from '@/src/entities/NewContractModifierEntity'
import type { UseTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
  modifier: false,
  modifierDescription: false,
  licenseNumber: true,
  payerId: false,
  plan: true,
  description: false,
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
    modifier: '',
    modifierCode: '',
    licenseNumber: '',
    planType: '',
    description: '',
    payerId: '',
    validationErrors: {} as Partial<Record<ModifierFormField, string>>,
    isSaving: false
  }

  @observable private $drawerJustSaved: boolean = false

  // Track initial state for unsaved changes detection
  private drawerInitialState: {
    modifier: string
    modifierCode: string
    licenseNumber: string
    planType: string
    description: string
  } = {
    modifier: '',
    modifierCode: '',
    licenseNumber: '',
    planType: '',
    description: ''
  }

  /** Modifier loaders */
  public readonly modifierLoader = new LoaderStore(this.rootStore)
  public readonly modifierSaver = new LoaderStore(this.rootStore)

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
          modifier: 'modifier',
          licenseNumber: 'licenseNumber',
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
    this.$drawerForm.modifier = modifier.modifier_description
    this.$drawerForm.modifierCode = modifier.modifier_code
    this.$drawerForm.licenseNumber = modifier.license_number ?? ''
    this.$drawerForm.planType = modifier.plan_type
    this.$drawerForm.description = modifier.payer_modifier_description ?? ''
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
      modifier: this.$drawerForm.modifier,
      modifierCode: this.$drawerForm.modifierCode,
      licenseNumber: this.$drawerForm.licenseNumber,
      planType: this.$drawerForm.planType,
      description: this.$drawerForm.description
    }
  }

  /**
   * Creates or updates a contract modifier from current drawer form state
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
        await this.updateModifier()
      } else {
        // Create new modifier
        const payload = dto.toPayload()

        await this.environment.contractsRestService.createContractModifier(
          payload
        )

        this.ui.toast({
          title: this.t(
            'routes.truePay.contractDetails.contractId.modifiers.messages.createSuccess'
          ),
          description: this.t(
            'routes.truePay.contractDetails.contractId.modifiers.messages.createDescription'
          ),
          variant: 'success'
        })
      }

      await this.refreshGrid()
    } catch (error) {
      const isEditMode = !!this.$drawerModifierId

      this.ui.toast({
        title: this.t(
          isEditMode
            ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateError'
            : 'routes.truePay.contractDetails.contractId.modifiers.messages.createError'
        ),
        description:
          error instanceof Error
            ? error.message
            : this.t(
                isEditMode
                  ? 'routes.truePay.contractDetails.contractId.modifiers.messages.updateErrorDescription'
                  : 'routes.truePay.contractDetails.contractId.modifiers.messages.createErrorDescription'
              ),
        variant: 'destructive'
      })
      throw error
    } finally {
      this._setDrawerIsSaving(false)
    }
  }

  /**
   * Updates an existing contract modifier from the drawer form data
   * @throws Error if API call fails or modifier ID is missing
   */
  async updateModifier(): Promise<void> {
    if (!this.$drawerModifierId) {
      throw new Error('Cannot update modifier: missing modifier ID')
    }

    const payload: ContractDomain.ContractModifierPutRequest = {
      contract_id: this._contractId,
      payer_id: this.$drawerForm.payerId,
      modifier_code: this.$drawerForm.modifierCode,
      modifier_description: this.$drawerForm.modifier,
      license_number: this.$drawerForm.licenseNumber,
      plan_type: this.$drawerForm
        .planType as ContractDomain.ContractModifier['plan_type'],
      payer_modifier_description: this.$drawerForm.description
    }

    this.modifierSaver.setIsLoading(true)

    try {
      await this.environment.contractsRestService.updateContractModifier(
        this.$drawerModifierId,
        payload
      )

      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.updateSuccess'
        ),
        description: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.updateDescription'
        ),
        variant: 'success'
      })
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
    try {
      // Call the API to delete the modifier
      await this.environment.contractsRestService.deleteContractModifier(
        modifierId
      )

      // Refresh the grid to remove the deleted modifier
      await this.refreshGrid()

      // Success toast is shown by the delete confirmation modal
    } catch (error) {
      // Show error toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.deleteError'
        ),
        description:
          error instanceof Error
            ? error.message
            : this.t(
                'routes.truePay.contractDetails.contractId.modifiers.messages.deleteErrorDescription'
              ),
        variant: 'destructive'
      })
      throw error
    }
  }

  /**
   * Validates the drawer form and updates validation errors
   */
  validateDrawerForm(): boolean {
    const dto = this._createDTOFromDrawerState()
    const errors = dto.validate()

    this._setDrawerValidationErrors({})

    for (const error of errors) {
      this._setDrawerFieldError(error.field, error.message)
    }

    return errors.length === 0
  }

  /**
   * Creates a new contract modifier
   * @deprecated Use saveDrawerModifier instead
   */
  async createModifier(
    entity: NewContractModifierEntity
  ): Promise<ContractModifierEntity> {
    if (!entity.isValid()) {
      throw new Error('Invalid modifier data')
    }

    const payload = entity.toPayload()

    try {
      // Call the API to create the modifier
      const response =
        await this.environment.contractsRestService.createContractModifier(
          payload
        )

      // Refresh the grid to show the new modifier
      await this.refreshGrid()

      // Show success toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createSuccess'
        ),
        description: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createDescription'
        ),
        variant: 'success'
      })

      // Return the created modifier wrapped in an entity
      const { ContractModifierEntity } = await import(
        '@/src/entities/ContractModifierEntity'
      )
      return new ContractModifierEntity(response)
    } catch (error) {
      // Show error toast
      this.ui.toast({
        title: this.t(
          'routes.truePay.contractDetails.contractId.modifiers.messages.createError'
        ),
        description:
          error instanceof Error
            ? error.message
            : this.t(
                'routes.truePay.contractDetails.contractId.modifiers.messages.createErrorDescription'
              ),
        variant: 'destructive'
      })
      throw error
    }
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
      form.modifier !== this.drawerInitialState.modifier ||
      form.modifierCode !== this.drawerInitialState.modifierCode ||
      form.licenseNumber !== this.drawerInitialState.licenseNumber ||
      form.planType !== this.drawerInitialState.planType ||
      form.description !== this.drawerInitialState.description
    )
  }

  /**
   * Determines if the drawer save button should be disabled
   * Disabled when currently saving or no unsaved changes
   */
  @computed
  get drawerIsSaveButtonDisabled(): boolean {
    return this.$drawerForm.isSaving || !this.drawerHasUnsavedChanges
  }

  /**
   * Gets the drawer modifier value
   */
  @computed
  get drawerModifier(): string {
    return this.$drawerForm.modifier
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
   * Gets the drawer description
   */
  @computed
  get drawerDescription(): string {
    return this.$drawerForm.description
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
   * Sets the drawer modifier value
   */
  @action
  setDrawerModifier(value: string): void {
    this.$drawerForm.modifier = value
    this._clearDrawerFieldError('modifier')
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
   * Sets the drawer description
   */
  @action
  setDrawerDescription(value: string): void {
    this.$drawerForm.description = value
    this._clearDrawerFieldError('description')
  }

  /**
   * Marks the drawer form as just saved successfully
   * This prevents unsaved changes prompt during navigation after save
   */
  @action
  markDrawerAsSaved(): void {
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
      form.modifier,
      form.modifierCode,
      form.licenseNumber,
      form.planType,
      form.description,
      form.payerId
    )
  }

  /**
   * Resets the drawer form fields
   */
  @action
  private _resetDrawerForm(): void {
    this.$drawerModifierId = null
    this.$drawerForm.modifier = ''
    this.$drawerForm.modifierCode = ''
    this.$drawerForm.licenseNumber = ''
    this.$drawerForm.planType = ''
    this.$drawerForm.description = ''
    this.$drawerForm.validationErrors = {}
    this.$drawerJustSaved = false
    this.drawerInitialState = {
      modifier: '',
      modifierCode: '',
      licenseNumber: '',
      planType: '',
      description: ''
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
        filterKey: 'modifier',
        lang: {
          placeholder: t(`${basePath}.modifier.placeholder`),
          selectedCountLabel: ({ count }: FilterLanguageContext) =>
            t(`${basePath}.modifier.selectedCountLabel`, { count }),
          totalCountLabel: ({ count }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifier.totalCountLabel`, { count }),
          activeFilterLabel: ({ count, firstLabel }: FilterLanguageContext) =>
            tPlural(`${basePath}.modifier.activeFilterLabel`, {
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
          ContractDomain.validators.ContractPlanTypeEnumSchema.options
            .map(planType => ({
              label: planType,
              value: planType
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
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
