import { action, computed, makeObservable, observable } from 'mobx'
import { getExceptionMessage } from '@/library-common-resources/errors/exceptions'
import type { ConnectionDomain } from '@/library-common-resources/validators/domains/Connection'
import type { OrganizationDomain } from '@/library-common-resources/validators/domains/Organization'
import type { ApiConnectionFormEntity } from '@/src/entities/ApiConnectionFormEntity'
import { FormValidationError } from '@/src/errors/FormValidationError'
import { BaseStore } from '@/src/stores/BaseStore'
import { type FieldLabelMap, FormStore } from '@/src/stores/FormStore'
import { LoaderStore } from '@/src/stores/LoaderStore'
import type { RootStore } from '@/src/stores/RootStore'
import { getApiConnectionName } from './apiConnectionName'
import { buildConnectionsUpdatePayloadForMissingConnection } from './buildConnectionsUpdatePayloadForMissingConnection'
import {
  buildConnectionTestErrorDetails,
  extractConnectionTestErrorDetails
} from './connectionTestErrorDetails'
import type { EhrConnectionStore } from './EhrConnectionStore'
import { SecretFieldController } from './SecretFieldController'
import { testConnectionWithPersistedConnection } from './testConnectionWithPersistedConnection'
import {
  type ApiConnectionFormField,
  ApiConnectionFormSchema,
  type ApiConnectionFormState
} from './UpsertApiConnectionFormStore.schema'

const API_FIELD_LABELS = {
  baseUrl: 'common.labels.baseUrl',
  clientId: 'common.labels.clientId',
  clientSecret: 'common.labels.clientSecret'
} satisfies FieldLabelMap<ApiConnectionFormField>

const TRANS_BASE =
  'routes.ehrConnection.2.createOrganization.steps.apiConnect' as const

/** API connection config for the full (create/test) path — auth is required. */
type ApiConfigFull = Extract<ConnectionDomain.ConnectionConfig, { type: 'api' }>

/**
 * API connection config for the partial-update (edit) path — auth is optional
 * so the backend preserves the stored client secret when the field is locked.
 */
type ApiConfigPartial = Extract<
  ConnectionDomain.ConnectionConfigUpdate,
  { type: 'api' }
>

/**
 * Test probe for Athena connections. Appended to the configured practice URL
 * (e.g. /v1/{practiceId}/ping). All APITestConfig fields are provided
 * explicitly so the object is structurally compatible with the domain type
 * without any unsafe cast.
 */
const ATHENA_TEST_PROBE: NonNullable<ApiConfigFull['test']> = {
  path: 'ping',
  method: 'GET',
  timeout_seconds: 10,
  expected_statuses: [200, 201, 202, 204]
}

/**
 * Athena's OAuth2 token endpoint always lives on the same host as the
 * configured practice base URL (preview vs production), at a fixed path.
 */
const ATHENA_TOKEN_PATH = '/oauth2/v1/token'

function deriveAthenaTokenUrl(baseUrl: string): string {
  return `${new URL(baseUrl).origin}${ATHENA_TOKEN_PATH}`
}

/**
 * Store for managing the Athena REST API connection form state.
 *
 * Handles baseUrl, clientId, and clientSecret fields (OAuth2 client credentials).
 * Mirrors UpsertDatabaseConnectionFormStore patterns: includes its own
 * loader/saver/tester LoaderStores, connection test lifecycle, and
 * clientSecret lock/unlock for edit mode (clientId, like username, is always
 * editable and never locked/masked).
 *
 * Supports both create-mode and edit-mode. In edit mode, initialized via
 * initializeFromEntity() with an ApiConnectionFormEntity constructed from
 * the persisted connection config.
 */
export class UpsertApiConnectionFormStore extends BaseStore {
  @observable private $form: FormStore<
    typeof ApiConnectionFormSchema.shape,
    ApiConnectionFormState,
    ApiConnectionFormField
  >

  @observable private $organizationId: string | null = null

  @observable private $isInitialized: boolean = false

