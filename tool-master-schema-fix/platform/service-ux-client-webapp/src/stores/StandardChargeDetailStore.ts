import { action, computed, makeObservable, observable } from 'mobx'
import type { Nullish } from '@/library-common-resources/types/helpers'
import { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { getContractChargeFormFieldOptions } from '@/src/components/routes/TruePayRoute/shared/formOptions'
import { ContractChargeEntity } from '@/src/entities/ContractChargeEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { validateStandardChargeFormData } from '@/src/stores/StandardChargeFormValidation'
import {
  ALL_FORM_FIELDS,
  type ContractChargeEditFormData,
  type ContractChargeFormFieldOptions,
  emptyFormData,
  type FormFieldOption,
  type FormFieldValidation,
  type ReturnToTab,
  type StandardChargeDetailMode,
  type StandardChargeDetailStoreOptions
} from './StandardChargeDetailStore.types'

// Re-export types for convenience
export type {
  ContractChargeEditFormData,
  ContractChargeFormFieldOptions,
  FormFieldOption,
  FormFieldValidation,
  ReturnToTab,
  StandardChargeDetailMode,
  StandardChargeDetailStoreOptions
}
export { ALL_FORM_FIELDS }

const TRANS_BASE =
  'routes.truePay.contractDetails.contractId.standardCharges.standardChargeId.messages' as const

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
  // Plain (non-observable) promise refs — used only for deduplication, not tracked by MobX
  private $loadChargePromise: Promise<void> | null = null
  private $loadContractPayerPromise: Promise<void> | null = null
  @observable private $returnTo: ReturnToTab | undefined = undefined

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
   * Saves the current form as either a new or existing standard charge.
   * Returns the operation type to allow the handler to decide post-save UX.
   */
  async saveCharge(): Promise<'create' | 'update'> {
    if (!this.$formData) {
      throw new Error(this.t(`${TRANS_BASE}.saveFailed`))
    }

    const rawUpdatePayload = this._buildRawUpdatePayload(this.$formData)
    const parsedUpdatePayload =
      ContractDomain.validators.ContractStandardChargePutRequestSchema.safeParse(
        rawUpdatePayload
      )

    if (!parsedUpdatePayload.success) {
      throw new Error(this.t(`${TRANS_BASE}.validationErrorDescription`))
    }

    if (this.shouldCreateOnSave) {
      const contractId = this._resolveCreateContractId()

      if (!contractId) {
        throw new Error(this.t(`${TRANS_BASE}.missingContractId`))
      }

      const rawCreatePayload = {
        ...parsedUpdatePayload.data,
        contract_id: contractId
      }
      const parsedCreatePayload =
        ContractDomain.validators.ContractStandardChargePostRequestSchema.safeParse(
          rawCreatePayload
        )

      if (!parsedCreatePayload.success) {
        throw new Error(this.t(`${TRANS_BASE}.validationErrorDescription`))
      }

      const createdCharge =
        await this.environment.contractsRestService.createStandardCharge(
          parsedCreatePayload.data
        )

      this.updateCharge(new ContractChargeEntity(createdCharge))
      return 'create'
    }

    const chargeId = this.$charge?.id
    if (!chargeId) {
      throw new Error(this.t(`${TRANS_BASE}.missingChargeId`))
    }

    const updatedCharge =
      await this.environment.contractsRestService.updateStandardCharge(
        chargeId,
        parsedUpdatePayload.data
      )

    this.updateCharge(new ContractChargeEntity(updatedCharge))
    return 'update'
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
   * Determines if the save button should be disabled.
   * Disabled only when currently saving.
   */
  @computed
  get isSaveButtonDisabled(): boolean {
    return this.isSaving
  }

  /**
   * Gets the contract ID from the charge or the initial value
   */
  @computed
  get contractId(): string | null {
    return this.$charge?.contractId || this.$contractId
  }

  /**
   * Gets the returnTo navigation hint
   */
  @computed
  get returnTo(): ReturnToTab | undefined {
    return this.$returnTo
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
   * Gets the validation state for form fields
   */
  @computed
  get fieldValidation(): FormFieldValidation {
    return this.$fieldValidation
  }

  /**
   * Extracts enum options from the schema to prevent drift.
   * MobX @computed handles memoization — no manual cache needed.
   */
  @computed
  get formFieldOptions(): ContractChargeFormFieldOptions {
    return getContractChargeFormFieldOptions(this.rootStore.i18nHelpers)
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
   * Sets the returnTo navigation hint.
   * Accepts the raw string from URL search params and narrows it to the known ReturnToTab union.
   * Unknown values are silently ignored (treated as undefined).
   */
  @action
  setReturnTo(returnTo: string | undefined): void {
    const VALID_RETURN_TO_TABS: readonly ReturnToTab[] = [
      'summary',
      'top-claims'
    ]

    // find() narrows the raw string to the ReturnToTab union without a cast
    this.$returnTo = VALID_RETURN_TO_TABS.find(tab => tab === returnTo)
  }

  /**
   * Updates the charge with fresh data after a save
   * This ensures the UI reflects the latest data without needing a full reload
   */
  @action
  updateCharge(charge: ContractChargeEntity): void {
    this.$charge = charge

    // If in edit mode, update form data to reflect the saved changes
    if (this.isEditMode) {
      this._initializeEditMode(charge)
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

    this.$fieldValidation = validateStandardChargeFormData(
      this.$formData,
      this.rootStore.i18nHelpers
    )

    return Object.keys(this.$fieldValidation).length === 0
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
    this.$formData = emptyFormData({ payerId: payerId ?? '' })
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
    // Set original to empty form so the pre-populated data counts as unsaved changes.
    // This ensures the "Create New Charge" button is enabled immediately.
    this.$originalFormData = emptyFormData()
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
      payerName: charge.payerName || '',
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
      standardChargePercentage: String(charge.standardChargePercentage ?? ''),
      drugUnitOfMeasurement: charge.drugUnitOfMeasurement || '',
      drugTypeOfMeasurement: charge.drugTypeOfMeasurement || '',
      additionalGenericNotes: charge.additionalGenericNotes || '',
      additionalPayerNotes: charge.additionalPayerNotes || '',
      modifiers: charge.modifiers || ''
    }
  }

  private _resolveCreateContractId(): string | null {
    if (this.$contractId) {
      return this.$contractId
    }

    if (this.$mode === 'duplicate' && this.$charge?.contractId) {
      return this.$charge.contractId
    }

    return null
  }

  private _buildRawUpdatePayload(
    formData: ContractChargeEditFormData
  ): ContractDomain.ContractStandardChargePutRequest {
    const validatedCodeType = this._validateCodeType(formData.codeType)

    return {
      code_type: validatedCodeType,
      code: formData.code,
      payer_id: formData.payerId || undefined,
      payer_name: this._toOptionalString(formData.payerName),
      description: formData.description,
      standard_charge_dollar: this._parseNumericValue(formData.contractedRate),
      plan_type: this._validateOptionalPlanType(formData.plan),
      methodology: this._validateOptionalMethodology(formData.methodology),
      standard_charge_algorithm: this._toOptionalString(
        formData.standardChargeAlgorithm
      ),
      setting: this._validateOptionalSetting(formData.setting),
      minimum_charge: this._parseNumericValue(formData.minimumCharge),
      maximum_charge: this._parseNumericValue(formData.maximumCharge),
      estimated_amount: this._parseNumericValue(formData.estimatedAmount),
      discounted_cash: this._parseNumericValue(formData.discountedCash),
      gross_charge: this._parseNumericValue(formData.grossCharge),
      standard_charge_percentage: this._parseNumericValue(
        formData.standardChargePercentage
      ),
      drug_unit_of_measurement: this._toOptionalString(
        formData.drugUnitOfMeasurement
      ),
      drug_type_of_measurement: this._validateOptionalDrugType(
        formData.drugTypeOfMeasurement
      ),
      additional_generic_notes: this._toOptionalString(
        formData.additionalGenericNotes
      ),
      additional_payer_notes: this._toOptionalString(
        formData.additionalPayerNotes
      ),
      modifiers: this._toOptionalString(formData.modifiers)
    }
  }

  private _validateCodeType(
    value: string
  ): ContractDomain.ContractStandardCharge['code_type'] {
    const trimmed = value.trim()
    const parsedValue =
      ContractDomain.validators.ContractStandardChargeSchema.shape.code_type.safeParse(
        trimmed
      )

    if (!parsedValue.success) {
      throw new Error(this.t(`${TRANS_BASE}.invalidCodeType`))
    }

    return parsedValue.data
  }

  /**
   * `plan_type` has no `null` variant in the schema and is in
   * REQUIRED_FIELDS, so `validateForm` blocks submission before this can
   * ever receive a blank value — `undefined` (omit from payload) is correct
   * here, unlike the nullable optional fields below.
   */
  private _validateOptionalPlanType(
    value: string
  ): ContractDomain.ContractStandardCharge['plan_type'] | undefined {
    const trimmed = value.trim()
    if (!trimmed) {
      return undefined
    }

    const parsedValue =
      ContractDomain.validators.ContractStandardChargeSchema.shape.plan_type.safeParse(
        trimmed
      )

    return parsedValue.success ? parsedValue.data : undefined
  }

  /**
   * `methodology` has no `null` variant in the schema and is in
   * REQUIRED_FIELDS, so `validateForm` blocks submission before this can
   * ever receive a blank value — `undefined` (omit from payload) is correct
   * here, unlike the nullable optional fields below.
   */
  private _validateOptionalMethodology(
    value: string
  ): ContractDomain.ContractStandardCharge['methodology'] | undefined {
    const trimmed = value.trim()
    if (!trimmed) {
      return undefined
    }

    const parsedValue =
      ContractDomain.validators.ContractStandardChargeSchema.shape.methodology.safeParse(
        trimmed
      )

    return parsedValue.success ? parsedValue.data : undefined
  }

  /**
   * `setting` has no `null` variant in the schema and is in
   * REQUIRED_FIELDS, so `validateForm` blocks submission before this can
   * ever receive a blank value — `undefined` (omit from payload) is correct
   * here, unlike the nullable optional fields below.
   */
  private _validateOptionalSetting(
    value: string
  ): ContractDomain.ContractStandardCharge['setting'] | undefined {
    const trimmed = value.trim()
    if (!trimmed) {
      return undefined
    }

    const parsedValue =
      ContractDomain.validators.ContractStandardChargeSchema.shape.setting.safeParse(
        trimmed
      )

    return parsedValue.success ? parsedValue.data : undefined
  }

  /**
   * Returns `null` when blank so the PUT payload explicitly clears the field
   * instead of omitting it (which would leave the existing backend value
   * untouched).
   */
  private _validateOptionalDrugType(
    value: string
  ): ContractDomain.ContractStandardCharge['drug_type_of_measurement'] | null {
    const trimmed = value.trim()
    if (!trimmed) {
      return null
    }

    const parsedValue =
      ContractDomain.validators.ContractStandardChargeSchema.shape.drug_type_of_measurement.safeParse(
        trimmed
      )

    return parsedValue.success ? parsedValue.data : null
  }

  /**
   * Parses a numeric form field, returning `null` when blank so the PUT
   * payload explicitly clears the field instead of omitting it (which
   * would leave the existing backend value untouched).
   */
  private _parseNumericValue(value: string): Nullish<number> {
    const trimmed = value.trim()
    if (!trimmed) {
      return null
    }

    const parsedValue = Number(trimmed)
    if (!Number.isFinite(parsedValue)) {
      throw new Error(this.t(`${TRANS_BASE}.numericInvalidNumber`))
    }

    return parsedValue
  }

  /**
   * Converts a string form field to its payload value, returning `null` when
   * blank so the PUT payload explicitly clears the field instead of omitting
   * it (which would leave the existing backend value untouched).
   */
  private _toOptionalString(value: string): Nullish<string> {
    const trimmed = value.trim()
    return trimmed ? trimmed : null
  }
}
