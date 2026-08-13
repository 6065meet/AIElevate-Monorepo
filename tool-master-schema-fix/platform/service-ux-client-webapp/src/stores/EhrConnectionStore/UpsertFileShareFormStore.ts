import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import { SmbConnectionFormEntity } from '@/src/entities/SmbConnectionFormEntity'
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
  type FileShareFormField,
  FileShareFormSchema,
  type FileShareFormState
} from './UpsertFileShareFormStore.schema'

const DEFAULT_SMB_PORT = 445

const FILE_SHARE_FIELD_LABELS = {
  smbPath: 'common.labels.smbSharePath',
  username: 'common.labels.username',
  password: 'common.labels.password'
} satisfies FieldLabelMap<FileShareFormField>

/**
 * Store for managing the SMB file share connection form state.
 * Handles smbPath (→ host), username (→ user), and password fields.
 * Port is not shown in the UI and defaults to 445 in API payloads.
 * Mirrors the structure and patterns of UpsertDatabaseConnectionFormStore.
 */
export class UpsertFileShareFormStore extends BaseStore {
  // Form handles all form state and validation
  @observable private $form: FormStore<
    typeof FileShareFormSchema.shape,
    FileShareFormState,
    FileShareFormField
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
  private $entity: SmbConnectionFormEntity | null = null

