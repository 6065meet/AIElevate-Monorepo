import { action, computed, makeObservable, observable } from 'mobx'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { EHRVendorDomain } from '@/library-common-resources/validators/domains/EHRVendor'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { BaseStore } from '@/src/stores/BaseStore'
import { type FieldLabelMap, FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import {
  type OrganizationDetailsFormField,
  OrganizationDetailsFormSchema,
  type OrganizationDetailsFormState
} from './UpsertOrganizationDetailsFormStore.schema'

/**
 * Store for managing organization details form state
 * Handles name, description, EHR vendor, administrators, and transfer frequency
 * Includes its own loader for GET operations and saver for save operations
 * Uses FormValidator with Zod schema validation
 */
export class UpsertOrganizationDetailsFormStore extends BaseStore {
  // Form handles all form state and validation
  @observable private $form: FormStore<
    typeof OrganizationDetailsFormSchema.shape,
    OrganizationDetailsFormState,
    OrganizationDetailsFormField
  >

  // Organization ID for this form instance
  @observable private $organizationId: string | null = null

  // Tracks whether the form has been initialized with data
  @observable private $isInitialized: boolean = false

  // Section-level organization alert state (used in edit summary/details section)
  @observable private $sectionErrorMessage: string = ''

  // Set of known-valid admin emails received from the backend user list.
  // Cleared on reset() so the invalid-admin filter does not re-fire during a
  // discard/close sequence (when the form is restored to initial state).
  @observable.ref private $knownAdminEmails: ReadonlySet<string> | undefined =
    undefined

  // LoaderStores for async operations
  public readonly loader: LoaderStore
  public readonly saver: LoaderStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)
    this.parent = parent

    // Initialize Form with schema, default state, and field labels
    this.$form = new FormStore<
      typeof OrganizationDetailsFormSchema.shape,
      OrganizationDetailsFormState,
      OrganizationDetailsFormField
    >(this.rootStore, {
      schema: OrganizationDetailsFormSchema,
      fieldLabels: {
        name: 'common.labels.organizationName',
        description: 'common.labels.description',
        ehrVendorId: 'common.labels.systemVendor',
        administrators: 'common.labels.assignAdmins',
        frequency: 'common.labels.transferFrequency'
      },
      focusOnValidationFailure: true
    })

    // Initialize LoaderStores
    this.loader = new LoaderStore(rootStore)
    this.saver = new LoaderStore(rootStore)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Get the form store
   */
  @computed
  get form(): FormStore<
    typeof OrganizationDetailsFormSchema.shape,
    OrganizationDetailsFormState,
    OrganizationDetailsFormField
  > {
    return this.$form
  }

  /**
   * Get the organization ID
   */
  @computed
  get organizationId(): string | null {
    return this.$organizationId
  }

  /**
   * Check if the form has been initialized with data
   */
  @computed
  get isInitialized(): boolean {
    return this.$isInitialized
  }

  /**
   * Whether any form field currently has a live validation error.
   */
  @computed
  get hasFieldValidationErrors(): boolean {
    return Object.values(this.$form.errors).some(Boolean)
  }

  /**
   * Organization-details section error message shown above the form.
   * Prefers the backend-derived message (e.g. `missing_administrators`) and
   * falls back to a generic prompt when only live field validation errors
   * exist, so any error state surfaces the inline banner.
   */
  @computed
  get sectionErrorMessage(): string {
    if (this.$sectionErrorMessage.length > 0) {
      return this.$sectionErrorMessage
    }
    if (this.hasFieldValidationErrors) {
      return this.t(
        'routes.ehrConnection.2.editOrganization.validationBanner.description'
      )
    }
    return ''
  }

  /**
   * Whether the organization-details section should render an error banner.
   */
  @computed
  get showSectionErrorBanner(): boolean {
    return this.sectionErrorMessage.length > 0
  }

  /**
   * Whether this store is in edit mode (has an organization ID set).
   */
  @computed
  get isEditMode(): boolean {
    return !!this.$organizationId
  }

  /**
   * Whether the form should display a loading skeleton.
   * In edit mode, loading is shown while fetching data; in create mode there is no initial load.
   * Note: EHR vendor loading (`isEhrVendorLoading`) is a UI concern and handled in the component.
   */
  @computed
  get isFormLoading(): boolean {
    return this.isEditMode
      ? this.loader.isLoading || !this.$isInitialized
      : false
  }

  /**
   * EHR vendors are loaded and owned by the parent EhrConnectionStore.
   * Create mode only offers vendors the wizard knows how to configure (see
   * _isVendorSelectableForCreate) — flag-gated ones appear once released, and
   * unknown vendors seeded in the backend are hidden since there is no
   * front-end connection flow for them. Edit mode always returns the full
   * list so existing organizations remain editable even when their vendor is
   * hidden for new creation.
   */
  @computed
  get ehrVendorData() {
    if (this.isEditMode) {
      return this.parent.ehrVendorData
    }

    return this.parent.ehrVendorData.filter(vendor =>
      this._isVendorSelectableForCreate(vendor)
    )
  }

  /**
   * Whether the create wizard supports setting up the given vendor, keyed by
   * normalized `ehr_vendor_id`. Released vendors are always selectable;
   * pre-release ones are gated by their feature flag. Anything else has no
   * create flow on the front-end, so offering it would only dead-end the user.
   */
  private _isVendorSelectableForCreate(
    vendor: EHRVendorDomain.EHRVendor
  ): boolean {
    switch (vendor.id.trim().toLowerCase()) {
      case 'nextgen':
        return true
      case 'athena':
        return this.stores.rbacStore.shouldShowAthenahealthVendor
      case 'paragon':
        return this.stores.rbacStore.shouldShowParagonVendor
      default:
        return false
    }
  }

  @computed
  get isEhrVendorLoading(): boolean {
    return this.parent.isEhrVendorLoading
  }

  @computed
  get ehrVendorError(): Error | null {
    return this.parent.ehrVendorError
  }

  /**
   * Get field label translation keys for validation errors
   * Maps raw field names to translation keys (translated at runtime)
   * Uses the same keys that the form components use for consistency
   */
  @computed
  private get fieldLabels() {
    return {
      name: 'common.labels.organizationName',
      description: 'common.labels.description',
      ehrVendorId: 'common.labels.systemVendor',
      administrators: 'common.labels.assignAdmins',
      frequency: 'common.labels.transferFrequency'
    } satisfies FieldLabelMap<OrganizationDetailsFormField>
  }

  /**
   * Get the translation key for a field label
   */
  getFieldLabelKey(field: OrganizationDetailsFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Get the translated label for a field
   */
  getFieldLabel(field: OrganizationDetailsFormField) {
    const key = this.getFieldLabelKey(field)
    return this.t(key)
  }

  /**
   * Validate all form fields with translated field labels
   * Field labels are provided during FormStore construction
   * Returns true if valid, false if there are errors
   */
  validateAll(): boolean {
    return this.$form.validateAll()
  }

  /**
   * Validates that the organization name is unique (case-insensitive).
   * Should be called after validateAll() succeeds.
   * In edit mode (organizationId is set), the current organization is excluded.
   * Returns true if the name is unique or data is not yet loaded, false if a duplicate exists
   */
  validateNameUnique(): boolean {
    const name = this.$form.getValue('name')
    if (!name) return true // Required check is handled by validateAll()

    const allOrganizations = this.stores.organizationsStore.allOrganizations
    if (!allOrganizations) return true // Data not yet loaded — skip

    const normalizedName = name.trim().toLowerCase()
    const duplicate = allOrganizations.find(org => {
      const orgName = org.name.trim().toLowerCase()
      if (this.$organizationId) {
        return org.id !== this.$organizationId && orgName === normalizedName
      }
      return orgName === normalizedName
    })

    if (duplicate) {
      this.$form.setCustomError(
        'name',
        this.t('common.errors.duplicateOrganizationName')
      )
      this.$form.focusFirstInvalidControl()
      return false
    }

    return true
  }

  /**
   * Save organization details
   * Updates only the organization fields (not connection data)
   */
  async save(): Promise<OrganizationDomain.OrganizationUpdateResponse | null> {
    if (!this.$organizationId) {
      throw new Error('Organization ID not set')
    }

    // Validate before saving (field labels provided during FormStore construction)
    if (!this.$form.validateAll()) {
      throw new FormValidationError()
    }

    if (!this.validateNameUnique()) {
      throw new FormValidationError()
    }

    this._setSaverLoading(true)

    try {
      // Find the organization to get current data for unchanged fields
      const organization = this.parent.getOrganizationById(this.$organizationId)
      if (!organization) {
        throw new Error(`Organization ${this.$organizationId} not found`)
      }

      // Build organization update request (no connection data)
      // getParsedChangedFields() compares post-transform values (e.g. trimmed strings),
      // so fields that differ only in whitespace are excluded, and returned values are
      // already trimmed and ready for the API.
      const parsedChanges = this.$form.getParsedChangedFields()

      // Nothing actually changed after transforms — skip the network request.
      // Still apply transforms so the UI reflects trimmed values.
      if (Object.keys(parsedChanges).length === 0) {
        this._updateInitialStateAfterSave()
        return null
      }
      const updateRequest: Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections> =
        {}

      if (parsedChanges.name !== undefined) {
        updateRequest.name = parsedChanges.name
      }
      if (parsedChanges.description !== undefined) {
        updateRequest.description = parsedChanges.description
      }
      if (parsedChanges.ehrVendorId !== undefined) {
        updateRequest.ehr_vendor_id = parsedChanges.ehrVendorId
      }
      if (parsedChanges.administrators !== undefined) {
        updateRequest.administrators = parsedChanges.administrators
      }

      // Frequency belongs to the connection, not the organization — update it via
      // the connection endpoint directly rather than routing through the org update
      // payload. Prefer the SQL connection (NextGen), but API-only vendors (e.g.
      // Athena) have no 'sql' connection, so fall back to the primary connection —
      // mirrors the read-side fallback in OrganizationEntity.frequency.
      // Build the call here; we'll fire it in parallel with the org update below.
      let frequencyUpdatePromise: Promise<unknown> | null = null
      if (parsedChanges.frequency !== undefined) {
        const targetConn =
          organization.organizationEntity.sqlConnection ??
          organization.organizationEntity.connection
        if (targetConn?.id) {
          const connRequest: ConnectionDomain.ConnectionUpdateRequest = {
            name: targetConn.name,
            type: targetConn.type,
            frequency: parsedChanges.frequency,
            config: this._toConnectionUpdateConfig(targetConn.config)
          }
          frequencyUpdatePromise =
            this.environment.restService.updateConnectionPartial(
              targetConn.id,
              connRequest
            )
        }
      }

      // Only call the org endpoint if non-frequency fields changed
      const hasOrgChanges = Object.keys(updateRequest).length > 0
      const orgUpdatePromise = hasOrgChanges
        ? this.environment.restService.updateOrganization(
            this.$organizationId,
            updateRequest
          )
        : Promise.resolve(null)

      // Fire both in parallel — they touch independent resources
      const [response] = await Promise.all([
        orgUpdatePromise,
        frequencyUpdatePromise
      ])

      // Update initial state to reflect saved values
      this._updateInitialStateAfterSave()

      // Refetch organizations to update the cache
      // Await to ensure all observable updates settle before navigation
      await this.stores.organizationsStore.refetchOrganizations()

      this.logger.info('Organization details saved successfully', {
        organizationId: this.$organizationId,
        changes: Object.keys(parsedChanges)
      })

      return response
    } catch (error) {
      this.logger.error('Failed to save organization details', {
        error,
        organizationId: this.$organizationId
      })
      throw error
    } finally {
      this._setSaverLoading(false)
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Check if form has unsaved changes
   */
  @computed
  get hasChanges(): boolean {
    return this.$form.hasChanges
  }

  /**
   * Get changed fields as a record
   */
  @computed
  get changedFields(): Partial<OrganizationDetailsFormState> {
    return this.$form.changedFields
  }

  /**
   * Actions
   */

  /**
   * Initialize form from organization data
   */
  @action
  initializeFromOrganization(organization: OrganizationEntity): void {
    this.$organizationId = organization.id
    this.$form.resetTo({
      name: organization.name,
      description: organization.description ?? '',
      ehrVendorId: organization.ehrVendorId,
      administrators: organization.administrators,
      frequency: organization.frequency ?? 'daily'
    })
    this.$isInitialized = true
    // If the backend user list was already received (e.g. cached React Query data
    // loaded before this initialization), run the filter immediately so invalid
    // admins are caught without waiting for the next user-data update.
    this._filterInvalidAdministrators()
    // Eagerly surface any pre-existing data issues (e.g. missing administrators,
    // empty required fields) so the section banner, field-level errors, and
    // auto-expansion all activate when the drawer opens — without waiting for
    // the user to click Save. skipFocus avoids stealing focus on drawer open.
    this.$form.validateAll(undefined, true)
  }

  /**
   * Initialize form by fetching organization data from API
   * For use when form is used outside drawer context
   */
  @action
  async initializeFromOrganizationId(organizationId: string): Promise<void> {
    this.loader.setIsLoading(true)
    this.$isInitialized = false
    try {
      // Fetch organization data
      const organization =
        await this.environment.restService.getOrganization(organizationId)

      // Initialize form with fetched data
      this.initializeFromOrganization(
        OrganizationEntity.fromApiData(organization)
      )

      this.logger.info('Form initialized from organization ID', {
        organizationId
      })
    } catch (error) {
      this.logger.error('Failed to initialize form from organization ID', {
        error,
        organizationId
      })
      throw error
    } finally {
      this.loader.setIsLoading(false)
    }
  }

  /**
   * Reset form to initial state
   * Note: $isInitialized is intentionally preserved so the form does not briefly
   * enter a loading state between the reset() call and the subsequent navigation
   * that unmounts the form. hasChanges will be false after reset, so the useEffect
   * guard (isInitialized && hasChanges) still allows re-initialization when needed.
   *
   * $knownAdminEmails is cleared so that AdminsSelect's "notify valid emails" effect
   * (which only fires on usersFromBackend/locallyCreatedAdmins changes, NOT on
   * selectedIds changes) does not re-trigger _filterInvalidAdministrators while the
   * form is being torn down during a discard/close sequence.
   */
  @action
  reset(): void {
    this.$form.reset()
    this.$knownAdminEmails = undefined
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.$form.clear()
    this.$organizationId = null
    this.$isInitialized = false
    this.$sectionErrorMessage = ''
    this.$knownAdminEmails = undefined
  }

  /**
   * Stores the set of known-valid admin email addresses (backend list + any
   * locally-created admins) and immediately checks for invalid selections.
   *
   * Called by AdminsSelect whenever usersFromBackend or locallyCreatedAdmins
   * changes. Not called when form state changes (selectedIds is intentionally not
   * a dep of that effect), so resetting the form during discard/close does not
   * re-trigger the filter.
   *
   * Returns the list of admin IDs that were removed so the caller (handler
   * layer) can surface a toast notification without coupling UI to the store.
   */
  @action
  setKnownAdminEmails(emails: string[]): readonly string[] {
    this.$knownAdminEmails = new Set(emails)
    return this._filterInvalidAdministrators()
  }

  /**
   * Set section-level alert state for organization details errors.
   */
  @action
  setSectionAlertState(errorMessage: string): void {
    this.$sectionErrorMessage = errorMessage.trim()
  }

  /**
   * Private Methods
   */

  /**
   * Removes any administrators whose emails are not in $knownAdminEmails and
   * validates the field. Returns the removed IDs so the caller (handler layer)
   * can surface a toast notification — keeping UI concerns out of the store.
   *
   * Idempotent: if no invalid admins are found, returns an empty array without
   * side effects. Guards on both $knownAdminEmails and $isInitialized so it is
   * safe to call eagerly from initializeFromOrganization.
   */
  @action
  private _filterInvalidAdministrators(): readonly string[] {
    const knownEmails = this.$knownAdminEmails
    if (!knownEmails || !this.$isInitialized) return []

    const admins = this.$form.getValue('administrators')
    if (!admins?.length) return []

    const validAdmins = admins.filter(id => knownEmails.has(id))
    if (validAdmins.length === admins.length) return []

    const removedIds = admins.filter(id => !knownEmails.has(id))
    this.$form.setValue('administrators', validAdmins)
    this.$form.validateField('administrators')

    return removedIds
  }

  /**
   * Sets the loading state for saver
   */
  @action
  private _setSaverLoading(loading: boolean): void {
    this.saver.setIsLoading(loading)
  }

  /**
   * Updates initial state to match current values after successful save
   */
  @action
  private _updateInitialStateAfterSave(): void {
    // Apply transforms so $form and $initialState both hold trimmed/normalized values
    this.$form.applyTransforms()
  }

  /**
   * Converts a connection's GET-response config into the shape the update
   * schema expects. Response configs (e.g. an api connection's headers/test,
   * or elasticsearch/mongodb fields) serialize unset optional fields as
   * explicit `null`, but the update schema models them as `.optional()`
   * (undefined only, not nullable) — sending the raw response shape fails
   * Zod validation client-side before any request reaches the network.
   */
  private _toConnectionUpdateConfig(
    config: ConnectionDomain.ConnectionGetResponse['config']
  ): ConnectionDomain.ConnectionUpdateRequest['config'] {
    const stripNulls = (value: unknown): unknown => {
      if (Array.isArray(value)) {
        return value.map(stripNulls)
      }
      if (value !== null && typeof value === 'object') {
        return Object.fromEntries(
          Object.entries(value)
            .filter(([, fieldValue]) => fieldValue !== null)
            .map(([key, fieldValue]) => [key, stripNulls(fieldValue)])
        )
      }
      return value
    }

    // Cast is required: the recursive stripNulls helper is necessarily typed
    // `unknown -> unknown`, and TypeScript cannot express "the input type with
    // all null fields removed". The server-side Zod update schema validates the
    // shape before any request is sent, so a mismatch surfaces immediately.
    return stripNulls(
      config
    ) as unknown as ConnectionDomain.ConnectionUpdateRequest['config']
  }
}
