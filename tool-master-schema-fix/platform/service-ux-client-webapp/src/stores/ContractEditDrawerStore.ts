import type { CalendarDate } from '@internationalized/date'
import { action, computed, makeObservable, observable } from 'mobx'
import type { ContractDomain } from '@/library-common-resources/validators/domains/Contract'
import { ContractEntity } from '@/src/entities/ContractEntity'
import {
  dateStringToCalendarDate,
  dateValueToISODateTime
} from '@/src/libs/helpers/dates'
import { isDuplicateContractNameError } from '@/src/libs/helpers/isDuplicateContractNameError'
import { UnsavedChangesTrackerStore } from '@/src/libs/helpers/UnsavedChangesTrackerStore'
import {
  type ContractCommonFormField,
  validateContractCommonFields
} from '@/src/libs/validation/contractFormValidation'
import { BaseStore } from '@/src/stores/BaseStore'
import type { ContractsStore } from '@/src/stores/ContractsStore'
import {
  DRAWER_CLOSE_ANIMATION_DURATION,
  DrawerStore
} from '@/src/stores/DrawerStore'
import type { RootStore } from '@/src/stores/RootStore'

/**
 * Statuses the user can toggle between in the Edit Contract drawer.
 */
export const TOGGLEABLE_STATUSES = ['active', 'inactive'] as const
export type ToggleableStatus = (typeof TOGGLEABLE_STATUSES)[number]

/**
 * Field keys the edit drawer can attach validation errors to. Extends the
 * shared common-field union with status (which only the edit drawer exposes,
 * so it can't live on the shared contract form validator).
 */
type ContractEditFormField = ContractCommonFormField | 'status'

/**
 * Snapshot of the fields tracked for unsaved-changes detection. organizationIds
 * is compared sorted so re-selecting the same set in a different order doesn't
 * register as a change.
 */
type ContractEditFormState = {
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: string | null
  endDate: string | null
  status: string | null
}

type ContractEditForm = {
  contractName: string
  payer: string
  organizationIds: string[]
  effectiveDate: CalendarDate | null
  endDate: CalendarDate | null
  status: ContractDomain.ContractStatusEnum | null
  validationErrors: Partial<Record<ContractEditFormField, string>>
  isSaving: boolean
}

/**
 * Store backing the Edit Contract pane, reachable from both the contracts
 * list row menu and the contract details page. A pane (not a route-based
 * drawer) since it must be opened from two unrelated route trees.
 * Composed into ContractsStore rather than inlined, mirroring how
 * ContractsCreateStore composes UnsavedChangesTrackerStore/SSEProgressTracker.
 */
export class ContractEditDrawerStore extends BaseStore {
  private readonly _contractsStore: ContractsStore

  public readonly drawerStore: DrawerStore<ContractEntity>

  @observable private $contractId: string | null = null
  @observable private $form: ContractEditForm = {
    contractName: '',
    payer: '',
    organizationIds: [],
    effectiveDate: null,
    endDate: null,
    status: null,
    validationErrors: {},
    isSaving: false
  }

  private readonly _changesTracker =
    new UnsavedChangesTrackerStore<ContractEditFormState>()

  /**
   * Handle for the deferred field-clear scheduled by close(); not observable,
   * mirroring DrawerStore's own internal (non-reactive) bookkeeping fields.
   */
  private _resetFormFieldsTimeoutId: ReturnType<typeof setTimeout> | null = null

  /**
   * Tracks the most recent contractId that initFromContractId was asked to load,
   * so an in-flight fetchContractById can detect a subsequent switch to a
   * different contract and skip overwriting the newer form state.
   */
  private _lastRequestedContractId: string | null = null