  @observable private $connectionTestSuccess: boolean = false
  @observable private $connectionTestError: boolean = false
  @observable private $connectionTestErrorMessage: string = ''

  // Persisted backend error surfaced in the read-only section banner
  @observable private $persistedConnectionTestErrorMessage: string = ''

  // Client secret mirrors SQL password: locked after save in edit mode
  private readonly clientSecretField = new SecretFieldController()

  public readonly loader: LoaderStore
  public readonly saver: LoaderStore
  public readonly tester: LoaderStore

  private readonly parent: EhrConnectionStore

  constructor(rootStore: RootStore, parent: EhrConnectionStore) {
    super(rootStore, null)
    this.parent = parent

    this.$form = new FormStore<
      typeof ApiConnectionFormSchema.shape,
      ApiConnectionFormState,
      ApiConnectionFormField
    >(this.rootStore, {
      schema: ApiConnectionFormSchema,
      fieldLabels: API_FIELD_LABELS,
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
   * Returns the translation key for a field's label.
   */
  getFieldLabelKey(field: ApiConnectionFormField) {
    return this.fieldLabels[field]
  }

  /**
   * Returns the translated label for a field.
   */
  getFieldLabel(field: ApiConnectionFormField) {
    return this.t(this.getFieldLabelKey(field))
  }

  /**
   * Validates all form fields. clientId and clientSecret are conditionally
   * required rather than enforced by the zod schema — see isClientIdRequired /
   * isClientSecretRequired for the formulas.
   */
  validateAll(): boolean {
    let isValid = this.$form.validateAll()

    const clientId = this.$form.getValue('clientId')
    if (
      this.isClientIdRequired &&
      (!clientId || clientId.trim().length === 0)
    ) {
      this.$form.setCustomError(
        'clientId',
        this.t('common.errors.fieldRequired')
      )
      this.$form.focusFirstInvalidControl()
      isValid = false
    }

    const clientSecret = this.$form.getValue('clientSecret')
    if (
      this.isClientSecretRequired &&
      (!clientSecret || clientSecret.trim().length === 0)
    ) {
      this.$form.setCustomError(
        'clientSecret',
        this.t('common.errors.fieldRequired')
      )
      this.$form.focusFirstInvalidControl()
      isValid = false
    }

    return isValid
  }

  /**
   * Builds the API connection config from current form values.
   *
   * Produces an `oauth2_client_credentials` auth config with a standard
   * `Accept: application/json` header. The token endpoint is derived from the
   * base URL's origin, since Athena's OAuth2 token endpoint host always matches
   * the practice base URL's host (preview vs production) at a fixed path.
   * Uses `client_secret_basic` (Authorization header), Athena's expected
   * token endpoint auth method. The middleware owns and applies the canonical
   * Athena scope set before forwarding requests to the connection manager.
   * Includes a test probe targeting Athena's `/ping` endpoint (appended to the base URL path)
   * so the connection manager does not fall back to testing the bare root path, which Athena
   * returns 404 for.
   *
   * Pass the client secret to include full auth. When the secret is omitted
   * (edit mode with a locked field) and the persisted connection already holds
   * OAuth2 credentials, auth is still sent — minus client_secret — so clientId
   * and token_url edits take effect while the middleware merges the stored
   * secret back in. With no stored OAuth2 credentials (legacy bearer-auth
   * connection), auth is omitted entirely so the stored auth is left untouched.
   */
  getApiConfig(clientSecret: string): ApiConfigFull
  getApiConfig(clientSecret?: string): ApiConfigPartial
  getApiConfig(clientSecret?: string): ApiConfigPartial {
    const { baseUrl, clientId } = this.parsedValues
    const config: ApiConfigPartial = {
      type: 'api',
      url: baseUrl,
      headers: { Accept: 'application/json' },
      // Athena exposes a /ping endpoint relative to the practice path (e.g. /v1/{practiceId}/ping).
      // Without this, the connection manager tests the raw base URL root which returns 404.
      test: ATHENA_TEST_PROBE
    }
    if (clientSecret !== undefined) {
      config.auth = {
        type: 'oauth2_client_credentials',
        token_url: deriveAthenaTokenUrl(baseUrl),
        client_id: clientId,
        client_secret: clientSecret,
        token_endpoint_auth_method: 'client_secret_basic'
      }
    } else if (this.hasStoredClientSecret) {
      config.auth = {
        type: 'oauth2_client_credentials',
        token_url: deriveAthenaTokenUrl(baseUrl),
        client_id: clientId,
        token_endpoint_auth_method: 'client_secret_basic'
      }
    }
    return config
  }

  /**
   * Tests the API connection.
   *
   * In edit mode with an existing API connection: uses partial-update testing against the
   * persisted connection ID. When the client secret is locked, auth is sent without
   * client_secret (the middleware merges the stored secret back in before testing), so
   * clientId and baseUrl edits are exercised by the test. When it is unlocked, the full
   * oauth2_client_credentials auth object including the new secret is sent.
   *
   * In create mode or when the API connection is missing: always tests with full current values.
   */
  async testConnection(): Promise<boolean> {
    if (!this.validateAll()) {
      return false
    }

    this.tester.setIsLoading(true)
    this._setConnectionTestState(false, false, '')

    try {
      // In edit mode with an existing API connection, use the partial-update test path so
      // backend health/error state updates apply to the real connection record immediately.
      const partialTestResult = await testConnectionWithPersistedConnection({
        organizationId: this.$organizationId,
        rowData: this.parent.organizationRows,
        resolveConnectionId: organization =>
          organization.organizationEntity.apiConnectionId,
        buildConfig: () => {
          const { clientSecret } = this.parsedValues
          // When the client secret is unlocked, include the new auth; otherwise
          // getApiConfig() sends auth without client_secret (stored OAuth2
          // credentials) or no auth at all (legacy connection) so the backend
          // tests using the stored secret.
          return this.clientSecretField.isUnlocked && clientSecret
            ? this.getApiConfig(clientSecret)
            : this.getApiConfig()
        },
        testConnectionWithPartialUpdate: request =>
          this.environment.restService.testConnectionWithPartialUpdate(request)
      })

      if (partialTestResult) {
        if (partialTestResult.response.success) {
          this._setConnectionTestState(true, false, '')
          this.logger.info(
            'Athena API connection test successful (partial update)'
          )
          return true
        }

        this._setConnectionTestState(
          false,
          true,
          buildConnectionTestErrorDetails(partialTestResult.response)
        )
        this.logger.warn('Athena API connection test failed (partial update)', {
          message: partialTestResult.response.message,
          error: partialTestResult.response.error
        })
        return false
      }

      // Fallback: create mode or missing connection — test with full current values
      const { clientSecret } = this.parsedValues
      const apiConfig = this.getApiConfig(clientSecret)

      this.logger.info('Testing Athena API connection', {
        baseUrl: apiConfig.url
      })

      const response = await this.environment.restService.postTestConnection({
        name: this.apiConnectionName,
        type: 'api',
        frequency: 'daily',
        // Cast is safe: postTestConnection parses via Zod which fills in ZodDefault fields
        config: apiConfig
      })

      if (response.success) {
        this._setConnectionTestState(true, false, '')
        this.logger.info('Athena API connection test successful')
        return true
      }

      this._setConnectionTestState(
        false,
        true,
        buildConnectionTestErrorDetails(response)
      )
      this.logger.warn('Athena API connection test failed', {
        message: response.message,
        error: response.error
      })
      return false
    } catch (error) {
      this._setConnectionTestState(
        false,
        true,
        extractConnectionTestErrorDetails(error)
      )
      this.logger.error('Athena API connection test threw an error', { error })
      return false
    } finally {
      this.tester.setIsLoading(false)
      if (this.$organizationId) {
        this.stores.dataPollerStore
          .checkOrganizationStatus()
          .catch(refreshError => {
            this.logger.warn(
              'Failed to refresh organization status after API connection test',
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
   * Saves the API connection. Updates the existing connection via partial update when one
   * exists, or creates and attaches a new one via the organization update endpoint.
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

      const apiConnectionId = organization.organizationEntity.apiConnectionId

      let response:
        | ConnectionDomain.ConnectionUpdateResponse
        | OrganizationDomain.OrganizationUpdateResponse

      if (apiConnectionId) {
        // Existing API connection: partial update path. Only include the secret
        // when explicitly unlocked; a locked secret is preserved server-side while
        // auth (clientId/token_url) still updates — same as the SQL password pattern.
        const clientSecret =
          this.clientSecretField.isUnlocked && this.parsedValues.clientSecret
            ? this.parsedValues.clientSecret
            : undefined
        const configUpdate = this.getApiConfig(clientSecret)

        const updateRequest: ConnectionDomain.ConnectionUpdateRequest = {
          name: getApiConnectionName(
            organization.organizationEntity.ehrVendorId
          ),
          type: 'api' as const,
          frequency: organization.frequency,
          config: configUpdate
        }

        response = await this.environment.restService.updateConnectionPartial(
          apiConnectionId,
          updateRequest
        )
      } else {
        // Missing API connection: create and attach via organization update
        const targetConnection: ConnectionDomain.ConnectionUpdateData = {
          name: getApiConnectionName(
            organization.organizationEntity.ehrVendorId
          ),
          type: 'api',
          frequency: organization.frequency,
          config: this.getApiConfig(this.parsedValues.clientSecret)
        }

        const connections = buildConnectionsUpdatePayloadForMissingConnection({
          organizationData: organization.organizationEntity.toApiData(),
          targetType: 'api',
          targetConnection
        })

        response = await this.environment.restService.updateOrganization(
          this.$organizationId,
          { connections }
        )
      }

      this._updateInitialStateAfterSave()
      await this.stores.organizationsStore.refetchOrganizations()

      this.logger.info('API connection saved successfully', {
        organizationId: this.$organizationId,
        apiConnectionId: apiConnectionId ?? 'created-via-organization-update'
      })

      return response
    } catch (error) {
      this.logger.error('Failed to save API connection', {
        error,
        organizationId: this.$organizationId
      })
      throw error
    } finally {
      this._setSaverLoading(false)
    }
  }

  /**
   * Opens a dialog showing the connection error details, falling back to a
   * generic message when no specific error text is available.
   */
  showConnectionErrorDetails(): void {
    const details =
      this.connectionTestErrorMessage ||
      this.t('common.errors.errorTestingConnection')

    this.ui.showErrorInDialog(details, {
      title: this.t(`${TRANS_BASE}.failure.detailsModalTitle`),
      description: this.t(`${TRANS_BASE}.failure.detailsModalDescription`)
    })
  }

  /**
   * Computed Properties
   */

  @computed
  get form(): FormStore<
    typeof ApiConnectionFormSchema.shape,
    ApiConnectionFormState,
    ApiConnectionFormField
  > {
    return this.$form
  }

  @computed
  get organizationId(): string | null {
    return this.$organizationId
  }

  @computed
  get isInitialized(): boolean {
    return this.$isInitialized
  }

  @computed
  get connectionTestSuccess(): boolean {
    return this.$connectionTestSuccess
  }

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

  @computed
  get connectionTestErrorMessage(): string {
    if (this.$connectionTestError) {
      return this.$connectionTestErrorMessage
    }

    return this.$persistedConnectionTestErrorMessage
  }

  @computed
  get isTesting(): boolean {
    return this.tester.isLoading
  }

  @computed
  get isClientSecretFieldUnlocked(): boolean {
    return this.clientSecretField.isUnlocked
  }

  @computed
  get isClientSecretVisible(): boolean {
    return this.clientSecretField.isVisible
  }

  @computed
  get isEditMode(): boolean {
    return this.$organizationId !== null
  }

  /**
   * In create mode all fields lock after a successful test; edit mode keeps
   * them editable until save (same pattern as SQL connection).
   */
  @computed
  get areFieldsLocked(): boolean {
    return !this.isEditMode && this.$connectionTestSuccess
  }

  /**
   * Show lock/unlock toggle on the client secret only in edit mode (same as SQL password).
   * When the API connection is missing, there is no stored secret — skip the toggle.
   */
  @computed
  get showClientSecretLockToggle(): boolean {
    return this.isEditMode && !this.isConnectionMissing
  }

  /**
   * See the private isAuthDetailsRequired getter for the requiredness formula.
   */
  @computed
  get isClientSecretRequired(): boolean {
    return this.isAuthDetailsRequired
  }

  /**
   * clientId is additionally required whenever the persisted connection holds
   * OAuth2 credentials: auth (minus the locked secret) is always sent on
   * test/save for such connections, and the auth object needs a non-empty
   * client_id.
   */
  @computed
  get isClientIdRequired(): boolean {
    return this.isAuthDetailsRequired || this.hasStoredClientSecret
  }

  /**
   * Whether clientId differs from its persisted value. See
   * isAuthDetailsRequired for how this affects legacy connections.
   */
  @computed
  get hasClientIdChanged(): boolean {
    return 'clientId' in this.$form.changedFields
  }

  /**
   * Whether the persisted connection already holds OAuth2 credentials whose
   * client secret the middleware can preserve on partial update. When true,
   * edits to clientId/baseUrl can be tested and saved with the secret locked:
   * auth is sent without client_secret and the backend keeps the stored one
   * (same contract as the SQL/SMB password merge).
   */
  @computed
  get hasStoredClientSecret(): boolean {
    return (
      this.isEditMode &&
      !this.isConnectionMissing &&
      !!this.$form.getInitialValue('clientId')
    )
  }

  /**
   * Whether the current organization is missing an API connection record.
   * In this state, the client secret cannot be treated as "unchanged" because
   * there is no existing stored secret to preserve.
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

    return !organization.organizationEntity.apiConnectionId
  }

  @computed
  get isFormLoading(): boolean {
    return this.isEditMode
      ? this.loader.isLoading || !this.$isInitialized
      : false
  }

  @computed
  get hasChanges(): boolean {
    const clientSecret = this.$form.getValue('clientSecret')
    const hasClientSecretChange =
      this.clientSecretField.isUnlocked && (clientSecret?.length ?? 0) > 0
    return this.$form.hasChanges || hasClientSecretChange
  }

  /**
   * Actions
   */

  /**
   * Initialise the form from a pre-constructed ApiConnectionFormEntity.
   * This is the primary entry point used by EditOrganizationStore.
   */
  @action
  initializeFromEntity(
    organizationId: string,
    entity: ApiConnectionFormEntity
  ): void {
    this.$organizationId = organizationId
    this.clientSecretField.lockAndHide()
    this.$form.resetTo(entity.formValues)
    this.clearPersistedConnectionError()
    this.resetConnectionTest()
    this.$isInitialized = true
  }

  /**
   * Unlocks the client secret field for editing, clearing the masked placeholder value.
   */
  @action
  unlockClientSecretField(): void {
    this.clientSecretField.unlock()
    this.$form.setValue('clientSecret', '')
    this.logger.info('Client secret field unlocked for editing')
  }

  /**
   * Locks the client secret field again, discarding any typed replacement value.
   */
  @action
  lockClientSecretField(): void {
    this.clientSecretField.lockAndHide()
    this.$form.setValue('clientSecret', '')
    this.logger.info('Client secret field locked and changes discarded')
  }

  /**
   * Toggles plain-text visibility of the client secret value.
   */
  @action
  toggleClientSecretVisibility(): void {
    this.clientSecretField.toggleVisibility()
  }

  /**
   * Clears the session-level connection test state and re-locks the client secret field.
   */
  @action
  resetConnectionTest(): void {
    this._setConnectionTestState(false, false, '')
    this.tester.setIsLoading(false)
    this.clientSecretField.lockAndHide()
  }

  /**
   * Marks the connection test as successful (used when restoring a section's
   * pre-edit locked/success state).
   */
  @action
  markConnectionTestSuccess(): void {
    this._setConnectionTestState(true, false, '')
    this.tester.setIsLoading(false)
    this.clientSecretField.lockAndHide()
  }

  /**
   * Sets the session-level connection alert state directly (used by the
   * edit-drawer test-and-save flow).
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
   * Resets the form to its initial values and clears all test/error state.
   */
  @action
  reset(): void {
    this.$form.reset()
    this._setConnectionTestState(false, false, '')
    this.tester.setIsLoading(false)
    this.clientSecretField.lockAndHide()
    this.$persistedConnectionTestErrorMessage = ''
  }

  /**
   * Clears the form and all store state back to an uninitialized baseline.
   */
  @action
  clear(): void {
    this.$form.clear()
    this.$organizationId = null
    this.clientSecretField.lockAndHide()
    this.resetConnectionTest()
    this.$isInitialized = false
    this.$persistedConnectionTestErrorMessage = ''
  }

  /**
   * Clears the persisted backend connection error shown in the read-only banner.
   */
  @action
  clearPersistedConnectionError(): void {
    this.$persistedConnectionTestErrorMessage = ''
  }

  /**
   * Sets the persisted backend connection error shown in the read-only banner.
   */
  @action
  setPersistedConnectionError(errorMessage: string): void {
    this.$persistedConnectionTestErrorMessage = errorMessage
  }

  /**
   * Private Methods
   */

  private get fieldLabels() {
    return API_FIELD_LABELS
  }

  @computed
  private get parsedValues(): ApiConnectionFormState {
    return this.$form.getParsedValues()
  }

  /**
   * Connection record name for the vendor this form is editing/creating.
   * Edit mode resolves the vendor from the persisted organization; create mode
   * reads the vendor selected in the wizard's details step.
   */
  @computed
  private get apiConnectionName(): string {
    const ehrVendorId = this.$organizationId
      ? this.parent.getOrganizationById(this.$organizationId)
          ?.organizationEntity.ehrVendorId
      : this.parent.createOrganizationStore.detailsFormStore.form.getValue(
          'ehrVendorId'
        )

    return getApiConnectionName(ehrVendorId)
  }

  /**
   * The client secret is required whenever there is no stored secret the
   * middleware could preserve: create mode, a missing connection record, an
   * explicitly unlocked field, or a legacy (pre-OAuth2) connection being
   * migrated by typing a clientId for the first time. For a connection with
   * stored OAuth2 credentials, clientId/baseUrl edits do NOT require the
   * secret — auth is sent without client_secret and the middleware merges the
   * stored value back in (same behavior as the SQL/SMB password merge; see
   * hasStoredClientSecret).
   *
   * A legacy connection can otherwise sit with a blank clientId indefinitely,
   * letting the admin save unrelated field changes without being forced to
   * migrate credentials they don't have.
   */
  @computed
  private get isAuthDetailsRequired(): boolean {
    return (
      this.isConnectionMissing ||
      !this.isEditMode ||
      this.clientSecretField.isUnlocked ||
      (this.hasClientIdChanged && !this.hasStoredClientSecret)
    )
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
      this.$persistedConnectionTestErrorMessage = ''
      this.clientSecretField.hide()
    }
  }

  @action
  private _setSaverLoading(loading: boolean): void {
    this.saver.setIsLoading(loading)
  }

  /**
   * Updates initial state to match current values after a successful save.
   * clientSecret is cleared and the field is locked — same pattern as SQL password.
   */
  @action
  private _updateInitialStateAfterSave(): void {
    // Clear clientSecret first so applyTransforms() captures the empty value in the baseline
    this.$form.setValue('clientSecret', '')
    this.clientSecretField.lockAndHide()
    // Apply transforms so $form and $initialState both hold trimmed/normalized values
    this.$form.applyTransforms()
  }
}
