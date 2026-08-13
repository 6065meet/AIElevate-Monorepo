import { action, computed, makeObservable, observable } from 'mobx'
import { ApiConnectionFormEntity } from '@/src/entities/ApiConnectionFormEntity'
import type { OrganizationEffectiveErrorCode } from '@/src/entities/OrganizationEntity'
import { SmbConnectionFormEntity } from '@/src/entities/SmbConnectionFormEntity'
import { SqlConnectionFormEntity } from '@/src/entities/SqlConnectionFormEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionRowData } from './EhrConnectionRowData'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertApiConnectionFormStore } from './UpsertApiConnectionFormStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
import { UpsertFileShareFormStore } from './UpsertFileShareFormStore'
import { UpsertOrganizationDetailsFormStore } from './UpsertOrganizationDetailsFormStore'

const TRANS_BASE = 'routes.ehrConnection.2' as const

/**
 * Store for coordinating the edit organization workflow
 * Manages form stores and workflow logic
 * Form stores handle their own save operations
 */
export class EditOrganizationStore extends BaseStore {
  // Form stores
  public readonly detailsFormStore: UpsertOrganizationDetailsFormStore
  public readonly databaseFormStore: UpsertDatabaseConnectionFormStore
  public readonly fileShareFormStore: UpsertFileShareFormStore
  public readonly apiFormStore: UpsertApiConnectionFormStore

  // Track the organization entity being edited
  @observable private $organizationEntity: EhrConnectionRowData | null = null

