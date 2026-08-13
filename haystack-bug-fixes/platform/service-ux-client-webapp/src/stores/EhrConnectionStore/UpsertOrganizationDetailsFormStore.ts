import { action, computed, makeObservable, observable } from 'mobx'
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
    this.$form = new FormStore(this.rootStore, {
      schema: OrganizationDetailsFormSchema,
      initialState: {
        name: '',
        description: '',
        ehrVendorId: '',
        administrators: [],
        frequency: 'hourly'
      },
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
    } satisfies FieldLabelMap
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
   * Save organization details
   * Updates only the organization fields (not connection data)
   */
  async save(): Promise<OrganizationDomain.OrganizationUpdateResponse> {
    if (!this.$organizationId) {
      throw new Error('Organization ID not set')
    }

    // Validate before saving (field labels provided during FormStore construction)
    if (!this.$form.validateAll()) {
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

      const formChanges = this.changedFields

      // Build organization update request (no connection data)
      // Only include changed fields - all fields are optional in the schema
      const updateRequest: Partial<OrganizationDomain.OrganizationUpdateRequestWithMultipleConnections> =
        {}

      if (formChanges.name !== undefined) {
        updateRequest.name = formChanges.name
      }
      if (formChanges.description !== undefined) {
        updateRequest.description = formChanges.description
      }
      if (formChanges.ehrVendorId !== undefined) {
        updateRequest.ehr_vendor_id = formChanges.ehrVendorId
      }
      if (formChanges.administrators !== undefined) {
        updateRequest.administrators = formChanges.administrators
      }
      // Note: frequency is part of connection, not organization
      // It will be handled by the connection form

      // Call REST API (omit connections field to preserve existing connections)
      const response = await this.environment.restService.updateOrganization(
        this.$organizationId,
        updateRequest
      )

      // Update initial state to reflect saved values
      this._updateInitialStateAfterSave()

      // Refetch organizations to update the cache
      // Await to ensure all observable updates settle before navigation
      await this.stores.organizationFilterStore.refetchOrganizations()

      this.logger.info('Organization details saved successfully', {
        organizationId: this.$organizationId,
        changes: Object.keys(formChanges)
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
      description: organization.description,
      ehrVendorId: organization.ehr_vendor_id,
      administrators: organization.administrators || [],
      frequency: (organization.connection?.frequency ||
        'daily') as OrganizationDetailsFormState['frequency']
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
    this.$form.clear({
      name: '',
      description: '',
      ehrVendorId: '',
      administrators: [],
      frequency: 'daily'
    })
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
    this.$form.updateInitialState()
  }
}
