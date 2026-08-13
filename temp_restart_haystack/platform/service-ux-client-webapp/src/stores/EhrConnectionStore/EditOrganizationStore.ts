import { action, computed, makeObservable, observable } from 'mobx'
import { SmbConnectionFormEntity } from '@/src/entities/SmbConnectionFormEntity'
import { SqlConnectionFormEntity } from '@/src/entities/SqlConnectionFormEntity'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import { vendorRequiresFileShare } from './config'
import type { EhrConnectionRowData } from './EhrConnectionRowData'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
import { UpsertFileShareFormStore } from './UpsertFileShareFormStore'
import { UpsertOrganizationDetailsFormStore } from './UpsertOrganizationDetailsFormStore'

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
      this.fileShareFormStore.saver.isLoading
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
      this.fileShareFormStore.hasChanges
    )
  }

  /**
   * Whether the loaded organization's EHR vendor requires a file share step
   */
  @computed
  get requiresFileShareStep(): boolean {
    const entity = this.$organizationEntity?.organizationEntity
    if (!entity) return false
    // Show if an SMB connection already exists
    if (entity.smbConnection !== undefined) return true
    // Or if the vendor name matches
    const vendorName = entity.ehrVendorName?.toLowerCase() ?? ''
    return vendorRequiresFileShare(vendorName)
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
      const organizationData = organization.organizationEntity.toApiData()

      if (
        !(
          this.detailsFormStore.isInitialized &&
          this.detailsFormStore.hasChanges
        )
      ) {
        this.detailsFormStore.initializeFromOrganization(
          organization.id,
          organizationData
        )
      }

      if (
        !(
          this.databaseFormStore.isInitialized &&
          this.databaseFormStore.hasChanges
        )
      ) {
        const sqlEntity = new SqlConnectionFormEntity(
          organization.organizationEntity.connectionConfig || {}
        )
        this.databaseFormStore.initializeFromEntity(organization.id, sqlEntity)
      }

      if (
        !(
          this.fileShareFormStore.isInitialized &&
          this.fileShareFormStore.hasChanges
        )
      ) {
        const smbEntity = new SmbConnectionFormEntity(
          organization.organizationEntity.smbConnectionConfig || {}
        )
        this.fileShareFormStore.initializeFromEntity(organization.id, smbEntity)
      }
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
    this.logger.info('Edit forms cleared')
  }

  /**
   * Private Methods
   */
}