  constructor(rootStore: RootStore, contractsStore: ContractsStore) {
    super(rootStore, null)
    this._contractsStore = contractsStore

    this.drawerStore = new DrawerStore<ContractEntity>(rootStore, {
      type: 'drawer'
    })

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Opens the drawer imperatively and populates the form from the given contract.
   * Used for programmatic open (e.g. tests); normal app flow navigates to the
   * edit route which triggers initFromContractId via the route's `beforeLoad`.
   */
  @action
  openEditContractDrawer(contract: ContractEntity): void {
    this._clearPendingFormFieldsReset()
    this._lastRequestedContractId = contract.id
    this._populateForm(contract)
    this.drawerStore.open()
  }

  /**
   * Populates the edit form from a contract ID, using the first available
   * cache source (details store → contracts list → API fetch). Called by the
   * edit route's `beforeLoad` so the form is populated before the drawer
   * component mounts. Short-circuits only when the drawer is already open on
   * the same contract, so a close-then-reopen inside the animation window
   * still repopulates with fresh cache values instead of leaking the prior
   * (about-to-be-cleared) form state.
   */
  @action
  initFromContractId(contractId: string): void {
    if (this.drawerStore.isOpen && this.$contractId === contractId) {
      return
    }

    this._clearPendingFormFieldsReset()
    this._lastRequestedContractId = contractId

    const detailsStore = this._contractsStore.getDetailsStore(contractId)
    const cachedDetails = detailsStore.contractDetails
    if (cachedDetails) {
      this._populateForm(cachedDetails)
      return
    }

    const cachedContract = this._contractsStore.getContractById(contractId)
    if (cachedContract) {
      this._populateForm(new ContractEntity(cachedContract))
      return
    }

    this._contractsStore
      .fetchContractById(contractId)
      .then(contract => {
        // Guard against a stale resolve after the user switched to a different
        // contract's edit route while this fetch was still in flight.
        if (this._lastRequestedContractId !== contractId) {
          return
        }
        this._populateForm(new ContractEntity(contract))
      })
      .catch(error => {
        if (this._lastRequestedContractId !== contractId) {
          return
        }
        this.logger.error('Failed to fetch contract for edit drawer:', error)
      })
  }

  /**
   * Resets only the unsaved-changes tracker (used by UnsavedChangesPrompt
   * onLeave so the blocker clears before navigation proceeds).
   */
  resetUnsavedChanges(): void {
    this._changesTracker.reset()
  }

  /**
   * Closes the drawer without saving. Also clears the form's dirty-tracking
   * state — this store (and its UnsavedChangesPrompt) is mounted globally and
   * never unmounts, so without this the next navigation attempt would see
   * stale unsaved changes and prompt again even after a discard.
   *
   * Clearing the tracker happens immediately, but clearing the visible field
   * values is deferred until the pane's close animation finishes (mirroring
   * DrawerStore's own data-clearing delay) so FormFields doesn't flash blank
   * while the pane is still sliding shut.
   */
  close(): void {
    this._changesTracker.reset()
    this._clearPendingFormFieldsReset()
    this._resetFormFieldsTimeoutId = setTimeout(() => {
      this._resetFormFields()
    }, DRAWER_CLOSE_ANIMATION_DURATION)
    // Trigger navigation back to the parent route; useDrawerRouteSync in the
    // parent sets the onRequestClose handler that performs the navigation.
    void this.drawerStore.requestClose()
  }

  /**
   * Validates the form and updates validation errors
   */
  validateForm(): boolean {
    const errors = validateContractCommonFields(
      {
        contractName: this.$form.contractName,
        payer: this.$form.payer,
        organizationIds: this.$form.organizationIds,
        effectiveDate: this.$form.effectiveDate,
        endDate: this.$form.endDate
      },
      this.t
    )

    this._setValidationErrors({})
    for (const error of errors) {
      this._setFieldError(error.field, error.message)
    }

    // Mirror the server-side guard: activating without organizations is not
    // allowed. Surface it as a status-field error rather than blocking the
    // picker, so the user sees why they can't activate right where they'd act.
    if (
      this.$form.status === 'active' &&
      this.$form.organizationIds.length === 0
    ) {
      this._setFieldError(
        'status',
        this.t(
          'routes.truePay.contractDetails.contractId.editContract.fields.statusNoOrganizationsError'
        )
      )
    }

    return Object.keys(this.$form.validationErrors).length === 0
  }

  /**
   * Saves the contract, replacing all owned fields (not a partial diff).
   * Status is included in the payload when the form holds a non-null value
   * (contracts with a toggleable status expose it in the drawer); cms is left
   * untouched since it isn't part of the payload.
   *
   * The grid refresh runs fire-and-forget after the save resolves: it's a
   * best-effort sync for the contracts list, and a failure there shouldn't
   * surface as a save failure since the update itself already succeeded.
   */
  async saveContract(): Promise<void> {
    if (!this.$contractId) {
      throw new Error('Cannot save contract: missing contract ID')
    }

    const contractId = this.$contractId

    const payload: ContractDomain.ContractsPutRequest = {
      contract_name: this.$form.contractName,
      payer_id: this.$form.payer,
      organization_ids: this.$form.organizationIds,
      effective_date_start: this._effectiveDateISO ?? '',
      effective_date_end: this._endDateISO ?? '',
      ...(this.$form.status !== null && { status: this.$form.status })
    }

    this._setIsSaving(true)

    try {
      const updatedContract =
        await this.environment.contractsRestService.updateContract(
          contractId,
          payload
        )

      this._contractsStore.addContract(updatedContract)

      // Update the details store directly from the mutation response instead
      // of refetching, mirroring ContractDetailsStore.activateContract /
      // deactivateContract. Only touches it if details were already loaded
      // (e.g. the drawer was opened from the details page).
      const detailsStore = this._contractsStore.getDetailsStore(contractId)
      if (detailsStore.contractDetails) {
        detailsStore.applyUpdatedContract(updatedContract)
      }

      this._captureInitialState()
    } catch (error) {
      this.logger.error('Failed to update contract:', error)

      if (isDuplicateContractNameError(error)) {
        this._setFieldError(
          'contractName',
          this.t(
            'routes.truePay.createContract.contractDetails.contractNameDuplicateError'
          )
        )
      }

      throw error
    } finally {
      this._setIsSaving(false)
    }

    this._contractsStore.refreshContracts().catch(error => {
      this.logger.error('Failed to refresh contracts after update:', error)
    })
  }

  /**
   * Computed Properties
   */

  @computed
  get contractName(): string {
    return this.$form.contractName
  }

  @computed
  get payer(): string {
    return this.$form.payer
  }

  @computed
  get organizationIds(): string[] {
    return this.$form.organizationIds
  }

  @computed
  get effectiveDate(): CalendarDate | null {
    return this.$form.effectiveDate
  }

  @computed
  get endDate(): CalendarDate | null {
    return this.$form.endDate
  }

  @computed
  get status(): ContractDomain.ContractStatusEnum | null {
    return this.$form.status
  }

  /** True when the status can be toggled between active/inactive in the edit form. */
  @computed
  get isStatusEditable(): boolean {
    return (
      this.$form.status !== null &&
      (TOGGLEABLE_STATUSES as readonly string[]).includes(this.$form.status)
    )
  }

  @computed
  get isSaving(): boolean {
    return this.$form.isSaving
  }

  @computed
  get isSaveButtonDisabled(): boolean {
    return this.$form.isSaving
  }

  @computed
  get hasUnsavedChanges(): boolean {
    return this._changesTracker.hasUnsavedChanges(this._getCurrentState())
  }

  /**
   * Actions
   */

  @action
  setContractName(value: string): void {
    this.$form.contractName = value
    this._clearFieldError('contractName')
  }

  @action
  setPayer(value: string): void {
    this.$form.payer = value
    this._clearFieldError('payer')
  }

  @action
  setOrganizationIds(value: string[]): void {
    this.$form.organizationIds = value
    this._clearFieldError('organization')
    // Adding orgs can resolve the 'activation without organizations' status
    // error surfaced by validateForm; clear it so it doesn't stick around.
    this._clearFieldError('status')
  }

  @action
  setEffectiveDate(value: CalendarDate | null): void {
    this.$form.effectiveDate = value
    this._clearFieldError('effectiveDate')
  }

  @action
  setStatus(value: ToggleableStatus): void {
    this.$form.status = value
    this._clearFieldError('status')
  }

  @action
  setEndDate(value: CalendarDate | null): void {
    this.$form.endDate = value
    this._clearFieldError('endDate')
  }

  getFieldError(field: ContractEditFormField): string {
    return this.$form.validationErrors[field] ?? ''
  }

  hasFieldError(field: ContractEditFormField): boolean {
    return this.getFieldError(field).trim() !== ''
  }

  /**
   * Private Methods
   */

  @action
  private _populateForm(contract: ContractEntity): void {
    this.$contractId = contract.id
    this.$form.contractName = contract.contractName
    this.$form.payer = contract.payerId ?? ''
    this.$form.organizationIds = contract.organizationIds
    this.$form.effectiveDate = contract.effectiveDateStart
      ? dateStringToCalendarDate(contract.effectiveDateStart)
      : null
    this.$form.endDate = contract.effectiveDateEnd
      ? dateStringToCalendarDate(contract.effectiveDateEnd)
      : null
    this.$form.status = contract.status ?? null
    this.$form.validationErrors = {}
    this.drawerStore.setData(contract)
    this._captureInitialState()
  }

  private _captureInitialState(): void {
    this._changesTracker.saveCurrentState(this._getCurrentState())
  }

  private _getCurrentState(): ContractEditFormState {
    return {
      contractName: this.$form.contractName,
      payer: this.$form.payer,
      organizationIds: [...this.$form.organizationIds].sort(),
      effectiveDate: this._effectiveDateISO,
      endDate: this._endDateISO,
      status: this.$form.status
    }
  }

  /**
   * Clears the form fields back to blank. Safe to call on any close path
   * (save, discard, or no-op close) since the next openEditContractDrawer()
   * call always repopulates from the contract.
   */
  @action
  private _resetFormFields(): void {
    this.$contractId = null
    this.$form.contractName = ''
    this.$form.payer = ''
    this.$form.organizationIds = []
    this.$form.effectiveDate = null
    this.$form.endDate = null
    this.$form.status = null
    this.$form.validationErrors = {}
    this._resetFormFieldsTimeoutId = null
  }

  /**
   * Cancels a pending deferred field clear scheduled by close(), if any.
   */
  private _clearPendingFormFieldsReset(): void {
    if (this._resetFormFieldsTimeoutId !== null) {
      clearTimeout(this._resetFormFieldsTimeoutId)
      this._resetFormFieldsTimeoutId = null
    }
  }

  private get _effectiveDateISO(): string | null {
    return this.$form.effectiveDate
      ? dateValueToISODateTime(this.$form.effectiveDate)
      : null
  }

  private get _endDateISO(): string | null {
    return this.$form.endDate
      ? dateValueToISODateTime(this.$form.endDate)
      : null
  }

  @action
  private _setIsSaving(isSaving: boolean): void {
    this.$form.isSaving = isSaving
  }

  @action
  private _setValidationErrors(
    errors: Partial<Record<ContractEditFormField, string>>
  ): void {
    this.$form.validationErrors = errors
  }

  @action
  private _setFieldError(field: ContractEditFormField, message: string): void {
    this.$form.validationErrors[field] = message
  }

  @action
  private _clearFieldError(field: ContractEditFormField): void {
    delete this.$form.validationErrors[field]
  }
}
