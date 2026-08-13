import { action, computed, makeObservable, observable } from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
import { UpsertOrganizationDetailsFormStore } from './UpsertOrganizationDetailsFormStore'

type CreateStep = 'create' | 'connect' | 'confirm'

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

  // Form stores for organization details and database connection
  public readonly detailsFormStore: UpsertOrganizationDetailsFormStore
  public readonly databaseFormStore: UpsertDatabaseConnectionFormStore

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
            config: {
              type: 'sql' as const,
              host: databaseValues.host,
              port: Number.parseInt(databaseValues.port, 10),
              database: databaseValues.database,
              user: databaseValues.username,
              password: btoa(databaseValues.password || '')
            }
          }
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

      await this.stores.organizationFilterStore.refetchOrganizations()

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
      this.databaseFormStore.form.hasChanges

    return isFormDirty
  }

  /**
   * Check if drawer navigation should be blocked
   * Blocks while submitting and while there are unsaved changes
   */
  @computed
  get shouldBlockNavigation(): boolean {
    return this.$isSubmitting || this.hasUnsavedChanges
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
    // Don't reset $isCompleted here - it needs to persist for navigation

    // Reset form stores
    this.detailsFormStore.form.reset()
    this.databaseFormStore.form.reset()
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
