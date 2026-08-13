import { action, computed, makeObservable, observable } from 'mobx'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionRowData } from './EhrConnectionRowData'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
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

  // Track the organization entity being edited
  @observable private $organizationEntity: EhrConnectionRowData | null = null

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

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  /**
   * Load organization data into form stores
   */
  loadOrganization(
    organization: OrganizationDomain.OrganizationSummaryGetResponse
  ): void {
    // Extract connection config from the nested connection object
    const connectionConfig = organization.connection?.config || {}

    // Initialize form stores with organization data
    this._initializeFormStores(organization, connectionConfig)

    this.logger.info('Organization data loaded into form stores')
  }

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
   * Actions
   */

  /**
   * Set the organization entity being edited
   */
  @action
  setOrganizationEntity(organization: EhrConnectionRowData | null): void {
    this.$organizationEntity = organization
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
    this.logger.info('Edit forms reset to initial state')
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.detailsFormStore.clear()
    this.databaseFormStore.clear()
    this.logger.info('Edit forms cleared')
  }

  /**
   * Private Methods
   */

  /**
   * Initializes both form stores with organization data
   */
  @action
  private _initializeFormStores(
    organization: OrganizationDomain.OrganizationSummaryGetResponse,
    connectionConfig: {
      host?: string
      port?: number
      database?: string
      user?: string
    }
  ): void {
    this.detailsFormStore.initializeFromOrganization(
      organization.id,
      organization
    )
    this.databaseFormStore.initializeFromConnectionConfig(
      organization.id,
      connectionConfig
    )
  }
}