  // LoaderStores for async operations
  public readonly loader: LoaderStore
  public readonly saver: LoaderStore
  public readonly tester: LoaderStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)
    this.parent = parent

    this.$form = new FormStore<
      typeof FileShareFormSchema.shape,
      FileShareFormState,
      FileShareFormField
    >(this.rootStore, {
      schema: FileShareFormSchema,
      fieldLabels: FILE_SHARE_FIELD_LABELS,
      focusOnValidationFailure: true
    })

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
    typeof FileShareFormSchema.shape,
    FileShareFormState,
    FileShareFormField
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
   */
  private get fieldLabels() {
    return FILE_SHARE_FIELD_LABELS
  }

  /**
   * Get the translation key for a field label
   */
  getFieldLabelKey(field: FileShareFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Get the translated label for a field
   */
  getFieldLabel(field: FileShareFormField) {
    return this.t(this.getFieldLabelKey(field))
  }

  /**
   * Validate all form fields with conditional password validation
   */
  validateAll(): boolean {
    let isValid = this.$form.validateAll()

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
   * Source of truth for all mode-specific UI behavior.
   */
  @computed
  get isEditMode(): boolean {
    return this.$organizationId !== null
  }

  /**
   * Whether the current organization is missing an SMB connection record.
   * In this state, password cannot be treated as "unchanged" because there
   * is no existing stored secret to preserve.
   */
  @computed
  get isConnectionMissing(): boolean {
    if (!this.isEditMode || !this.$organizationId) {
      return false
    }

    const organization = this.parent.getOrganizationById(this.$organizationId)

    const hasSmbConnection =
      organization?.organizationEntity.connections?.some(
        connection => connection.type === 'smb'
      ) ?? false

    return !hasSmbConnection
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
   * Whether the form fields should be locked after a successful connection test.
   * Only in create mode — in edit mode, test + save is one atomic action.
   */
  @computed
  get areFieldsLocked(): boolean {
    return !this.isEditMode && this.$connectionTestSuccess
  }

  /**
   * Whether to render the lock/unlock toggle on the password field.
   * Only relevant in edit mode (password is stored server-side).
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
   * Form values with schema transforms applied (e.g. .trim()).
   * Use this when building API payloads instead of raw getValue() calls.
   */
  @computed
  private get parsedValues(): FileShareFormState {
    return this.$form.getParsedValues()
  }

  /**
   * Builds the SMB API config from the current form values.
   * Delegates to the stored entity when available; falls back to the static
   * UNC parser for create mode (no entity stored yet).
   *
   * encodedPassword is the Base64-encoded password; omit it when the password is unchanged.
   */
  getApiConfig(encodedPassword: string): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password: string
  }
  getApiConfig(encodedPassword?: string): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password?: string
  }
  getApiConfig(encodedPassword?: string): {
    type: 'smb'
    host: string
    share: string
    port: number
    user: string
    password?: string
  } {
    const { smbPath, username } = this.parsedValues
    if (this.$entity) {
      return this.$entity.buildApiConfig(smbPath, username, encodedPassword)
    }
    // Create mode: no entity — build config directly from the parsed UNC path
    const [host, share] = SmbConnectionFormEntity.parseUNCPath(smbPath)
    const config: {
      type: 'smb'
      host: string
      share: string
      port: number
      user: string
      password?: string
    } = { type: 'smb', host, share, port: DEFAULT_SMB_PORT, user: username }
    if (encodedPassword !== undefined) {
      config.password = encodedPassword
    }
    return config
  }

  /**
   * Check if form has unsaved changes
   */
  @computed
  get hasChanges(): boolean {
    const password = this.$form.getValue('password')
    const hasPasswordChange =
      this.passwordField.isUnlocked && (password?.length ?? 0) > 0
    return this.$form.hasChanges || hasPasswordChange
  }

  /**
   * Get changed fields as a record
   */
  @computed
  get changedFields(): Partial<FileShareFormState> {
    const changes = this.$form.changedFields
    const password = this.$form.getValue('password')

    if (this.passwordField.isUnlocked && (password?.length ?? 0) > 0) {
      return { ...changes, password }
    }

    return changes
  }

  /**
   * Test SMB file share connection.
   * In edit mode with locked password: uses partial update endpoint.
   * Otherwise: tests with current form values.
   */
  async testConnection(): Promise<boolean> {
    if (!this.validateAll()) {
      return false
    }

    this.tester.setIsLoading(true)
    this._setConnectionTestState(false, false, '')

    try {
      // In edit mode with an existing SMB connection, always use partial-update
      // testing against that persisted connection ID so backend health/error state
      // updates apply to the real connection record immediately.
      const partialTestResult = await testConnectionWithPersistedConnection({
        organizationId: this.$organizationId,
        rowData: this.parent.organizationRows,
        resolveConnectionId: organization =>
          organization.organizationEntity.smbConnectionId,
        buildConfig: () => {
          const { smbPath, username, password } = this.parsedValues
          const [testHost, testShare] =
            SmbConnectionFormEntity.parseUNCPath(smbPath)

          const configUpdate: {
            type: 'smb'
            host: string
            share: string
            user: string
            password?: string
          } = {
            type: 'smb',
            host: testHost,
            share: testShare,
            user: username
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
        if (partialTestResult.response.success) {
          this._setConnectionTestState(true, false, '')
          return true
        }

        this._setConnectionTestState(
          false,
          true,
          buildConnectionTestErrorDetails(partialTestResult.response)
        )
        return false
      }

      // Test with current form values (create mode or password unlocked)
      const { smbPath, username, password } = this.parsedValues
      const apiConfig = this.getApiConfig(btoa(password || ''))

      const response = await this.environment.restService.postTestConnection({
        name: 'File Share Connection',
        type: 'smb',
        frequency: 'daily',
        config: {
          ...apiConfig,
          // TypeScript's merged sql/smb union type requires `database`; the server
          // Zod schema strips it for SMB connections before testing.
          database: ''
        }
      })

      if (response.success) {
        this._setConnectionTestState(true, false, '')
        return true
      } else {
        this._setConnectionTestState(
          false,
          true,
          buildConnectionTestErrorDetails(response)
        )
        return false
      }
    } catch (error) {
      this._setConnectionTestState(
        false,
        true,
        extractConnectionTestErrorDetails(error)
      )
      this.logger.error('File share connection test failed', { error })
      return false
    } finally {
      this.tester.setIsLoading(false)
      if (this.$organizationId) {
        this.stores.dataPollerStore
          .checkOrganizationStatus()
          .catch(refreshError => {
            this.logger.warn(
              'Failed to refresh organization status after SMB test',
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
   * Save file share connection in edit mode.
   * Updates the SMB connection via the connection update endpoint.
   */
  async save(): Promise<
    | ConnectionDomain.ConnectionUpdateResponse
    | OrganizationDomain.OrganizationUpdateResponse
  > {
    if (!this.$organizationId) {
      throw new Error('Organization ID not set')
    }

    if (!this.validateAll()) {
      throw new FormValidationError()
    }

    this._setSaverLoading(true)

    try {
      const organization = this.parent.getOrganizationById(this.$organizationId)

      if (!organization) {
        throw new Error(`Organization ${this.$organizationId} not found`)
      }

      const smbConnectionId = organization.organizationEntity.smbConnectionId
      const hasExistingSmbConnection = !!smbConnectionId

      let response:
        | ConnectionDomain.ConnectionUpdateResponse
        | OrganizationDomain.OrganizationUpdateResponse

      if (hasExistingSmbConnection) {
        const parsed = this.parsedValues
        const encodedPassword =
          this.passwordField.isUnlocked && parsed.password
            ? btoa(parsed.password)
            : undefined
        const configUpdate = this.getApiConfig(encodedPassword)

        const updateRequest: ConnectionDomain.ConnectionUpdateRequest = {
          name: 'File Share Connection',
          type: 'smb' as const,
          frequency: organization.frequency,
          config: configUpdate
        }

        response = await this.environment.restService.updateConnectionPartial(
          smbConnectionId,
          updateRequest
        )
      } else {
        const encodedPassword = btoa(this.parsedValues.password)
        const targetConnection: ConnectionDomain.ConnectionUpdateData = {
          name: 'File Share Connection',
          type: 'smb',
          frequency: organization.frequency,
          config: this.getApiConfig(encodedPassword)
        }

        const connections = buildConnectionsUpdatePayloadForMissingConnection({
          organizationData: organization.organizationEntity.toApiData(),
          targetType: 'smb',
          targetConnection
        })

        response = await this.environment.restService.updateOrganization(
          this.$organizationId,
          { connections }
        )
      }

      this._updateInitialStateAfterSave()
      await this.stores.organizationsStore.refetchOrganizations()

      this.logger.info('File share connection saved successfully', {
        organizationId: this.$organizationId,
        smbConnectionId: smbConnectionId || 'created-via-organization-update'
      })

      return response
    } catch (error) {
      this.logger.error('Failed to save file share connection', {
        error,
        organizationId: this.$organizationId
      })
      throw error
    } finally {
      this._setSaverLoading(false)
    }
  }

  /**
   * Actions
   */

  /**
   * Initialize the form from a pre-constructed SmbConnectionFormEntity.
   * This is the primary entry point used by EditOrganizationStore and any
   * other coordinator that already holds a typed entity.
   */
  @action
  initializeFromEntity(
    organizationId: string,
    entity: SmbConnectionFormEntity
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
   * Initialize form from a raw SMB connection config object.
   * Constructs a SmbConnectionFormEntity internally then delegates
   * to initializeFromEntity.
   */
  @action
  initializeFromSmbConfig(
    organizationId: string,
    config: {
      host?: string
      share?: string
      user?: string
      port?: number
    }
  ): void {
    this.initializeFromEntity(
      organizationId,
      new SmbConnectionFormEntity(config)
    )
  }

  /**
   * Unlock the password field for editing
   */
  @action
  unlockPasswordField(): void {
    this.passwordField.unlock()
    this.$form.setValue('password', '')
  }

  /**
   * Lock the password field and discard any password changes
   */
  @action
  lockPasswordField(): void {
    this.passwordField.lockAndHide()
    this.$form.setValue('password', '')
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
   * Reset connection test state
   */
  @action
  resetConnectionTest(): void {
    this._setConnectionTestState(false, false, '')
    this.tester.setIsLoading(false)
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
   * Private Methods
   */

  @action
  private _setSaverLoading(loading: boolean): void {
    this.saver.setIsLoading(loading)
  }

  @action
  private _updateInitialStateAfterSave(): void {
    // Clear password first so applyTransforms() captures the empty value in the baseline
    this.$form.setValue('password', '')
    this.passwordField.lockAndHide()
    // Apply transforms so $form and $initialState both hold trimmed/normalized values
    this.$form.applyTransforms()
  }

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
