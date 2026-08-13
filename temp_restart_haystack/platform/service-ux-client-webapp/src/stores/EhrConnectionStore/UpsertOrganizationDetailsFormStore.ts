import { action, computed, makeObservable, observable } from 'mobx'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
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
   */
  @computed
  get ehrVendorData() {
    return this.parent.ehrVendorData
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
   * @param field - The field name
   * @returns The translation key for the field label
   */
  getFieldLabelKey(field: OrganizationDetailsFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Get the translated label for a field
   * @param field - The field name
   * @returns The translated label for the field
   */
  getFieldLabel(field: OrganizationDetailsFormField) {
    const key = this.getFieldLabelKey(field)
    return this.t(key)
  }

  /**
   * Validate all form fields with translated field labels
   * Field labels are provided during FormStore construction
   * @returns true if valid, false if there are errors
   */
  validateAll(): boolean {
    return this.$form.validateAll()
  }

  /**
   * Validates that the organization name is unique (case-insensitive).
   * Should be called after validateAll() succeeds.
   * In edit mode (organizationId is set), the current organization is excluded.
   * @returns true if the name is unique or data is not yet loaded, false if a duplicate exists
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
      const organization = this.parent.rowData?.find(
        org => org.id === this.$organizationId
      )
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

      // Frequency belongs to the SQL connection — update it via the connection
      // endpoint directly rather than routing through the org update payload.
      // Build the call here; we'll fire it in parallel with the org update below.
      let frequencyUpdatePromise: Promise<unknown> | null = null
      if (parsedChanges.frequency !== undefined) {
        const sqlConn = organization.organizationEntity.sqlConnection
        if (sqlConn?.id && sqlConn.type === 'sql') {
          const connRequest: ConnectionDomain.ConnectionUpdateRequest = {
            name: sqlConn.name ?? 'Next Gen Connection',
            type: sqlConn.type,
            frequency: parsedChanges.frequency,
            config:
              sqlConn.config as ConnectionDomain.ConnectionUpdateRequest['config']
          }
          frequencyUpdatePromise =
            this.environment.restService.updateConnectionPartial(
              sqlConn.id,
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
  initializeFromOrganization(
    organizationId: string,
    organization: OrganizationDomain.OrganizationSummaryGetResponse
  ): void {
    this.$organizationId = organizationId
    this.$form.resetTo({
      name: organization.name,
      description: organization.description ?? '',
      ehrVendorId: organization.ehr_vendor_id,
      administrators: organization.administrators || [],
      frequency:
        organization.connections?.find(c => c.type === 'sql')?.frequency ??
        organization.connection?.frequency ??
        'daily'
    })
    this.$isInitialized = true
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
      this.initializeFromOrganization(organizationId, organization)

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
   */
  @action
  reset(): void {
    this.$form.reset()
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.$form.clear()
    this.$isInitialized = false
  }

  /**
   * Private Methods
   */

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
}
