import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { OrganizationEntity } from '@/src/entities/OrganizationEntity'
import { SqlConnectionFormEntity } from '@/src/entities/SqlConnectionFormEntity'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { BaseStore } from '@/src/stores/BaseStore'
import { type FieldLabelMap, FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { buildConnectionsUpdatePayloadForMissingConnection } from './buildConnectionsUpdatePayloadForMissingConnection'
import {
  buildConnectionTestErrorDetails,
  extractConnectionTestErrorDetails
} from './connectionTestErrorDetails'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { SecretFieldController } from './SecretFieldController'
import { testConnectionWithPersistedConnection } from './testConnectionWithPersistedConnection'
import {
  type DatabaseConnectionFormField,
  DatabaseConnectionFormSchema,
  type DatabaseConnectionFormState
} from './UpsertDatabaseConnectionFormStore.schema'

const DATABASE_FIELD_LABELS = {
  host: 'common.labels.domainOrIp',
  port: 'common.labels.port',
  database: 'common.labels.database',
  username: 'common.labels.username',
  password: 'common.labels.password'
} satisfies FieldLabelMap<DatabaseConnectionFormField>

/**
 * Store for managing database connection form state
 * Handles host, port, database, username, and password fields
 * Includes its own loader for GET operations and saver for save operations
 * Uses FormValidator with Zod schema validation
 */
export class UpsertDatabaseConnectionFormStore extends BaseStore {
  // Form handles all form state and validation
  @observable private $form: FormStore<
    typeof DatabaseConnectionFormSchema.shape,
    DatabaseConnectionFormState,
    DatabaseConnectionFormField
  >

  // Organization ID for this form instance
  @observable private $organizationId: string | null = null

  // Tracks whether the form has been initialized with data
  @observable private $isInitialized: boolean = false

  // Connection test state
  @observable private $connectionTestSuccess: boolean = false
  @observable private $connectionTestError: boolean = false
  @observable private $connectionTestErrorMessage: string = ''
  @observable private $persistedConnectionTestErrorMessage: string = ''

  // Password field unlock state (for edit mode)
  private readonly passwordField = new SecretFieldController()

  // Entity holding the backend config used to initialise this form
  private $entity: SqlConnectionFormEntity | null = null

  // LoaderStores for async operations
  public readonly loader: LoaderStore
  public readonly saver: LoaderStore
  public readonly tester: LoaderStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)
    this.parent = parent

    // Initialize Form with schema, default state, and field labels
    this.$form = new FormStore<
      typeof DatabaseConnectionFormSchema.shape,
      DatabaseConnectionFormState,
      DatabaseConnectionFormField
    >(this.rootStore, {
      schema: DatabaseConnectionFormSchema,
      fieldLabels: DATABASE_FIELD_LABELS,
      focusOnValidationFailure: true
    })

    // Initialize LoaderStores
    this.loader = new LoaderStore(rootStore)
    this.saver = new LoaderStore(rootStore)
    this.tester = new LoaderStore(rootStore)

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
    typeof DatabaseConnectionFormSchema.shape,
    DatabaseConnectionFormState,
    DatabaseConnectionFormField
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

  private get fieldLabels() {
    return DATABASE_FIELD_LABELS
  }

  /**
   * Get the translation key for a field label
   */
  getFieldLabelKey(field: DatabaseConnectionFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Get the translated label for a field
   */
  getFieldLabel(field: DatabaseConnectionFormField) {
    const key = this.getFieldLabelKey(field)
    return this.t(key)
  }

  /**
   * Validate all form fields with translated field labels
   * Field labels are provided during FormStore construction
   * Includes conditional password validation based on mode and unlock state
   * Returns true if valid, false if there are errors
   */
  validateAll(): boolean {
    // First run standard form validation
    let isValid = this.$form.validateAll()

    // Additional validation: password is required when:
    // 1. In create mode (no organizationId)
    // 2. In edit mode with password field unlocked
    const password = this.$form.getValue('password')
    const passwordRequired = this.isPasswordRequired

    if (passwordRequired) {
      if (!password || password.trim().length === 0) {
        this.$form.setCustomError(
          'password',
          this.t('common.errors.fieldRequired')
        )
        this.$form.focusFirstInvalidControl()
        isValid = false
      }
    }

    return isValid
  }

  /**
   * Get connection test success state
   */
  @computed
  get connectionTestSuccess(): boolean {
    return this.$connectionTestSuccess
  }

  /**
   * Whether there is an active in-session test result (success or failure).
   * Used by EditOrganizationStore to prevent background refetches from
   * re-initializing this form store and wiping a just-completed test result.
   */
  @computed
  get hasSessionTestResult(): boolean {
    return this.$connectionTestSuccess || this.$connectionTestError
  }

  /**
   * Whether a test run *in this session* has failed, ignoring any persisted
   * backend error from a prior session. Used to gate the "Try Again" vs.
   * "Test and Save" button label so a stale persisted error doesn't make the
   * button open on "Try Again" before the user has attempted a test.
   */
  @computed
  get hasFailedSessionTest(): boolean {
    return this.$connectionTestError
  }

  /**
   * Get connection test error state
   */
  @computed
  get connectionTestError(): boolean {
    if (this.$connectionTestSuccess) {
      return false
    }

    return (
      this.$connectionTestError ||
      this.$persistedConnectionTestErrorMessage.length > 0
    )
  }

  /**
   * Get connection test error message
   */
  @computed
  get connectionTestErrorMessage(): string {
    if (this.$connectionTestError) {
      return this.$connectionTestErrorMessage
    }

    return this.$persistedConnectionTestErrorMessage
  }

  /**
   * Get connection testing state
   */
  @computed
  get isTesting(): boolean {
    return this.tester.isLoading
  }

  /**
   * Get password field unlock state
   */
  @computed
  get isPasswordFieldUnlocked(): boolean {
    return this.passwordField.isUnlocked
  }

  /**
   * Get password visibility state
   */
  @computed
  get isPasswordVisible(): boolean {
    return this.passwordField.isVisible
  }

  /**
   * Whether this store is in edit mode (has an organization ID set).
   * This is the source of truth for all mode-specific UI behavior,
   * replacing explicit "mode" props on form components.
   */
  @computed
  get isEditMode(): boolean {
    return this.$organizationId !== null
  }

  /**
   * Whether the current organization is missing a SQL connection record.
   * In this state, password cannot be treated as "unchanged" because there
   * is no existing stored secret to preserve.
   */
  @computed
  get isConnectionMissing(): boolean {
    if (!this.isEditMode || !this.$organizationId) {
      return false
    }

    const organization = this.parent.getOrganizationById(this.$organizationId)

    if (!organization) {
      return false
    }

    return !organization.organizationEntity.sqlConnection?.id
  }

  /**
   * Whether the form should display a loading skeleton.
   * In edit mode, loading is shown while fetching organization data.
   * In create mode, there is no initial load.
   */
  @computed
  get isFormLoading(): boolean {
    return this.isEditMode
      ? this.loader.isLoading || !this.$isInitialized
      : false
  }

  /**
   * Whether the form fields should be locked (read-only after success).
   * In create mode, all fields lock after a successful connection test so
   * the user must explicitly reset before changing values.
   * In edit mode, fields stay editable because test + save is one atomic action.
   */
  @computed
  get areFieldsLocked(): boolean {
    return !this.isEditMode && this.$connectionTestSuccess
  }

  /**
   * Whether to render the lock/unlock toggle on the password field.
   * Only relevant in edit mode, where the password is stored server-side
   * and should not be pre-populated in the form.
   */
  @computed
  get showPasswordLockToggle(): boolean {
    return this.isEditMode && !this.isConnectionMissing
  }

  /**
   * Whether the password field is currently required.
   * - Create mode: always required.
   * - Edit mode: required only when the field has been explicitly unlocked.
   */
  @computed
  get isPasswordRequired(): boolean {
    return (
      this.isConnectionMissing ||
      !this.isEditMode ||
      this.passwordField.isUnlocked
    )
  }

  /**
   * Test database connection
   * In edit mode with locked password: uses existing saved connection (getOrganizationTestConnection)
   * In edit mode with unlocked passwordtests with partial updates merged with existing connection
   * In edit mode with unlocked password or create mode: tests with current form values
   * Validates form and sends test connection request
   */
  async testConnection(): Promise<boolean> {
    // Validate form before testing (includes conditional password validation)
    if (!this.validateAll()) {
      return false
    }

    this.tester.setIsLoading(true)
    this._setConnectionTestState(false, false, '')

    try {
      // In edit mode with an existing SQL connection, always use partial-update
      // testing against that persisted connection ID so backend health/error state
      // updates apply to the real connection record immediately.
      const partialTestResult = await testConnectionWithPersistedConnection({
        organizationId: this.$organizationId,
        rowData: this.parent.organizationRows,
        resolveConnectionId: organization =>
          organization.organizationEntity.sqlConnection?.id,
        buildConfig: () => {
          const { host, port, database, username, password } = this.parsedValues

          const configUpdate: {
            type: 'sql'
            host: string
            port: number
            user: string
            database: string
            password?: string
          } = {
            type: 'sql',
            host,
            port: Number.parseInt(port, 10),
            user: username,
            database
          }

          if (this.passwordField.isUnlocked && password) {
            configUpdate.password = btoa(password)
          }

          return configUpdate
        },
        testConnectionWithPartialUpdate: request =>
          this.environment.restService.testConnectionWithPartialUpdate(request)
      })

      if (partialTestResult) {
        const { host, port, database, username, password } = this.parsedValues
        this.logger.info('Testing connection with partial updates', {
          organizationId: this.$organizationId,
          connectionId: partialTestResult.connectionId,
          hasModifiedFields: !!(host || port || database || username),
          passwordProvided: !!(this.passwordField.isUnlocked && password)
        })

        if (partialTestResult.response.success) {
          this._setConnectionTestState(true, false, '')
          this.logger.info('Connection test successful with partial updates')
          return true
        }

        this._setConnectionTestState(
          false,
          true,
          buildConnectionTestErrorDetails(partialTestResult.response)
        )
        this.logger.warn('Connection test failed with partial updates', {
          message: partialTestResult.response.message,
          error: partialTestResult.response.error
        })
        return false
      }

      // Otherwise, test with current form values (create mode or password unlocked)
      const { password } = this.parsedValues
      const apiConfig = this.getApiConfig(btoa(password || ''))

      this.logger.info('Testing connection with current form values', {
        passwordUnlocked: this.passwordField.isUnlocked,
        hasPassword: !!password
      })

      const response = await this.environment.restService.postTestConnection({
        name: 'Next Gen Connection',
        type: 'sql',
        frequency: 'daily',
        config: apiConfig
      })

      if (response.success) {
        this._setConnectionTestState(true, false, '')
        this.logger.info('Connection test successful')
        return true
      } else {
        this._setConnectionTestState(
          false,
          true,
          buildConnectionTestErrorDetails(response)
        )
        this.logger.warn('Connection test failed', {
          message: response.message,
          error: response.error
        })
        return false
      }
    } catch (error) {
      this._setConnectionTestState(
        false,
        true,
        extractConnectionTestErrorDetails(error)
      )
      this.logger.error('Connection test failed', { error })
      return false
    } finally {
      this.tester.setIsLoading(false)
      if (this.$organizationId) {
        this.stores.dataPollerStore
          .checkOrganizationStatus()
          .catch(refreshError => {
            this.logger.warn(
              'Failed to refresh organization status after SQL test',
              {
                organizationId: this.$organizationId,
                error: getExceptionMessage(refreshError)
              }
            )
          })
      }
    }
  }

  /**
   * Save database connection
   * Updates only the connection using the connection update endpoint
   */
  async save(): Promise<
    | ConnectionDomain.ConnectionUpdateResponse
    | OrganizationDomain.OrganizationUpdateResponse
  > {
    if (!this.$organizationId) {
      throw new Error('Organization ID not set')
    }

    // Validate form before saving (includes conditional password validation)
    if (!this.validateAll()) {
      throw new FormValidationError()
    }

    this._setSaverLoading(true)

    try {
      // Find the organization to get connection ID and current data
      const organization = this.parent.getOrganizationById(this.$organizationId)
      if (!organization) {
        throw new Error(`Organization ${this.$organizationId} not found`)
      }

      const sqlConnectionId = organization.organizationEntity.sqlConnection?.id
      const connectionChanges = this.changedFields

      let response:
        | ConnectionDomain.ConnectionUpdateResponse
        | OrganizationDomain.OrganizationUpdateResponse

      if (sqlConnectionId) {
        // Build connection update request using entity
        // Only include password if it was unlocked and changed
        const encodedPassword =
          this.passwordField.isUnlocked && connectionChanges.password
            ? btoa(connectionChanges.password)
            : undefined
        const configUpdate = this.getApiConfig(encodedPassword)

        const updateRequest: ConnectionDomain.ConnectionUpdateRequest = {
          name: 'Next Gen Connection',
          type: 'sql' as const,
          frequency: organization.frequency,
          config: configUpdate
        }

        // Existing SQL connection: partial update path.
        response = await this.environment.restService.updateConnectionPartial(
          sqlConnectionId,
          updateRequest
        )
      } else {
        // Missing SQL connection: create+attach via organization multiconnection update.
        const encodedPassword = btoa(this.parsedValues.password)

        const targetConnection: ConnectionDomain.ConnectionUpdateData = {
          name: 'Next Gen Connection',
          type: 'sql',
          frequency: organization.frequency,
          config: this.getApiConfig(encodedPassword)
        }

        const connections = buildConnectionsUpdatePayloadForMissingConnection({
          organizationData: organization.organizationEntity.toApiData(),
          targetType: 'sql',
          targetConnection
        })

        response = await this.environment.restService.updateOrganization(
          this.$organizationId,
          { connections }
        )
      }

      // Update initial state to reflect saved values and lock password field
      this._updateInitialStateAfterSave()

      // Refetch organizations to update the cache
      // Await to ensure all observable updates settle before navigation
      await this.stores.organizationsStore.refetchOrganizations()

      this.logger.info('Database connection saved successfully', {
        organizationId: this.$organizationId,
        connectionId: sqlConnectionId || 'created-via-organization-update',
        changes: Object.keys(connectionChanges),
        passwordUpdated:
          this.isConnectionMissing ||
          (this.passwordField.isUnlocked && !!connectionChanges.password)
      })

      return response
    } catch (error) {
      this.logger.error('Failed to save database connection', {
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
   * Builds the SQL API config from the current form values.
   * Delegates to the stored entity when available; falls back to direct
   * construction for create mode.
   *
   * encodedPassword is the Base64-encoded password; omit it when the password is unchanged.
   */
  getApiConfig(encodedPassword: string): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password: string
  }
  getApiConfig(encodedPassword?: string): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password?: string
  }
  getApiConfig(encodedPassword?: string): {
    type: 'sql'
    host: string
    port: number
    database: string
    user: string
    password?: string
  } {
    const parsed = this.parsedValues
    if (this.$entity) {
      return this.$entity.buildApiConfig(parsed, encodedPassword)
    }
    // Create mode: no entity — build config directly from parsed form values
    const config: {
      type: 'sql'
      host: string
      port: number
      database: string
      user: string
      password?: string
    } = {
      type: 'sql',
      host: parsed.host,
      port: Number.parseInt(parsed.port, 10),
      database: parsed.database,
      user: parsed.username
    }
    if (encodedPassword !== undefined) {
      config.password = encodedPassword
    }
    return config
  }

  /**
   * Check if form has unsaved changes
   * Password is considered changed only if unlocked and non-empty
   */
  @computed
  get hasChanges(): boolean {
    const password = this.$form.getValue('password')
    const hasPasswordChange =
      this.passwordField.isUnlocked && (password?.length ?? 0) > 0
    return this.$form.hasChanges || hasPasswordChange
  }

  /**
   * Form values with schema transforms applied (e.g. .trim()).
   * Use this when building API payloads instead of raw getValue() calls.
   */
  @computed
  private get parsedValues(): DatabaseConnectionFormState {
    return this.$form.getParsedValues()
  }

  /**
   * Get changed fields as a record
   */
  @computed
  get changedFields(): Partial<DatabaseConnectionFormState> {
    const changes = this.$form.changedFields
    const password = this.$form.getValue('password')

    // Only include password if field was unlocked and has a value
    if (this.passwordField.isUnlocked && (password?.length ?? 0) > 0) {
      return { ...changes, password }
    }

    return changes
  }

  /**
   * Actions
   */

  /**
   * Initialise the form from a pre-constructed SqlConnectionFormEntity.
   * This is the primary entry point used by EditOrganizationStore and any
   * other coordinator that already holds a typed entity.
   */
  @action
  initializeFromEntity(
    organizationId: string,
    entity: SqlConnectionFormEntity
  ): void {
    this.$organizationId = organizationId
    this.passwordField.lockAndHide()
    this.$entity = entity
    this.$form.resetTo(entity.formValues)
    this.clearPersistedConnectionError()
    this.resetConnectionTest()
    this.$isInitialized = true
  }

  /**
   * Initialize form from a raw SQL connection config object.
   * Constructs a SqlConnectionFormEntity internally then delegates
   * to initializeFromEntity.
   */
  @action
  initializeFromConnectionConfig(
    organizationId: string,
    config: {
      host?: string
      port?: number
      database?: string
      user?: string
    }
  ): void {
    this.initializeFromEntity(
      organizationId,
      new SqlConnectionFormEntity(config)
    )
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

      const config =
        OrganizationEntity.fromApiData(organization).sqlConnectionConfig ?? {}

      // Initialize form with fetched data
      this.initializeFromConnectionConfig(organizationId, config)

      this.logger.info('Database form initialized from organization ID', {
        organizationId
      })
    } catch (error) {
      this.logger.error(
        'Failed to initialize database form from organization ID',
        {
          error,
          organizationId
        }
      )
      throw error
    } finally {
      this.loader.setIsLoading(false)
    }
  }

  /**
   * Unlock the password field for editing
   * Once unlocked, password can be modified and will be sent in update request
   */
  @action
  unlockPasswordField(): void {
    this.passwordField.unlock()
    this.$form.setValue('password', '') // Clear password when unlocking for new entry
    this.logger.info('Password field unlocked for editing')
  }

  /**
   * Lock the password field and discard any password changes
   * Clears the password value and returns to locked state
   */
  @action
  lockPasswordField(): void {
    this.passwordField.lockAndHide()
    this.$form.setValue('password', '') // Clear password when locking
    this.logger.info('Password field locked and changes discarded')
  }

  /**
   * Toggle password visibility
   */
  @action
  togglePasswordVisibility(): void {
    this.passwordField.toggleVisibility()
  }

  /**
   * Reset form to initial state, including any active session connection test result.
   * This is the full reset used when discarding edits or leaving the form.
   */
  @action
  reset(): void {
    this.$form.reset()
    this._setConnectionTestState(false, false, '')
    this.tester.setIsLoading(false)
    this.passwordField.lockAndHide()
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.$form.clear()
    this.$organizationId = null
    this.$entity = null
    this.passwordField.lockAndHide()
    this.clearPersistedConnectionError()
    this.resetConnectionTest()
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
   * Password is cleared and locked after save
   */
  @action
  private _updateInitialStateAfterSave(): void {
    // Clear password first so applyTransforms() captures the empty value in the baseline
    this.$form.setValue('password', '')
    this.passwordField.lockAndHide()
    // Apply transforms so $form and $initialState both hold trimmed/normalized values
    this.$form.applyTransforms()
  }

  /**
   * Reset connection test state
   */
  @action
  resetConnectionTest(): void {
    this._setConnectionTestState(false, false, '')
    this.tester.setIsLoading(false)
    // Lock password field when resetting test state
    this.passwordField.lockAndHide()
  }

  /**
   * Restore the form to a post-successful-test state (locked fields, success flag set).
   * Used when cancelling confirm-step inline editing to put the section back to the
   * locked/success appearance it had before the user opened it for editing.
   */
  @action
  markConnectionTestSuccess(): void {
    this._setConnectionTestState(true, false, '')
    this.tester.setIsLoading(false)
    this.passwordField.lockAndHide()
  }

  /**
   * Set session-scoped connection alert state for inline success/error messaging.
   * This reflects the current drawer session only and must not be treated as
   * persisted backend status.
   */
  @action
  setSessionConnectionAlertState(
    success: boolean,
    error: boolean,
    errorMessage: string = ''
  ): void {
    this._setConnectionTestState(success, error, errorMessage)
  }

  /**
   * Set the persisted backend error shown in read-only summary mode.
   */
  @action
  setPersistedConnectionError(errorMessage: string): void {
    this.$persistedConnectionTestErrorMessage = errorMessage.trim()
  }

  /**
   * Clear the persisted backend error shown in read-only summary mode.
   */
  @action
  clearPersistedConnectionError(): void {
    this.$persistedConnectionTestErrorMessage = ''
  }

  /**
   * Set connection test state
   */
  @action
  private _setConnectionTestState(
    success: boolean,
    error: boolean,
    errorMessage: string
  ): void {
    this.$connectionTestSuccess = success
    this.$connectionTestError = error
    this.$connectionTestErrorMessage = errorMessage
    if (success) {
      this.clearPersistedConnectionError()
      this.passwordField.hide()
    }
  }
}
