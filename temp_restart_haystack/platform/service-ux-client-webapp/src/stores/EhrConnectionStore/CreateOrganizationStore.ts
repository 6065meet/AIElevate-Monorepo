import { action, computed, makeObservable, observable } from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import { vendorRequiresFileShare } from './config'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
import { UpsertFileShareFormStore } from './UpsertFileShareFormStore'
import { UpsertOrganizationDetailsFormStore } from './UpsertOrganizationDetailsFormStore'

type CreateStep = 'create' | 'connect' | 'file-share' | 'confirm'

/**
 * Store for coordinating the create organization wizard workflow
 * Manages step navigation and form coordination using Upsert form stores
 * This enables using the same form components for both create and edit flows
 */
export class CreateOrganizationStore extends BaseStore {
  // Track current wizard step
  @observable private $currentStep: CreateStep = 'create'

  // Track if wizard is submitting
  @observable private $isSubmitting: boolean = false

  // Track if wizard has been successfully completed
  @observable private $isCompleted: boolean = false

  // Track which section is being inline-edited on the confirm step
  @observable private $confirmEditingSection:
    | 'details'
    | 'database'
    | 'fileShare'
    | null = null

  // Snapshot of form values captured when entering confirm-step inline edit.
  // Compared against current values to detect changes WITHOUT touching $initialState,
  // which must stay pristine for the drawer-level unsaved-changes guard.
  @observable.ref private $confirmEditSnapshot: Record<string, unknown> | null =
    null

  // Form stores for organization details and database connection
  public readonly detailsFormStore: UpsertOrganizationDetailsFormStore
  public readonly databaseFormStore: UpsertDatabaseConnectionFormStore
  public readonly fileShareFormStore: UpsertFileShareFormStore

