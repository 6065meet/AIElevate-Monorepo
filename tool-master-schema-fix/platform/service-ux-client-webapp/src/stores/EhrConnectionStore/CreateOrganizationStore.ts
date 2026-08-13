import { action, computed, makeObservable, observable } from 'mobx'
import { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type RestService from '@/src/libs/RestService/RestService'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import { getEhrVendorDisplayName } from '@/src/utils/ehrVendorDisplayName'
import {
  vendorRequiresApiConnection,
  vendorRequiresFileShare
} from '@/src/utils/ehrVendors'
import { getApiConnectionName } from './apiConnectionName'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { UpsertApiConnectionFormStore } from './UpsertApiConnectionFormStore'
import { UpsertDatabaseConnectionFormStore } from './UpsertDatabaseConnectionFormStore'
import { UpsertFileShareFormStore } from './UpsertFileShareFormStore'
import { UpsertOrganizationDetailsFormStore } from './UpsertOrganizationDetailsFormStore'

type CreateStep = 'create' | 'connect' | 'file-share' | 'confirm'

/**
 * The `connections` request payload shape for `createOrganization`, factored
 * out since it's built and consumed in multiple places below.
 */
type OrganizationConnectionsPayload = Parameters<
  RestService['createOrganization']
>[0]['connections']

/**
 * Sections the user can inline-edit on the confirm step.
 *
 * `database`     — SQL connection (NextGen vendors)
 * `apiConnection`— REST API connection (Athena vendors)
 * `fileShare`    — SMB file share (NextGen vendors)
 *
 * Only one connection section is ever rendered at a time; the rendered section
 * is determined by `requiresApiConnectionStep`.
 */
export type ConfirmEditingSection =
  | 'details'
  | 'database'
  | 'apiConnection'
  | 'fileShare'

/**
 * Store for coordinating the create organization wizard workflow.
 * Manages step navigation and form coordination using Upsert form stores.
 * This enables using the same form components for both create and edit flows.
 */
export class CreateOrganizationStore extends BaseStore {
  @observable private $currentStep: CreateStep = 'create'
  @observable private $isSubmitting: boolean = false
  @observable private $isCompleted: boolean = false

  @observable private $confirmEditingSection: ConfirmEditingSection | null =
    null

  @observable.ref private $confirmEditSnapshot: Record<string, unknown> | null =
    null

  // Vendor id at the last successful step-1 Next; empty until first commit.
  @observable private $lastCommittedVendorId: string = ''

  public readonly detailsFormStore: UpsertOrganizationDetailsFormStore
  public readonly databaseFormStore: UpsertDatabaseConnectionFormStore
  public readonly fileShareFormStore: UpsertFileShareFormStore
  /** REST API connection form store — used for Athena and other api-based vendors. */
  public readonly apiFormStore: UpsertApiConnectionFormStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)

    this.parent = parent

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
   * Submit the complete organization creation.
   *
   * Builds the connection payload based on the selected vendor:
   * - Athena (api): single REST API connection
   * - NextGen (sql + smb): SQL connection always, SMB connection when required
   */
  async submit(): Promise<void> {
    const detailsValid = this.detailsFormStore.validateAll()

    const connectionValid = this.requiresApiConnectionStep
      ? this.apiFormStore.validateAll()
      : this.databaseFormStore.validateAll()

    if (!detailsValid || !connectionValid) {
      throw new Error('Form validation failed')
    }

    const detailsValues = {
      name: this.detailsFormStore.form.getValue('name'),
      description: this.detailsFormStore.form.getValue('description'),
      ehrVendorId: this.detailsFormStore.form.getValue('ehrVendorId'),
      administrators: this.detailsFormStore.form.getValue('administrators'),
      frequency: this.detailsFormStore.form.getValue('frequency')
    }

    this._setIsSubmitting(true)

    try {
      const connections = this.requiresApiConnectionStep
        ? this._buildApiConnections(detailsValues.frequency)
        : this._buildSqlConnections(detailsValues.frequency)

      const response = await this.environment.restService.createOrganization({
        name: detailsValues.name,
        description: detailsValues.description,
        ehr_vendor_id: detailsValues.ehrVendorId,
        administrators: detailsValues.administrators || [],
        connections
      })

      this._setIsCompleted(true)

      // Create responses intentionally omit embedded connections (see
      // EhrConnectionStore.toOrganizationSummary), so build them from what we
      // just submitted to avoid the grid briefly showing "Not Configured" for
      // frequency/etc. before the post-create refetch below completes.
      this.parent.updateRowDataWithOrganization(
        response,
        this._buildOptimisticConnections(connections, response.connection_ids)
      )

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

  @computed
  get currentStep(): CreateStep {
    return this.$currentStep
  }

  /**
   * Whether the selected vendor uses a REST API connection (e.g. Athena).
   * Determines which Step 2 form and which connection section on confirm are shown.
   */
  @computed
  get requiresApiConnectionStep(): boolean {
    return vendorRequiresApiConnection(
      this.detailsFormStore.form.getValue('ehrVendorId')
    )
  }

  /**
   * Whether the selected EHR vendor requires a file share step.
   */
  @computed
  get requiresFileShareStep(): boolean {
    return vendorRequiresFileShare(
      this.detailsFormStore.form.getValue('ehrVendorId')
    )
  }

  /**
   * The active connection form store for the connect step.
   * Delegates to apiFormStore for Athena vendors; databaseFormStore otherwise.
   */
  @computed
  private get activeConnectionFormStore():
    | UpsertApiConnectionFormStore
    | UpsertDatabaseConnectionFormStore {
    return this.requiresApiConnectionStep
      ? this.apiFormStore
      : this.databaseFormStore
  }

  /** Whether the connect-step connection test was successful (vendor-aware). */
  @computed
  get connectionTestSuccess(): boolean {
    return this.activeConnectionFormStore.connectionTestSuccess
  }

  /** Whether the connect-step connection test has an error (vendor-aware). */
  @computed
  get connectionTestError(): boolean {
    return this.activeConnectionFormStore.connectionTestError
  }

  /** The connect-step connection test error message (vendor-aware). */
  @computed
  get connectionTestErrorMessage(): string {
    return this.activeConnectionFormStore.connectionTestErrorMessage
  }

  @computed
  get fileShareConnectionTestSuccess(): boolean {
    return this.fileShareFormStore.connectionTestSuccess
  }

  /** Vendor id selected in the details step (empty until one is picked). */
  @computed
  get selectedVendorId(): string {
    return this.detailsFormStore.form.getValue('ehrVendorId') ?? ''
  }

  /** Translated display name of the selected vendor (empty until one is picked). */
  @computed
  get selectedVendorName(): string {
    const ehrVendorId = this.detailsFormStore.form.getValue('ehrVendorId')
    const vendor = this.parent.ehrVendorData.find(v => v.id === ehrVendorId)
    if (!vendor) {
      return ''
    }

    return getEhrVendorDisplayName(
      this.rootStore.i18nHelpers.tUnsafe,
      vendor.id,
      vendor.name
    )
  }

  @computed
  get isSubmitting(): boolean {
    return this.$isSubmitting
  }

  @computed
  get hasUnsavedChanges(): boolean {
    if (this.$isCompleted) {
      return false
    }

    return (
      this.detailsFormStore.hasChanges ||
      this.databaseFormStore.hasChanges ||
      this.fileShareFormStore.hasChanges ||
      this.apiFormStore.hasChanges
    )
  }

  @computed
  get confirmEditingSection(): ConfirmEditingSection | null {
    return this.$confirmEditingSection
  }

  /**
   * The section that should be treated as actively editing on the confirm step.
   *
   * Returns `$confirmEditingSection` when explicitly opened. When no section is
   * explicitly open but a form has validation errors, returns the first errored
   * section so Update/Cancel controls remain accessible.
   */
  @computed
  get effectiveConfirmEditingSection(): ConfirmEditingSection | null {
    if (this.$confirmEditingSection) return this.$confirmEditingSection

    if (Object.values(this.detailsFormStore.form.errors).some(Boolean))
      return 'details'

    if (this.requiresApiConnectionStep) {
      if (Object.values(this.apiFormStore.form.errors).some(Boolean))
        return 'apiConnection'
    } else {
      if (Object.values(this.databaseFormStore.form.errors).some(Boolean))
        return 'database'
    }

    if (Object.values(this.fileShareFormStore.form.errors).some(Boolean))
      return 'fileShare'

    return null
  }

  /**
   * Whether the section currently being edited on the confirm step has unsaved
   * changes relative to when it was opened for editing.
   */
  @computed
  get confirmHasUnsavedChanges(): boolean {
    if (!this.$confirmEditSnapshot || !this.$confirmEditingSection) return false

    const s = this.$confirmEditingSection
    const form =
      s === 'details'
        ? this.detailsFormStore.form
        : s === 'apiConnection'
          ? this.apiFormStore.form
          : s === 'database'
            ? this.databaseFormStore.form
            : this.fileShareFormStore.form

    return (
      JSON.stringify(form.getSnapshot()) !==
      JSON.stringify(this.$confirmEditSnapshot)
    )
  }

  @computed
  get shouldBlockNavigation(): boolean {
    return (
      this.$isSubmitting ||
      this.hasUnsavedChanges ||
      this.confirmHasUnsavedChanges
    )
  }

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

  @computed
  get canProceedFromCreate(): boolean {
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
   * Whether the user can proceed from the connect step.
   * Vendor-aware: checks the appropriate form store and its connection test result.
   */
  @computed
  get canProceedFromConnect(): boolean {
    if (this.requiresApiConnectionStep) {
      return (
        !!this.apiFormStore.form.getValue('baseUrl') &&
        !!this.apiFormStore.form.getValue('clientId') &&
        !!this.apiFormStore.form.getValue('clientSecret') &&
        this.apiFormStore.connectionTestSuccess
      )
    }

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
   * When entering a section (non-null), captures a snapshot of the current form
   * values. `confirmHasUnsavedChanges` compares against this snapshot without
   * disturbing `$initialState` so the drawer-level guard is unaffected.
   */
  @action
  setConfirmEditingSection(section: ConfirmEditingSection | null): void {
    if (section === 'details') {
      this.$confirmEditSnapshot = this.detailsFormStore.form.getSnapshot()
    } else if (section === 'apiConnection') {
      this.$confirmEditSnapshot = this.apiFormStore.form.getSnapshot()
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
   * Cancel inline editing on the confirm step. Restores the form to the
   * snapshot captured on edit-entry and resets connection test state.
   */
  @action
  cancelConfirmEdit(): void {
    const snapshot = this.$confirmEditSnapshot
    if (snapshot) {
      if (this.$confirmEditingSection === 'apiConnection') {
        this.apiFormStore.form.restoreSnapshot(snapshot)
        this.apiFormStore.markConnectionTestSuccess()
      } else if (this.$confirmEditingSection === 'database') {
        this.databaseFormStore.form.restoreSnapshot(snapshot)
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

  @action
  setCurrentStep(step: CreateStep): void {
    this.$currentStep = step
    this.logger.info('Wizard step changed', { step })
  }

  /**
   * Resets the downstream connection forms when the vendor id changes from
   * the previous commit. Called from the step-1 Next handler (not on every
   * vendor field mutation) so a flip-and-flip-back within one edit preserves
   * in-progress input.
   */
  @action
  commitVendorFromDetailsStep(): void {
    const currentVendorId =
      this.detailsFormStore.form.getValue('ehrVendorId') ?? ''

    if (
      this.$lastCommittedVendorId &&
      this.$lastCommittedVendorId !== currentVendorId
    ) {
      this.apiFormStore.reset()
      this.databaseFormStore.reset()
      this.fileShareFormStore.reset()
      this.logger.info('Vendor changed on step 1, cleared connection forms', {
        previousVendorId: this.$lastCommittedVendorId,
        currentVendorId
      })
    }

    this.$lastCommittedVendorId = currentVendorId
  }

  @action
  reset(): void {
    this.$currentStep = 'create'
    this.$isSubmitting = false
    this.$confirmEditingSection = null
    this.$confirmEditSnapshot = null
    this.$lastCommittedVendorId = ''

    this.detailsFormStore.form.reset()
    this.databaseFormStore.form.reset()
    this.fileShareFormStore.form.reset()
    this.apiFormStore.form.reset()
    this._clearConnectionTestState()

    this.logger.info('Create wizard reset')
  }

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
    this.apiFormStore.resetConnectionTest()
  }

  @action
  private _setIsSubmitting(submitting: boolean): void {
    this.$isSubmitting = submitting
  }

  @action
  private _setIsCompleted(completed: boolean): void {
    this.$isCompleted = completed
  }

  /**
   * Pairs the just-submitted connection payloads with the ids the backend
   * assigned (returned in the same order they were submitted) and normalizes
   * them into the response shape, so the optimistic row has real connection
   * data (frequency, etc.) instead of waiting on the post-create refetch.
   */
  private _buildOptimisticConnections(
    submittedConnections: OrganizationConnectionsPayload,
    connectionIds: readonly string[] | undefined
  ): ConnectionDomain.ConnectionResponse[] {
    return submittedConnections.flatMap((connection, index) => {
      // Backend creates connections sequentially in submitted order and
      // returns their ids in that same order (see
      // OrganizationsController.createOrganizationWithMultipleConnections),
      // so pairing by index is safe. If that ever changes, a mismatched id
      // just means this connection is skipped and the row falls back to
      // "Not Configured" until the refetch below completes.
      const id = connectionIds?.[index]
      if (!id) return []

      const parsed =
        ConnectionDomain.validators.ConnectionResponseSchema.safeParse({
          ...connection,
          id
        })

      if (!parsed.success) {
        this.logger.warn('Failed to build optimistic connection row data', {
          connectionType: connection.type,
          error: parsed.error
        })
        return []
      }

      return [parsed.data]
    })
  }

  /** Builds the SQL (+ optional SMB) connections payload for NextGen vendors. */
  private _buildSqlConnections(
    frequency: ConnectionDomain.ConnectionFrequency
  ): OrganizationConnectionsPayload {
    const databaseValues = {
      password: this.databaseFormStore.form.getValue('password')
    }

    return [
      {
        name: 'NextGen SQL Connection',
        type: 'sql' as const,
        frequency,
        config: this.databaseFormStore.getApiConfig(
          btoa(databaseValues.password || '')
        )
      },
      ...(this.requiresFileShareStep
        ? [
            {
              name: 'NextGen File Share Connection',
              type: 'smb' as const,
              frequency,
              config: this.fileShareFormStore.getApiConfig(
                btoa(this.fileShareFormStore.form.getValue('password') || '')
              )
            }
          ]
        : [])
    ]
  }

  /** Builds the REST API connection payload for Athena vendors. */
  private _buildApiConnections(
    frequency: ConnectionDomain.ConnectionFrequency
  ): OrganizationConnectionsPayload {
    const clientSecret = this.apiFormStore.form.getValue('clientSecret')

    return [
      {
        name: getApiConnectionName(
          this.detailsFormStore.form.getValue('ehrVendorId')
        ),
        type: 'api' as const,
        frequency,
        // Cast is safe: createOrganization parses via Zod which fills in ZodDefault fields
        config: this.apiFormStore.getApiConfig(
          clientSecret || ''
        ) as OrganizationConnectionsPayload[number]['config']
      }
    ]
  }
}
