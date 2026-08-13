import { action, computed, makeObservable, observable } from 'mobx'
import { Schemas } from '@/library-common-resources/schemas'
import { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { FieldToFocus } from '@/src/utils/focusFieldValidation'
import { focusOnField } from '@/src/utils/focusFieldValidation'
import {
  ALL_FORM_FIELDS,
  type ContractChargeEditFormData,
  type FormFieldOption,
  type FormFieldOptions,
  type FormFieldValidation,
  type StandardChargeDetailMode,
  type StandardChargeDetailStoreOptions
} from './StandardChargeDetailStore.types'

// Re-export types for convenience
export type {
  ContractChargeEditFormData,
  FormFieldOption,
  FormFieldOptions,
  FormFieldValidation,
  StandardChargeDetailMode,
  StandardChargeDetailStoreOptions
}
export { ALL_FORM_FIELDS }

/**
 * Ephemeral store for managing standard charge detail drawer state
 * Created when drawer opens, discarded when it closes
 * Handles view, edit, create, and duplicate modes
 *
 * This store is independent and fetches its own data when needed
 */
export class StandardChargeDetailStore extends BaseStore<StandardChargeDetailStoreOptions> {
  @observable private $mode: StandardChargeDetailMode
  @observable private $contractId: string | null = null
  @observable private $formData: ContractChargeEditFormData | null = null
  @observable private $isSaving: boolean = false
  @observable private $fieldValidation: FormFieldValidation = {}
  @observable private $charge: ContractChargeEntity | null = null
  @observable private $justSaved: boolean = false
  @observable private $originalFormData: ContractChargeEditFormData | null =
    null
  @observable private $loadChargePromise: Promise<void> | null = null
  @observable private $loadContractPayerPromise: Promise<void> | null = null

  /**
   * LoaderStore for managing charge loading state
   */
  public readonly loader = new LoaderStore(this.rootStore)

  /**
   * Constructs a new StandardChargeDetailStore instance
   */
  constructor(rootStore: RootStore, options: StandardChargeDetailStoreOptions) {
    super(rootStore, options)

    this.$mode = options.mode
    this.$contractId = options.contractId || null

    makeObservable(this)

    // Initialize data based on mode
    if (options.mode === 'create') {
      this._initializeCreateMode(options.payerId, options.contractId)
    }
    // Note: For view, edit, and duplicate modes, loadCharge() should be called
    // by the component via useEffect to avoid duplicate requests
  }

  /**
   * Public Methods
   */

  /**
   * Loads a charge from the server and initializes form data
   * Used for view, edit, and duplicate modes
   * Uses promise caching to prevent multiple concurrent fetches
   */
  async loadCharge(
    standardChargeId: string,
    contractId?: string | null
  ): Promise<void> {
    // Return existing promise if already loading
    if (this.$loadChargePromise) {
      return this.$loadChargePromise
    }

    // Store the promise so concurrent calls can await it
    const promise = (async () => {
      this.loader.setIsLoading(true)

      try {
        // Fetch the charge using the simplified helper
        const chargeData =
          await this.environment.contractsRestService.getChargeById(
            standardChargeId,
            contractId
          )

        if (!chargeData) {
          this.loader.setError(new Error('Charge not found'))
          return
        }

        // Convert to entity
        const charge = new ContractChargeEntity(chargeData)

        // Set charge and initialize form based on mode
        this._setChargeAndInitialize(charge)
      } catch (error) {
        this.loader.setError(error)
      } finally {
        this.loader.setIsLoading(false)
        // Clear the load promise when done
        this._setLoadChargePromise(null)
      }
    })()

    this._setLoadChargePromise(promise)
    return promise
  }

  /**
   * Focuses the first invalid field using the global helper
   */
  focusFirstInvalidField(): void {
    const firstInvalid = this.firstInvalidField
    if (!firstInvalid) return

    focusOnField(firstInvalid)
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the current mode
   */
  @computed
  get mode(): StandardChargeDetailMode {
    return this.$mode
  }

  /**
   * Determines if the save button should be disabled
   * Disabled when currently saving or when there are no unsaved changes
   */
  @computed
  get isSaveButtonDisabled(): boolean {
    if (this.isSaving) return true
    return !this.hasUnsavedChanges
  }

  /**
   * Gets the contract ID from the charge or the initial value
   */
  @computed
  get contractId(): string | null {
    return this.$charge?.contractId || this.$contractId
  }
  /**
   * Gets the edit mode state
   */
  @computed
  get isEditMode(): boolean {
    return this.$mode === 'edit'
  }

  /**
   * Gets the create mode state
   */
  @computed
  get isCreateMode(): boolean {
    return this.$mode === 'create'
  }

  /**
   * Gets the duplicate mode state
   */
  @computed
  get isDuplicateMode(): boolean {
    return this.$mode === 'duplicate'
  }

  /**
   * Determines if this mode should create a new record when saving
   * (as opposed to updating an existing one)
   */
  @computed
  get shouldCreateOnSave(): boolean {
    return this.$mode === 'create' || this.$mode === 'duplicate'
  }

  /**
   * Gets the view mode state
   */
  @computed
  get isViewMode(): boolean {
    return this.$mode === 'view'
  }

  /**
   * Gets the edit form data
   */
  @computed
  get formData(): ContractChargeEditFormData | null {
    return this.$formData
  }

  /**
   * Gets the original form data (for comparison)
   */
  @computed
  get originalFormData(): ContractChargeEditFormData | null {
    return this.$originalFormData
  }

  /**
   * Gets the saving state
   */
  @computed
  get isSaving(): boolean {
    return this.$isSaving
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.loader.isLoading
  }

  /**
   * Gets the load error
   */
  @computed
  get loadError(): Error | null {
    return this.loader.error
  }

  /**
   * Gets the loaded charge entity
   */
  @computed
  get charge(): ContractChargeEntity | null {
    return this.$charge
  }

  /**
   * Checks if there are unsaved changes
   * Works for all modes (edit, create, duplicate) by comparing current form data to original pristine state
   */
  @computed
  get hasUnsavedChanges(): boolean {
    // If we just saved successfully, don't show unsaved changes prompt
    if (this.$justSaved) {
      return false
    }

    // No form data means no changes
    if (!this.$formData || !this.$originalFormData) {
      return false
    }

    // Compare current form data to original pristine state
    return ALL_FORM_FIELDS.some(
      field => this.$formData?.[field] !== this.$originalFormData?.[field]
    )
  }

  /**
   * Determines if navigation should be blocked due to unsaved changes
   * Returns true if there are any unsaved changes in any mode (edit, create, duplicate)
   */
  @computed
  get shouldBlockNavigation(): boolean {
    return this.hasUnsavedChanges
  }

  /**
   * Gets the validation state for form fields
   */
  @computed
  get fieldValidation(): FormFieldValidation {
    return this.$fieldValidation
  }

  /**
   * Gets the first invalid field information for focus management
   * Only checks fields that are required by the schema
   */
  @computed
  get firstInvalidField(): FieldToFocus | null {
    const fieldsToValidate: (keyof ContractChargeEditFormData)[] = [
      'codeType',
      'code',
      'description',
      'payerId',
      'plan',
      'methodology',
      'setting'
    ]

    for (const field of fieldsToValidate) {
      if (this.$fieldValidation[field]?.isInvalid) {
        return {
          type: 'charge',
          index: 0,
          field
        }
      }
    }

    return null
  }

  /**
   * Extracts enum options from the schema to prevent drift
   * Uses the store's translation function for localized drug type names
   */
  @computed
  get formFieldOptions(): FormFieldOptions {
    const chargeSchema = Schemas.validators.contractStandardCharge.shape

    const codeTypeValues = chargeSchema.code_type.options
    const codeTypeOptions = codeTypeValues.map(value => ({
      id: value,
      name: value
    }))

    const settingValues = chargeSchema.setting.options
    const settingOptions = settingValues.map(value => ({
      id: value,
      name: value.charAt(0).toUpperCase() + value.slice(1)
    }))

    const planTypeValues = chargeSchema.plan_type.options
    const planTypeOptions = planTypeValues.map(value => ({
      id: value,
      name: value
    }))

    const methodologyValues = chargeSchema.methodology.options
    const methodologyOptions = methodologyValues.map(value => ({
      id: value,
      name: value
        .split(' ')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    }))

    const drugTypeSchema = chargeSchema.drug_type_of_measurement.unwrap()
    const drugTypeValues = drugTypeSchema.options
      .map((option: { value?: unknown }) => option.value)
      .filter(
        (value: unknown): value is string =>
          value !== null && typeof value === 'string'
      ) as readonly string[]

    const drugTypeKeyPrefix =
      'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.summary.drugTypes'

    const drugTypeOptions = drugTypeValues.map(value => ({
      id: value,
      // biome-ignore lint/suspicious/noExplicitAny: Dynamic translation key requires any type
      name: this.t(`${drugTypeKeyPrefix}.${value}` as any) || value
    }))

    return {
      codeTypeOptions,
      settingOptions,
      planTypeOptions,
      methodologyOptions,
      drugTypeOptions
    }
  }

  /**
   * Actions
   */

  /**
   * Updates the mode dynamically
   */
  @action
  setMode(newMode: StandardChargeDetailMode): void {
    const oldMode = this.$mode
    this.$mode = newMode

    // Handle transitions that require form data initialization
    if (oldMode === 'view' && newMode === 'edit' && this.$charge) {
      // Transitioning from view to edit - initialize edit form
      this._initializeEditMode(this.$charge)
    } else if (newMode === 'view') {
      // Transitioning to view - clear form data and validation
      this.$formData = null
      this.$originalFormData = null
      this.$fieldValidation = {}
      this.$justSaved = false
    }
  }

  /**
   * Updates a field in the edit form
   */
  @action
  updateFormField(
    field: keyof ContractChargeEditFormData,
    value: string
  ): void {
    if (!this.$formData) return

    this.$formData = {
      ...this.$formData,
      [field]: value
    }
  }

  /**
   * Sets a field value in both the form data and original form data during initialization
   * This is useful for pre-populating fields that shouldn't be marked as "changed"
   */
  @action
  setInitialFormFieldValue(
    field: keyof ContractChargeEditFormData,
    value: string
  ): void {
    if (!this.$formData || !this.$originalFormData) return

    this.$formData = {
      ...this.$formData,
      [field]: value
    }
    this.$originalFormData = {
      ...this.$originalFormData,
      [field]: value
    }
  }

  /**
   * Sets the saving state
   */
  @action
  setSaving(saving: boolean): void {
    this.$isSaving = saving
  }

  /**
   * Marks the current form state as saved
   * Sets a flag that immediately prevents unsaved changes prompts
   */
  @action
  markAsSaved(): void {
    this.$justSaved = true
  }

  /**
   * Validates all required fields based on the schema
   * Only validates fields that are required by the schema
   * Returns true if all required fields are filled, false otherwise
   */
  @action
  validateForm(): boolean {
    if (!this.$formData) {
      return false
    }

    this.$fieldValidation = {}

    const requiredFields: (keyof ContractChargeEditFormData)[] = [
      'codeType',
      'code',
      'description',
      'payerId',
      'plan',
      'methodology',
      'setting'
    ]

    let isValid = true

    for (const field of requiredFields) {
      const value = this.$formData[field]
      const isEmpty = !value || String(value).trim() === ''

      if (isEmpty) {
        this.$fieldValidation[field] = {
          isInvalid: true,
          errorMessage: this.t(
            'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages.fieldRequired'
          )
        }
        isValid = false
      }
    }

    return isValid
  }

  /**
   * Clears validation for a specific field
   */
  @action
  clearFieldValidation(field: keyof ContractChargeEditFormData): void {
    if (this.$fieldValidation[field]) {
      const newValidation = { ...this.$fieldValidation }
      delete newValidation[field]
      this.$fieldValidation = newValidation
    }
  }

  /**
   * Private Methods
   */

  /**
   * Sets the load charge promise
   */
  @action
  private _setLoadChargePromise(value: Promise<void> | null): void {
    this.$loadChargePromise = value
  }

  /**
   * Sets charge and initializes form data based on mode
   */
  @action
  private _setChargeAndInitialize(charge: ContractChargeEntity): void {
    this.$charge = charge

    // Initialize form data based on mode
    if (this.$mode === 'edit' || this.$mode === 'view') {
      this._initializeEditMode(charge)
    } else if (this.$mode === 'duplicate') {
      this._initializeDuplicateMode(charge)
    }
  }

  /**
   * Sets the load contract payer promise
   */
  @action
  private _setLoadContractPayerPromise(value: Promise<void> | null): void {
    this.$loadContractPayerPromise = value
  }

  /**
   * Initializes form data for edit mode from a charge entity
   */
  @action
  private _initializeEditMode(charge: ContractChargeEntity): void {
    this.$formData = this._chargeEntityToFormData(charge)
    this.$originalFormData = { ...this.$formData }
    this.$justSaved = false
  }

  /**
   * Initializes form data for create mode with empty values
   * If a contractId is provided, loads the contract's payer
   */
  @action
  private _initializeCreateMode(
    payerId?: string,
    contractId?: string | null
  ): void {
    this.$formData = {
      codeType: '',
      code: '',
      payerId: payerId || '',
      description: '',
      contractedRate: '',
      plan: '',
      methodology: '',
      standardChargeAlgorithm: '',
      setting: '',
      minimumCharge: '',
      maximumCharge: '',
      estimatedAmount: '',
      discountedCash: '',
      grossCharge: '',
      drugUnitOfMeasurement: '',
      drugTypeOfMeasurement: '',
      additionalGenericNotes: '',
      additionalPayerNotes: ''
    }
    this.$originalFormData = { ...this.$formData }
    this.$justSaved = false

    // If no explicit payerId was provided but we have a contractId,
    // load the contract's payer asynchronously
    if (!payerId && contractId) {
      void this._loadContractPayer(contractId)
    }
  }

  /**
   * Loads the contract's payer and sets it in the form data
   * Only used in create mode when contractId is provided but payerId is not
   * Uses promise caching to prevent multiple concurrent fetches
   */
  private async _loadContractPayer(contractId: string): Promise<void> {
    // Return existing promise if already loading
    if (this.$loadContractPayerPromise) {
      return this.$loadContractPayerPromise
    }

    // Store the promise so concurrent calls can await it
    const promise = (async () => {
      this.loader.setIsLoading(true)

      try {
        const contract =
          await this.rootStore.stores.contractsStore.fetchContractById(
            contractId
          )

        if (contract?.payer_id) {
          // Use setInitialFormFieldValue to update both formData and originalFormData
          // This ensures the pre-populated payer isn't marked as a change
          this.setInitialFormFieldValue('payerId', contract.payer_id)
        }
      } catch (error) {
        this.loader.setError(error)
      } finally {
        this.loader.setIsLoading(false)
        // Clear the load promise when done
        this._setLoadContractPayerPromise(null)
      }
    })()

    this._setLoadContractPayerPromise(promise)
    return promise
  }

  /**
   * Initializes form data for duplicate mode from an existing charge
   * Sets originalFormData to empty so pre-populated values are treated as unsaved changes
   */
  @action
  private _initializeDuplicateMode(charge: ContractChargeEntity): void {
    this.$formData = this._chargeEntityToFormData(charge)
    // Set original to empty form so the pre-populated data counts as unsaved changes
    // This ensures the "Create New Charge" button is enabled immediately
    this.$originalFormData = {
      codeType: '',
      code: '',
      payerId: '',
      description: '',
      contractedRate: '',
      plan: '',
      methodology: '',
      standardChargeAlgorithm: '',
      setting: '',
      minimumCharge: '',
      maximumCharge: '',
      estimatedAmount: '',
      discountedCash: '',
      grossCharge: '',
      drugUnitOfMeasurement: '',
      drugTypeOfMeasurement: '',
      additionalGenericNotes: '',
      additionalPayerNotes: ''
    }
    this.$justSaved = false
  }

  /**
   * Converts a charge entity to form data
   */
  private _chargeEntityToFormData(
    charge: ContractChargeEntity
  ): ContractChargeEditFormData {
    return {
      codeType: charge.codeType || '',
      code: charge.code || '',
      payerId: charge.payerId || '',
      description: charge.description || '',
      contractedRate: String(charge.contractedRate ?? ''),
      plan: charge.plan || '',
      methodology: charge.methodology || '',
      standardChargeAlgorithm: charge.standardChargeAlgorithm || '',
      setting: charge.setting || '',
      minimumCharge: String(charge.minimumCharge ?? ''),
      maximumCharge: String(charge.maximumCharge ?? ''),
      estimatedAmount: String(charge.estimatedAmount ?? ''),
      discountedCash: String(charge.discountedCash ?? ''),
      grossCharge: String(charge.grossCharge ?? ''),
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || ''
    }
  }
}