  // Track edit-transition state for focus management
  // (briefly true between edit ending and React Aria's focus-restoration setTimeout)
  @observable private $isEditTransitioning: boolean = false

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)

    // Initialize child stores with parent reference
    this.detailsFormStore = new UpsertOrganizationDetailsFormStore(
      rootStore,
      parent
    )
    this.databaseFormStore = new UpsertDatabaseConnectionFormStore(
      rootStore,
      parent
    )
    this.fileShareFormStore = new UpsertFileShareFormStore(rootStore, parent)
    this.apiFormStore = new UpsertApiConnectionFormStore(rootStore, parent)

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Computed Properties
   */

  /**
   * Get the currently loaded organization entity
   */
  @computed
  get organizationEntity(): EhrConnectionRowData | null {
    return this.$organizationEntity
  }

  /**
   * Whether the drawer is in the brief focus-restoration transition between
   * edit ending and React Aria's focus setTimeout firing.
   * Used by OrganizationDrawerActionsMenu to keep the kabob trigger disabled
   * during the transition so focus lands on the Edit button, not the menu.
   */
  @computed
  get isEditTransitioning(): boolean {
    return this.$isEditTransitioning
  }

  /**
   * Check if any edit form currently has an in-flight save operation
   */
  @computed
  get isSaving(): boolean {
    return (
      this.detailsFormStore.saver.isLoading ||
      this.databaseFormStore.saver.isLoading ||
      this.fileShareFormStore.saver.isLoading ||
      this.apiFormStore.saver.isLoading
    )
  }

  /**
   * Check if any edit form currently has unsaved changes
   */
  @computed
  get hasUnsavedChanges(): boolean {
    return (
      this.detailsFormStore.hasChanges ||
      this.databaseFormStore.hasChanges ||
      this.fileShareFormStore.hasChanges ||
      this.apiFormStore.hasChanges
    )
  }

  /**
   * Whether the loaded organization's EHR vendor requires a file share step
   */
  @computed
  get requiresFileShareStep(): boolean {
    return (
      this.$organizationEntity?.organizationEntity.shouldShowFileShareStep ??
      false
    )
  }

  /**
   * Whether the loaded organization requires an API connection section.
   * True for Athena vendors and any org that already has an API connection.
   */
  @computed
  get requiresApiConnectionStep(): boolean {
    return (
      this.$organizationEntity?.organizationEntity
        .shouldShowApiConnectionStep ?? false
    )
  }

  /**
   * Check if drawer navigation should be blocked
   * Blocks while saving and while there are unsaved changes
   */
  @computed
  get shouldBlockNavigation(): boolean {
    return this.isSaving || this.hasUnsavedChanges
  }

  /**
   * Actions
   */

  /**
   * Set the edit-transitioning flag.
   * Called by OrganizationSummarySection via context to temporarily disable
   * the kabob trigger while React Aria restores focus after editing ends.
   */
  @action
  setEditTransitioning(val: boolean): void {
    this.$isEditTransitioning = val
  }

  /**
   * Set the organization entity being edited
   */
  @action
  setOrganizationEntity(organization: EhrConnectionRowData | null): void {
    this.$organizationEntity = organization

    if (organization) {
      // Always re-initialize when navigating to a different organization.
      // The change/test-result guards below only apply within the same org context.
      const isSameOrg = this.detailsFormStore.organizationId === organization.id

      // Guard against re-initialization when the form has pending changes, an
      // active in-session test result, or a currently-displayed validation
      // error. Without this, background refetches triggered by
      // checkOrganizationStatus() / refetchOrganizations() wipe a
      // just-completed test result (Bug: error disappears after failed test;
      // error returns after save) — or, for a field that started out empty
      // (e.g. baseUrl on a missing connection), wipe a required-field error
      // set by client-side validation before the user ever sees it, since an
      // untouched empty field never trips the hasChanges guard on its own.
      // The isSameOrg check ensures switching to a different org always loads
      // fresh data, even if the previous org's test result is still set.
      const shouldInitializeDetailsForm =
        !isSameOrg ||
        !(
          this.detailsFormStore.isInitialized &&
          (this.detailsFormStore.hasChanges ||
            this.detailsFormStore.form.hasErrors)
        )
      const shouldInitializeDatabaseForm =
        !isSameOrg ||
        !(
          this.databaseFormStore.isInitialized &&
          (this.databaseFormStore.hasChanges ||
            this.databaseFormStore.hasSessionTestResult ||
            this.databaseFormStore.form.hasErrors)
        )
      const shouldInitializeFileShareForm =
        !isSameOrg ||
        !(
          this.fileShareFormStore.isInitialized &&
          (this.fileShareFormStore.hasChanges ||
            this.fileShareFormStore.hasSessionTestResult ||
            this.fileShareFormStore.form.hasErrors)
        )
      const shouldInitializeApiForm =
        !isSameOrg ||
        !(
          this.apiFormStore.isInitialized &&
          (this.apiFormStore.hasChanges ||
            this.apiFormStore.hasSessionTestResult ||
            this.apiFormStore.form.hasErrors)
        )

      if (shouldInitializeDetailsForm) {
        this.detailsFormStore.initializeFromOrganization(
          organization.organizationEntity
        )
      }

      if (shouldInitializeDatabaseForm) {
        const sqlEntity = new SqlConnectionFormEntity(
          organization.organizationEntity.sqlConnectionConfig || {}
        )
        this.databaseFormStore.initializeFromEntity(organization.id, sqlEntity)
      }

      if (shouldInitializeFileShareForm) {
        const smbEntity = new SmbConnectionFormEntity(
          organization.organizationEntity.smbConnectionConfig || {}
        )
        this.fileShareFormStore.initializeFromEntity(organization.id, smbEntity)
      }

      if (shouldInitializeApiForm) {
        const apiEntity = new ApiConnectionFormEntity(
          organization.organizationEntity.apiConnectionConfig ?? {}
        )
        this.apiFormStore.initializeFromEntity(organization.id, apiEntity)
      }

      this._initializeSectionAlertState({
        organization,
        shouldInitializeDetailsForm,
        shouldInitializeDatabaseForm,
        shouldInitializeFileShareForm,
        shouldInitializeApiForm
      })
    }

    this.logger.info('Organization entity set', {
      organizationId: organization?.id
    })
  }

  /**
   * Reset both forms to their initial state
   */
  @action
  reset(): void {
    this.detailsFormStore.reset()
    this.databaseFormStore.reset()
    this.fileShareFormStore.reset()
    this.apiFormStore.reset()
    this.logger.info('Edit forms reset to initial state')
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.detailsFormStore.clear()
    this.databaseFormStore.clear()
    this.fileShareFormStore.clear()
    this.apiFormStore.clear()
    this.$organizationEntity = null
    this.$isEditTransitioning = false
    this.logger.info('Edit forms cleared')
  }

  /**
   * Private Methods
   */

  /**
   * Applies persisted connection status into section-level banners in the summary view.
   * This allows read-only sections to surface which connection failed on the last run.
   */
  @action
  private _initializeSectionAlertState({
    organization,
    shouldInitializeDetailsForm,
    shouldInitializeDatabaseForm,
    shouldInitializeFileShareForm,
    shouldInitializeApiForm
  }: {
    organization: EhrConnectionRowData
    shouldInitializeDetailsForm: boolean
    shouldInitializeDatabaseForm: boolean
    shouldInitializeFileShareForm: boolean
    shouldInitializeApiForm: boolean
  }): void {
    const organizationEntity = organization.organizationEntity

    const databaseErrorDetails = organizationEntity.missingDatabaseConnection
      ? this.t(
          'routes.ehrConnection.2.editOrganization.missingConnections.database'
        )
      : this._normalizeConnectionError(organizationEntity.sqlConnection?.error)
    const fileShareErrorDetails = organizationEntity.missingFileShareConnection
      ? this.t(
          'routes.ehrConnection.2.editOrganization.missingConnections.fileShare'
        )
      : this._normalizeConnectionError(organizationEntity.smbConnection?.error)
    const apiErrorDetails = organizationEntity.shouldShowApiConnectionStep
      ? organizationEntity.missingApiConnection
        ? this.t(
            'routes.ehrConnection.2.editOrganization.missingConnections.api'
          )
        : this._normalizeConnectionError(
            organizationEntity.apiConnection?.error
          )
      : ''

    const hasPersistedConnectionError =
      databaseErrorDetails.length > 0 ||
      fileShareErrorDetails.length > 0 ||
      apiErrorDetails.length > 0

    const detailsErrorMessage = this._getOrganizationDetailsErrorMessage(
      organization.errorCode,
      hasPersistedConnectionError
    )

    if (shouldInitializeDetailsForm) {
      this.detailsFormStore.setSectionAlertState(detailsErrorMessage)
    }

    const shouldShowConnectionErrorBanners = organization.status === 'error'

    // Non-connection organization errors should not light up DB/file-share/api banners.
    if (!hasPersistedConnectionError || !shouldShowConnectionErrorBanners) {
      if (shouldInitializeDatabaseForm) {
        this.databaseFormStore.clearPersistedConnectionError()
      }

      if (shouldInitializeFileShareForm) {
        this.fileShareFormStore.clearPersistedConnectionError()
      }

      if (shouldInitializeApiForm) {
        this.apiFormStore.clearPersistedConnectionError()
      }

      return
    }

    if (shouldInitializeDatabaseForm) {
      if (databaseErrorDetails.length > 0) {
        this.databaseFormStore.setPersistedConnectionError(databaseErrorDetails)
      } else {
        this.databaseFormStore.clearPersistedConnectionError()
      }
    }

    if (shouldInitializeFileShareForm) {
      if (fileShareErrorDetails.length > 0) {
        this.fileShareFormStore.setPersistedConnectionError(
          fileShareErrorDetails
        )
      } else {
        this.fileShareFormStore.clearPersistedConnectionError()
      }
    }

    if (shouldInitializeApiForm) {
      if (apiErrorDetails.length > 0) {
        this.apiFormStore.setPersistedConnectionError(apiErrorDetails)
      } else {
        this.apiFormStore.clearPersistedConnectionError()
      }
    }
  }

  private _normalizeConnectionError(error: string | null | undefined): string {
    return error?.trim() ?? ''
  }

  private _getOrganizationDetailsErrorMessage(
    errorCode: OrganizationEffectiveErrorCode | undefined,
    hasPersistedConnectionError: boolean
  ): string {
    if (!errorCode) {
      return ''
    }

    switch (errorCode) {
      case 'missing_administrators':
      case 'invalid_vendor':
        return this.t(`${TRANS_BASE}.errorCodes.${errorCode}`)
      case 'backend_error':
        if (hasPersistedConnectionError) {
          return ''
        }

        return this.t(`${TRANS_BASE}.errorCodes.${errorCode}`)
      default:
        return ''
    }
  }
}
