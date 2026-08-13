import { action, computed, makeObservable, observable } from 'mobx'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { SqlConnectionFormEntity } from '@/src/entities/SqlConnectionFormEntity'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { BaseStore } from '@/src/stores/BaseStore'
import { type FieldLabelMap, FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import {
  type DatabaseConnectionFormField,
  DatabaseConnectionFormSchema,
  type DatabaseConnectionFormState
} from './UpsertDatabaseConnectionFormStore.schema'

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

  // Password field unlock state (for edit mode)
  @observable private $isPasswordFieldUnlocked: boolean = false

  // Password visibility state
  @observable private $isPasswordVisible: boolean = false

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
      fieldLabels: {
        host: 'common.labels.domainOrIp',
        port: 'common.labels.port',
        database: 'common.labels.database',
        username: 'common.labels.username',
        password: 'common.labels.password'
      },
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

  /**
   * Get field label translation keys for validation errors
   * Maps raw field names to translation keys (translated at runtime)
   * Uses the same keys that the form components use for consistency
   */
  @computed
  private get fieldLabels() {
    return {
      host: 'common.labels.domainOrIp',
      port: 'common.labels.port',
      database: 'common.labels.database',
      username: 'common.labels.username',
      password: 'common.labels.password'
    } satisfies FieldLabelMap<DatabaseConnectionFormField>
  }

  /**
   * Get the translation key for a field label
   * @param field - The field name
   * @returns The translation key for the field label
   */
  getFieldLabelKey(field: DatabaseConnectionFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Get the translated label for a field
   * @param field - The field name
   * @returns The translated label for the field
   */
  getFieldLabel(field: DatabaseConnectionFormField) {
    const key = this.getFieldLabelKey(field)
    return this.t(key)
  }

  /**
   * Validate all form fields with translated field labels
   * Field labels are provided during FormStore construction
   * Includes conditional password validation based on mode and unlock state
   * @returns true if valid, false if there are errors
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
        // Set custom error on password field
        this.$form.setCustomError('password', 'Password is required')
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
   * Get connection test error state
   */
  @computed
  get connectionTestError(): boolean {
    return this.$connectionTestError
  }

  /**
   * Get connection test error message
   */
  @computed
  get connectionTestErrorMessage(): string {
    return this.$connectionTestErrorMessage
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
    return this.$isPasswordFieldUnlocked
  }

  /**
   * Get password visibility state
   */
  @computed
  get isPasswordVisible(): boolean {
    return this.$isPasswordVisible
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
    return this.isEditMode
  }

  /**
   * Whether the password field is currently required.
   * - Create mode: always required.
   * - Edit mode: required only when the field has been explicitly unlocked.
   */
  @computed
  get isPasswordRequired(): boolean {
    return !this.isEditMode || this.$isPasswordFieldUnlocked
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
      // In edit mode with password locked, test using partial update endpoint
      // This allows testing modified fields while backend uses the existing password
      if (
        this.$organizationId &&
        !this.$isPasswordFieldUnlocked &&
        this.parent.rowData
      ) {
        const organization = this.parent.rowData.find(
          org => org.id === this.$organizationId
        )
        const connectionId = organization?.organizationEntity?.connectionId

        if (connectionId) {
          const { host, port, database, username } = this.parsedValues

          this.logger.info(
            'Testing connection with partial updates (password locked)',
            {
              organizationId: this.$organizationId,
              connectionId,
              hasModifiedFields: !!(host || port || database || username)
            }
          )

          const response =
            await this.environment.restService.testConnectionWithPartialUpdate({
              connectionId,
              partialUpdate: {
                config: {
                  type: 'sql',
                  host,
                  port: Number.parseInt(port, 10),
                  user: username,
                  database
                  // password not provided - backend will use stored password
                }
              }
            })

          if (response.success) {
            this._setConnectionTestState(true, false, '')
            this.logger.info('Connection test successful with partial updates')
            return true
          } else {
            this._setConnectionTestState(false, true, response.message || '')
            this.logger.warn('Connection test failed with partial updates', {
              message: response.message
            })
            return false
          }
        }
      }

      // Otherwise, test with current form values (create mode or password unlocked)
      const { password } = this.parsedValues
      const apiConfig = this.getApiConfig(btoa(password || ''))

      this.logger.info('Testing connection with current form values', {
        passwordUnlocked: this.$isPasswordFieldUnlocked,
        hasPassword: !!password
      })

      const response = await this.environment.restService.postTestConnection({
        name: 'Next Gen Connection',
        type: 'sql',
        frequency: 'daily',
        config: {
          ...apiConfig,
          share: ''
        },
        error: null,
        last_processed_at: null
      })

      if (response.success) {
        this._setConnectionTestState(true, false, '')
        this.logger.info('Connection test successful')
        return true
      } else {
        this._setConnectionTestState(false, true, response.message || '')
        this.logger.warn('Connection test failed', {
          message: response.message
        })
        return false
      }
    } catch (error) {
      const errorMessage =
        (error as { message?: string })?.message || 'Connection test failed'
      this._setConnectionTestState(false, true, errorMessage)
      this.logger.error('Connection test failed', { error })
      return false
    } finally {
      this.tester.setIsLoading(false)
    }
  }

  /**
   * Save database connection
   * Updates only the connection using the connection update endpoint
   */
  async save(): Promise<ConnectionDomain.ConnectionUpdateResponse> {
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
      const organization = this.parent.rowData?.find(
        org => org.id === this.$organizationId
      )
      if (!organization) {
        throw new Error(`Organization ${this.$organizationId} not found`)
      }

      const connectionId = organization.organizationEntity.connectionId
      if (!connectionId) {
        throw new Error(
          `Organization ${this.$organizationId} has no connection ID`
        )
      }

      const connectionConfig = organization.organizationEntity.connectionConfig
      const connectionChanges = this.changedFields

      // Build connection update request using entity
      // Only include password if it was unlocked and changed
      const encodedPassword =
        this.$isPasswordFieldUnlocked && connectionChanges.password
          ? btoa(connectionChanges.password)
          : undefined
      const configUpdate = this.getApiConfig(encodedPassword)

      const updateRequest: ConnectionDomain.ConnectionUpdateRequest = {
        name: 'Next Gen Connection',
        type: 'sql' as const,
        frequency:
          organization.frequency as ConnectionDomain.ConnectionFrequency,
        config: configUpdate
      }

      // Call REST API to update connection (partial update - password optional)
      const response =
        await this.environment.restService.updateConnectionPartial(
          connectionId,
          updateRequest
        )

      // Update initial state to reflect saved values and lock password field
      this._updateInitialStateAfterSave()

      // Refetch organizations to update the cache
      // Await to ensure all observable updates settle before navigation
      await this.stores.organizationsStore.refetchOrganizations()

      this.logger.info('Database connection saved successfully', {
        organizationId: this.$organizationId,
        connectionId,
        changes: Object.keys(connectionChanges),
        passwordUpdated:
          this.$isPasswordFieldUnlocked && !!connectionChanges.password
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
   * @param encodedPassword - Base64-encoded password; omit when password is unchanged.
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
      this.$isPasswordFieldUnlocked && (password?.length ?? 0) > 0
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
    if (this.$isPasswordFieldUnlocked && (password?.length ?? 0) > 0) {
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
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
    this.$entity = entity
    this.$form.resetTo(entity.formValues)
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

      // Extract connection config
      const config = {
        host: organization.connection?.config?.host,
        port: organization.connection?.config?.port,
        database: organization.connection?.config?.database,
        user: organization.connection?.config?.user
      }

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
    this.$isPasswordFieldUnlocked = true
    this.$form.setValue('password', '') // Clear password when unlocking for new entry
    this.logger.info('Password field unlocked for editing')
  }

  /**
   * Lock the password field and discard any password changes
   * Clears the password value and returns to locked state
   */
  @action
  lockPasswordField(): void {
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false // Hide password when locking
    this.$form.setValue('password', '') // Clear password when locking
    this.logger.info('Password field locked and changes discarded')
  }

  /**
   * Toggle password visibility
   */
  @action
  togglePasswordVisibility(): void {
    this.$isPasswordVisible = !this.$isPasswordVisible
  }

  /**
   * Reset form to initial state
   */
  @action
  reset(): void {
    this.$form.reset()
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
  }

  /**
   * Clear all form data
   */
  @action
  clear(): void {
    this.$form.clear()
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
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
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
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
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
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
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
  }

  /**
   * Set local connection alert state for inline success/error messaging
   */
  @action
  setConnectionAlertState(
    success: boolean,
    error: boolean,
    errorMessage: string = ''
  ): void {
    this._setConnectionTestState(success, error, errorMessage)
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
    if (success) this.$isPasswordVisible = false
  }
}
