import { action, computed, makeObservable, observable } from 'mobx'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { BaseStore } from '@/src/stores/BaseStore'
import { type FieldLabelMap, FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { EhrConnectionStore } from './EhrConnectionStore'
import {
  type FileShareFormField,
  FileShareFormSchema,
  type FileShareFormState
} from './UpsertFileShareFormStore.schema'

const DEFAULT_SMB_PORT = 445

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

  // Password field unlock state (for edit mode)
  @observable private $isPasswordFieldUnlocked: boolean = false

  // Password visibility state
  @observable private $isPasswordVisible: boolean = false

  // LoaderStores for async operations
  public readonly loader: LoaderStore
  public readonly saver: LoaderStore
  public readonly tester: LoaderStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)
    this.parent = parent

    this.$form = new FormStore(this.rootStore, {
      schema: FileShareFormSchema,
      initialState: {
        smbPath: '',
        username: '',
        password: ''
      },
      fieldLabels: {
        smbPath: 'common.labels.smbSharePath',
        username: 'common.labels.username',
        password: 'common.labels.password'
      },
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
  @computed
  private get fieldLabels() {
    return {
      smbPath: 'common.labels.smbSharePath',
      username: 'common.labels.username',
      password: 'common.labels.password'
    } satisfies FieldLabelMap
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

    const isCreateMode = !this.$organizationId
    const password = this.$form.getValue('password')
    const passwordRequired = isCreateMode || this.$isPasswordFieldUnlocked

    if (passwordRequired) {
      if (!password || password.trim().length === 0) {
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
   * Check if form has unsaved changes
   */
  @computed
  get hasChanges(): boolean {
    const password = this.$form.getValue('password')
    const hasPasswordChange =
      this.$isPasswordFieldUnlocked && (password?.length ?? 0) > 0
    return this.$form.hasChanges || hasPasswordChange
  }

  /**
   * Get changed fields as a record
   */
  @computed
  get changedFields(): Partial<FileShareFormState> {
    const changes = this.$form.changedFields
    const password = this.$form.getValue('password')

    if (this.$isPasswordFieldUnlocked && (password?.length ?? 0) > 0) {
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
      // In edit mode with password locked, use partial update endpoint
      if (
        this.$organizationId &&
        !this.$isPasswordFieldUnlocked &&
        this.parent.rowData
      ) {
        const organization = this.parent.rowData.find(
          org => org.id === this.$organizationId
        )
        const smbConnectionId =
          organization?.organizationEntity?.smbConnectionId

        if (smbConnectionId) {
          const smbPath = this.$form.getValue('smbPath')
          const username = this.$form.getValue('username')

          const response =
            await this.environment.restService.testConnectionWithPartialUpdate({
              connectionId: smbConnectionId,
              partialUpdate: {
                config: {
                  type: 'smb',
                  host: smbPath,
                  user: username
                  // password not provided - backend uses stored password
                }
              }
            })

          if (response.success) {
            this._setConnectionTestState(true, false, '')
            return true
          } else {
            this._setConnectionTestState(false, true, response.message || '')
            return false
          }
        }
      }

      // Test with current form values (create mode or password unlocked)
      const smbPath = this.$form.getValue('smbPath')
      const username = this.$form.getValue('username')
      const password = this.$form.getValue('password')

      const response = await this.environment.restService.postTestConnection({
        name: 'File Share Connection',
        type: 'smb',
        frequency: 'daily',
        config: {
          type: 'smb',
          host: smbPath,
          port: DEFAULT_SMB_PORT,
          user: username,
          password: btoa(password || ''),
          database: ''
        },
        error: null,
        last_processed_at: null
      })

      if (response.success) {
        this._setConnectionTestState(true, false, '')
        return true
      } else {
        this._setConnectionTestState(false, true, response.message || '')
        return false
      }
    } catch (error) {
      const errorMessage =
        (error as { message?: string })?.message ||
        'File share connection test failed'
      this._setConnectionTestState(false, true, errorMessage)
      this.logger.error('File share connection test failed', { error })
      return false
    } finally {
      this.tester.setIsLoading(false)
    }
  }

  /**
   * Save file share connection in edit mode.
   * Updates the SMB connection via the connection update endpoint.
   */
  async save(): Promise<ConnectionDomain.ConnectionUpdateResponse> {
    if (!this.$organizationId) {
      throw new Error('Organization ID not set')
    }

    if (!this.validateAll()) {
      throw new FormValidationError()
    }

    this._setSaverLoading(true)

    try {
      const organization = this.parent.rowData?.find(
        org => org.id === this.$organizationId
      )

      if (!organization) {
        throw new Error(`Organization ${this.$organizationId} not found`)
      }

      const smbConnectionId = organization.organizationEntity?.smbConnectionId

      if (!smbConnectionId) {
        throw new Error(
          `Organization ${this.$organizationId} has no SMB connection`
        )
      }

      const smbConnectionConfig =
        organization.organizationEntity?.smbConnectionConfig
      const connectionChanges = this.changedFields

      const configUpdate: {
        type: 'smb'
        host: string
        port: number
        user: string
        password?: string
      } = {
        type: 'smb' as const,
        host: connectionChanges.smbPath ?? smbConnectionConfig?.host ?? '',
        port: DEFAULT_SMB_PORT,
        user: connectionChanges.username ?? smbConnectionConfig?.user ?? ''
      }

      if (this.$isPasswordFieldUnlocked && connectionChanges.password) {
        configUpdate.password = btoa(connectionChanges.password)
      }

      const updateRequest: ConnectionDomain.ConnectionUpdateRequest = {
        name: 'File Share Connection',
        type: 'smb' as const,
        frequency:
          organization.frequency as ConnectionDomain.ConnectionFrequency,
        config: configUpdate
      }

      const response =
        await this.environment.restService.updateConnectionPartial(
          smbConnectionId,
          updateRequest
        )

      this._updateInitialStateAfterSave()
      await this.stores.organizationFilterStore.refetchOrganizations()

      this.logger.info('File share connection saved successfully', {
        organizationId: this.$organizationId,
        smbConnectionId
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
   * Initialize form from SMB connection config
   */
  @action
  initializeFromSmbConfig(
    organizationId: string,
    config: {
      host?: string
      user?: string
    }
  ): void {
    this.$organizationId = organizationId
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
    this.$form.resetTo({
      smbPath: config.host || '',
      username: config.user || '',
      password: ''
    })
    this.resetConnectionTest()
    this.$isInitialized = true
  }

  /**
   * Unlock the password field for editing
   */
  @action
  unlockPasswordField(): void {
    this.$isPasswordFieldUnlocked = true
    this.$form.setValue('password', '')
  }

  /**
   * Lock the password field and discard any password changes
   */
  @action
  lockPasswordField(): void {
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
    this.$form.setValue('password', '')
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
    this.$form.clear({
      smbPath: '',
      username: '',
      password: ''
    })
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
    this.$isInitialized = false
  }

  /**
   * Reset connection test state
   */
  @action
  resetConnectionTest(): void {
    this._setConnectionTestState(false, false, '')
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
   * Private Methods
   */

  @action
  private _setSaverLoading(loading: boolean): void {
    this.saver.setIsLoading(loading)
  }

  @action
  private _updateInitialStateAfterSave(): void {
    this.$form.updateInitialState()
    this.$form.setValue('password', '')
    this.$isPasswordFieldUnlocked = false
    this.$isPasswordVisible = false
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
  }
}