  // Reference to parent EhrConnectionStore for grid updates
  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)

    this.parent = parent

    // Initialize form stores
    this.detailsFormStore = new UpsertOrganizationDetailsFormStore(
      rootStore,
      parent
    )
    this.databaseFormStore = new UpsertDatabaseConnectionFormStore(
      rootStore,
      parent
    )
    this.fileShareFormStore = new UpsertFileShareFormStore(rootStore, parent)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Submit the complete organization creation
   */
  async submit(): Promise<void> {
    // Validate both forms with translated field labels
    const detailsValid = this.detailsFormStore.validateAll()
    const databaseValid = this.databaseFormStore.validateAll()

    if (!detailsValid || !databaseValid) {
      throw new Error('Form validation failed')
    }

    // Get form values
    const detailsValues = {
      name: this.detailsFormStore.form.getValue('name'),
      description: this.detailsFormStore.form.getValue('description'),
      ehrVendorId: this.detailsFormStore.form.getValue('ehrVendorId'),
      administrators: this.detailsFormStore.form.getValue('administrators'),
      frequency: this.detailsFormStore.form.getValue('frequency')
    }
    const databaseValues = {
      host: this.databaseFormStore.form.getValue('host'),
      port: this.databaseFormStore.form.getValue('port'),
      database: this.databaseFormStore.form.getValue('database'),
      username: this.databaseFormStore.form.getValue('username'),
      password: this.databaseFormStore.form.getValue('password')
    }

    this._setIsSubmitting(true)

    try {
      // Create the organization with connection data
      const response = await this.environment.restService.createOrganization({
        name: detailsValues.name,
        description: detailsValues.description,
        ehr_vendor_id: detailsValues.ehrVendorId,
        administrators: detailsValues.administrators || [],
        connections: [
          {
            name: 'Next Gen Connection',
            type: 'sql' as const,
            frequency: detailsValues.frequency,
            config: this.databaseFormStore.getApiConfig(
              btoa(databaseValues.password || '')
            )
          },
          ...(this.requiresFileShareStep
            ? [
                {
                  name: 'File Share Connection',
                  type: 'smb' as const,
                  frequency: detailsValues.frequency,
                  config: this.fileShareFormStore.getApiConfig(
                    btoa(
                      this.fileShareFormStore.form.getValue('password') || ''
                    )
                  )
                }
              ]
            : [])
        ]
      })

      // Mark wizard as completed to allow navigation without prompt
      this._setIsCompleted(true)

      // Update the grid and organization filter store
      this.parent.updateRowDataWithOrganization(response)

      // Update TanStack Query cache for legacy route compatibility
      const queryClient = this.rootStore.environment.queryClient
      if (queryClient) {
        queryClient.setQueryData(
          ['getOrganizationList', {}],
          (
            oldData:
              | OrganizationDomain.OrganizationsSummaryGetResponse
              | undefined
          ) => {
            if (!oldData) return [response]
            return [...oldData, response]
          }
        )
      }

      await this.stores.organizationsStore.refetchOrganizations()

      // Clear the wizard form data (but keep completed flag)
      this.reset()

      this.logger.info('Organization created successfully', {
        organizationId: response.id
      })
    } catch (error) {
      this.logger.error('Failed to create organization', { error })
      throw error
    } finally {
      this._setIsSubmitting(false)
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Get current wizard step
   */
  @computed
  get currentStep(): CreateStep {
    return this.$currentStep
  }

  /**
   * Check if connection test was successful
   */
  @computed
  get connectionTestSuccess(): boolean {
    return this.databaseFormStore.connectionTestSuccess
  }

  /**
   * Check if connection test had an error
   */
  @computed
  get connectionTestError(): boolean {
    return this.databaseFormStore.connectionTestError
  }

  /**
   * Get connection test error message
   */
  @computed
  get connectionTestErrorMessage(): string {
    return this.databaseFormStore.connectionTestErrorMessage
  }

  /**
   * Check if file share connection test was successful
   */
  @computed
  get fileShareConnectionTestSuccess(): boolean {
    return this.fileShareFormStore.connectionTestSuccess
  }

  /**
   * Whether the selected EHR vendor requires a file share step
   */
  @computed
  get requiresFileShareStep(): boolean {
    return vendorRequiresFileShare(this.selectedVendorName.toLowerCase())
  }

  /**
   * Get the selected EHR vendor name from vendor data
   */
  @computed
  get selectedVendorName(): string {
    const ehrVendorId = this.detailsFormStore.form.getValue('ehrVendorId')
    return this.parent.ehrVendorData.find(v => v.id === ehrVendorId)?.name ?? ''
  }

  /**
   * Check if wizard is submitting
   */
  @computed
  get isSubmitting(): boolean {
    return this.$isSubmitting
  }

  /**
   * Check if there are unsaved changes in the wizard
   * Returns false after successful completion or if both forms are completely pristine
   */
  @computed
  get hasUnsavedChanges(): boolean {
    if (this.$isCompleted) {
      return false
    }

    // Don't block navigation if neither form has been touched
    const isFormDirty =
      this.detailsFormStore.form.hasChanges ||
      this.databaseFormStore.form.hasChanges ||
      this.fileShareFormStore.form.hasChanges

    return isFormDirty
  }

  /**
   * Get the section currently being inline-edited on the confirm step
   */
  @computed
  get confirmEditingSection(): 'details' | 'database' | 'fileShare' | null {
    return this.$confirmEditingSection
  }

  /**
   * Whether the section currently being edited on the confirm step has unsaved changes
   * relative to when it was opened for editing.
   *
   * Uses an independent snapshot so the drawer-level `form.hasChanges` / `hasUnsavedChanges`
   * guard is never disturbed.
   */
  @computed
  get confirmHasUnsavedChanges(): boolean {
    if (!this.$confirmEditSnapshot || !this.$confirmEditingSection) return false
    const s = this.$confirmEditingSection
    const form =
      s === 'details'
        ? this.detailsFormStore.form
        : s === 'database'
          ? this.databaseFormStore.form
          : this.fileShareFormStore.form
    return (
      JSON.stringify(form.getSnapshot()) !==
      JSON.stringify(this.$confirmEditSnapshot)
    )
  }

  /**
   * Check if drawer navigation should be blocked
   * Blocks while submitting, while there are unsaved changes, and while confirm-step editing is dirty
   */
  @computed
  get shouldBlockNavigation(): boolean {
    return (
      this.$isSubmitting ||
      this.hasUnsavedChanges ||
      this.confirmHasUnsavedChanges
    )
  }

  /**
   * Get organization data from form store
   */
  @computed
  get organizationData() {
    return {
      name: this.detailsFormStore.form.getValue('name'),
      description: this.detailsFormStore.form.getValue('description'),
      ehrVendorId: this.detailsFormStore.form.getValue('ehrVendorId'),
      administrators: this.detailsFormStore.form.getValue('administrators'),
      frequency: this.detailsFormStore.form.getValue('frequency')
    }
  }

  /**
   * Get connection data from form store
   */
  @computed
  get connectionData() {
    return {
      host: this.databaseFormStore.form.getValue('host'),
      port: this.databaseFormStore.form.getValue('port'),
      database: this.databaseFormStore.form.getValue('database'),
      username: this.databaseFormStore.form.getValue('username'),
      password: this.databaseFormStore.form.getValue('password')
    }
  }

  /**
   * Check if can proceed from create step
   */
  @computed
  get canProceedFromCreate(): boolean {
    // Check if all required fields in details form are filled
    const administrators = this.detailsFormStore.form.getValue('administrators')
    return (
      !!this.detailsFormStore.form.getValue('name') &&
      !!this.detailsFormStore.form.getValue('ehrVendorId') &&
      !!administrators &&
      administrators.length > 0 &&
      !!this.detailsFormStore.form.getValue('frequency')
    )
  }

  /**
   * Check if can proceed from connect step
   */
  @computed
  get canProceedFromConnect(): boolean {
    // Check if database form is filled and connection test succeeded
    return (
      !!this.databaseFormStore.form.getValue('host') &&
      !!this.databaseFormStore.form.getValue('port') &&
      !!this.databaseFormStore.form.getValue('database') &&
      !!this.databaseFormStore.form.getValue('username') &&
      this.databaseFormStore.connectionTestSuccess
    )
  }

  /**
   * Actions
   */

  /**
   * Set the section being inline-edited on the confirm step.
   *
   * When entering a section (non-null), a snapshot of the current form values is
   * captured. `confirmHasUnsavedChanges` compares against this snapshot — without
   * ever touching `$initialState` — so the drawer-level `hasUnsavedChanges` guard
   * is never affected.
   *
   * When called with `null` (accept/update path), the snapshot is cleared and the
   * form keeps its current (edited) values as-is.
   */
  @action
  setConfirmEditingSection(
    section: 'details' | 'database' | 'fileShare' | null
  ): void {
    if (section === 'details') {
      this.$confirmEditSnapshot = this.detailsFormStore.form.getSnapshot()
    } else if (section === 'database') {
      this.$confirmEditSnapshot = this.databaseFormStore.form.getSnapshot()
    } else if (section === 'fileShare') {
      this.$confirmEditSnapshot = this.fileShareFormStore.form.getSnapshot()
    } else {
      this.$confirmEditSnapshot = null
    }
    this.$confirmEditingSection = section
  }

  /**
   * Cancel inline editing on the confirm step.
   * Restores the form to the snapshot captured on edit-entry (discarding any
   * changes made during this edit session). Also resets connection test state
   * for connection sections.
   */
  @action
  cancelConfirmEdit(): void {
    const snapshot = this.$confirmEditSnapshot
    if (snapshot) {
      if (this.$confirmEditingSection === 'database') {
        this.databaseFormStore.form.restoreSnapshot(snapshot)
        // Restore the locked/success state the section had before editing opened
        this.databaseFormStore.markConnectionTestSuccess()
      } else if (this.$confirmEditingSection === 'fileShare') {
        this.fileShareFormStore.form.restoreSnapshot(snapshot)
        this.fileShareFormStore.markConnectionTestSuccess()
      } else if (this.$confirmEditingSection === 'details') {
        this.detailsFormStore.form.restoreSnapshot(snapshot)
      }
    }
    this.$confirmEditSnapshot = null
    this.$confirmEditingSection = null
  }

  /**
   * Set current wizard step
   */
  @action
  setCurrentStep(step: CreateStep): void {
    this.$currentStep = step
    this.logger.info('Wizard step changed', { step })
  }

  /**
   * Reset wizard to initial state
   * Note: Does not reset $isCompleted to allow navigation after successful submission
   */
  @action
  reset(): void {
    this.$currentStep = 'create'
    this.$isSubmitting = false
    this.$confirmEditingSection = null
    this.$confirmEditSnapshot = null
    // Don't reset $isCompleted here - it needs to persist for navigation

    // Reset form stores
    this.detailsFormStore.form.reset()
    this.databaseFormStore.form.reset()
    this.fileShareFormStore.form.reset()
    this._clearConnectionTestState()

    this.logger.info('Create wizard reset')
  }

  /**
   * Reset wizard completion state
   * Called when user explicitly discards changes or starts fresh
   */
  @action
  resetCompletion(): void {
    this.$isCompleted = false
    this.logger.info('Create wizard completion reset')
  }

  /**
   * Private Methods
   */

  @action
  private _clearConnectionTestState() {
    this.databaseFormStore.resetConnectionTest()
    this.fileShareFormStore.resetConnectionTest()
  }

  /**
   * Set submitting state
   */
  @action
  private _setIsSubmitting(submitting: boolean): void {
    this.$isSubmitting = submitting
  }

  /**
   * Set completion state
   */
  @action
  private _setIsCompleted(completed: boolean): void {
    this.$isCompleted = completed
  }
}
