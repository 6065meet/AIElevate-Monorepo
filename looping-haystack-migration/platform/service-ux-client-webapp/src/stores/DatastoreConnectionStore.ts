import { action, computed, makeObservable, observable } from 'mobx'
import { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { ProductSetupQueryService } from '@/src/services/ProductSetupQueryService'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import { focusOnField } from '@/src/utils/focusFieldValidation'
import { BaseStore } from './BaseStore'
import type { RootStore } from './RootStore'

// Extract field schemas from the ProductSetupRequestSchema to ensure consistency
// This way if the schema changes, validation will automatically reflect those changes
const HostSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.host
const UsernameSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.username
const PasswordSchema =
  ProductSetupDomain.validators.ProductSetupRequestSchema.shape.password

export interface DatastoreConnectionState {
  host: string
  basicUser: string
  basicPass: string
  caCerts: string
  verifyCerts: boolean
  requestTimeout: number
}

/**
 * Interface for tracking field-specific validation errors
 */
export interface DatastoreFieldValidationErrors {
  host?: string
  basicUser?: string
  basicPass?: string
  caCerts?: string
}

/**
 * Extended ProductSetupResponse type using discriminated union
 * When ok is true, it's a successful response
 * When ok is false, it may include optional error details from HTTP responses
 */
export type ProductSetupResponse =
  | { ok: true }
  | {
      ok: false
      httpStatus?: number
      httpStatusText?: string
      serverResponse?: unknown
      originalError?: string
    }

/**
 * Manages datastore connection configuration and testing
 */
export class DatastoreConnectionStore extends BaseStore {
  @observable private $host: string = ''
  @observable private $isHostRequired: boolean = true
  @observable private $basicUser: string = ''
  @observable private $isBasicUserRequired: boolean = true
  @observable private $basicPass: string = ''
  @observable private $isBasicPassRequired: boolean = true
  @observable private $caCerts: string = ''
  @observable private $isCaCertsRequired: boolean = true
  @observable private $verifyCerts: boolean = true
  @observable private $requestTimeout: number = 30
  @observable private $isLoading: boolean = false
  @observable private $isTesting: boolean = false
  @observable private $isApplying: boolean = false
  @observable private $isReloading: boolean = false
  @observable private $isInitialized: boolean = false
  @observable private $isEditing: boolean = false
  @observable private $fieldErrors: DatastoreFieldValidationErrors = {}
  @observable private $showReconnectModal: boolean = false
  @observable private $showDatastoreUpdatedModal: boolean = false
  @observable private $originalHost: string = ''
  @observable
  private $testResult: ProductSetupResponse | null = null
  @observable private $bootstrapCompleteProcessed: boolean = false

  // Promise resolver for the reconnect modal confirmation
  private _reconnectModalResolver: ((confirmed: boolean) => void) | null = null
  @observable
  private $connectionStatus: ProductSetupDomain.ProductSetupStatusResponse | null =
    null
  @observable
  private $connectionConfig: ProductSetupDomain.ProductSetupConfigResponse | null =
    null

  private readonly productSetupQueryService: ProductSetupQueryService

  /**
   * Constructs a new DatastoreConnectionStore instance
   */
  constructor(rootStore: RootStore) {
    super(rootStore, null)

    // Initialize the ProductSetupQueryService with dependencies from rootStore
    this.productSetupQueryService = new ProductSetupQueryService(
      rootStore.environment.productSetupRestService,
      rootStore.environment.queryClient,
      rootStore.environment.logger
    )

    // CA Certs are only required in PROD so we can test in dev without certs
    this.$isCaCertsRequired = this.environment.config.PROD

    makeObservable(this)
  }

  /**
   * Public Methods
   */

  async handleBootstrapComplete(
    status: ProductSetupDomain.ProductSetupStatusResponse,
    isOnboarding: boolean = false
  ): Promise<void> {
    // Prevent duplicate processing of bootstrap completion

    if (
      this.$bootstrapCompleteProcessed &&
      (status.bootstrap_status === 'complete' ||
        status.bootstrap_status === 'error')
    ) {
      return
    }
    // Mark as processed to prevent duplicate calls
    if (
      status.bootstrap_status === 'complete' ||
      status.bootstrap_status === 'error'
    ) {
      this.setBootstrapCompleteProcessed(true)
      // Clear previous test result so it is obvious when the new test comes back that it is new
      this.setTestResult(null)
      // Reset editing state when starting a new test
      this.setIsEditing(false)
    }
    if (status.bootstrap_status !== 'complete') {
      this.logger.info(
        'Bootstrap status is not complete, skipping post-bootstrap handling...',
        {
          bootstrap_status: status.bootstrap_status
        }
      )
      this.setConnectionStatus(status)
      // Load config only (avoid fetching status again which might overwrite our complete status)
      await this.loadConnectionConfigOnly()
      return
    }
    // If we're on the onboarding route and have a navigation callback, advance to next step
    if (isOnboarding) {
      this.logger.info(
        'Onboarding flow detected after bootstrap completion, navigating to next step...'
      )
      this._navigateToNextOnboardingStep()
      return
    }
    // Check if all SaaS steps are complete, if not redirect to onboarding
    const stepsData =
      await this.environment.onboardingRestService.getOnboardingSteps()
    if (
      !stepsData ||
      !stepsData.completed ||
      !stepsData.steps.every(step => step.completed)
    ) {
      this.logger.info(
        'Incomplete onboarding steps detected after bootstrap completion, navigating to onboarding...'
      )
      this._navigateToOnboarding()
      return
    }

    // Set the completed status first
    this.setConnectionStatus(status)
    // Load config only (avoid fetching status again which might overwrite our complete status)
    await this.loadConnectionConfigOnly()

    // Show the datastore updated modal for non-onboarding flow
    this.setShowDatastoreUpdatedModal(true)
  } /**
   * Loads datastore connection configuration and status from the server
   */
  async loadConnectionData(): Promise<void> {
    if (this.$isLoading) {
      return
    }

    try {
      this.setIsLoading(true)
      // Use the shared cached method from ProductSetupQueryService to get config
      const configResponse =
        await this.productSetupQueryService.fetchProductSetupConfig()
      if (configResponse) {
        this.setConnectionConfig(configResponse)
        this.markAsInitialized()
      }

      // Also load status for additional information (like bootstrap status)
      const statusResponse =
        await this.productSetupQueryService.fetchProductSetupStatus()
      if (statusResponse) {
        this.setConnectionStatus(statusResponse)
      }
    } catch (error) {
      console.error('Failed to load datastore connection configuration:', error)
    } finally {
      setTimeout(() => {
        this.setIsLoading(false)
      }, 100) // Slight delay to avoid flicker
    }
  }

  /**
   * Loads only the datastore connection configuration (not status) from the server
   * Used when we already have the correct status and don't want to overwrite it
   */
  async loadConnectionConfigOnly(): Promise<void> {
    if (this.$isLoading) {
      return
    }

    try {
      this.setIsLoading(true)
      // Use the shared cached method from ProductSetupQueryService to get config
      const configResponse =
        await this.productSetupQueryService.fetchProductSetupConfig()
      if (configResponse) {
        this.setConnectionConfig(configResponse)
        this.markAsInitialized()
      }
    } catch (error) {
      console.error('Failed to load datastore connection configuration:', error)
    } finally {
      setTimeout(() => {
        this.setIsLoading(false)
      }, 100) // Slight delay to avoid flicker
    }
  }

  /**
   * Check the product setup status - used for polling during bootstrap
   *
   * This method is called by the bootstrap modal's polling mechanism every 2 seconds
   * to monitor when the bootstrap process completes. Returns null on error to allow
   * the polling to continue gracefully.
   */
  async checkProductSetupStatus(): Promise<ProductSetupDomain.ProductSetupStatusResponse | null> {
    try {
      // Use the polling-specific cached method from ProductSetupQueryService with 2-second staleTime
      const result =
        await this.productSetupQueryService.fetchProductSetupStatusForPolling()

      // Update connection status to keep bootstrap state in sync
      if (result) {
        this.setConnectionStatus(result)
      }

      return result
    } catch (error) {
      console.error('Failed to check product setup status', { error })
      return null
    }
  }

  /**
   * Tests the datastore connection with current configuration
   */
  @action
  async testConnection(): Promise<boolean> {
    if (!this.validate()) {
      this._focusFirstInvalidField()
      return false
    }

    try {
      this.setIsTesting(true)
      // Clear previous test result so it is obvious when the new test comes back that it is new
      this.setTestResult(null)
      // Reset editing state when starting a new test
      this.setIsEditing(false)
      const config = this.toConfigObject()
      const response =
        await this.environment.productSetupRestService.configTest(config)
      this.setTestResult(response)
      return response.ok
    } catch (error: unknown) {
      console.error('Failed to test datastore connection:', error)

      // Extract error information from HTTP response for display in UI
      const errorDetails: ProductSetupResponse = { ok: false }

      if (
        error &&
        typeof error === 'object' &&
        'response' in error &&
        error.response &&
        typeof error.response === 'object'
      ) {
        // HTTP error with response - extract status code and error details
        const response = error.response as {
          status?: number
          statusText?: string
          data?: unknown
        }
        errorDetails.httpStatus = response.status
        errorDetails.httpStatusText = response.statusText
        errorDetails.serverResponse = response.data
        if ('message' in error && typeof error.message === 'string') {
          errorDetails.originalError = error.message
        }
      } else if (
        error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
      ) {
        // Network error or other error with message
        errorDetails.originalError = error.message
      }

      this.setTestResult(errorDetails)
      return false
    } finally {
      setTimeout(() => {
        this.setIsTesting(false)
      }, 100) // Slight delay to avoid flicker
    }
  }

  /**
   * Converts store data to configuration object
   * Trims host, username, and certificate fields (password is sent as-is)
   */
  toConfigObject(): ProductSetupDomain.ProductSetupRequest {
    return {
      host: this.host.trim(),
      username: this.basicUser.trim(),
      password: this.basicPass,
      certificate: this.caCerts.trim()
    }
  }

  /**
   * Validates current configuration
   */
  validate(): boolean {
    let isValid = true
    this.clearFieldErrors()

    // Validate host using Zod schema
    if (this.isHostRequired) {
      const hostValidation = HostSchema.safeParse(this.host.trim())
      if (!hostValidation.success) {
        const zodError = hostValidation.error.issues[0]
        // Check error code instead of message string for more robust validation
        // Zod uses 'too_small' for min() validations and 'custom' for refine() validations
        const errorKey =
          zodError.code === 'too_small'
            ? 'routes.config.datastoreConnection.validation.host.required'
            : 'routes.config.datastoreConnection.validation.host.invalid'
        this.setFieldError('host', this.t(errorKey))
        isValid = false
      }
    }

    // Validate basic user using Zod schema
    if (this.isBasicUserRequired) {
      const usernameValidation = UsernameSchema.safeParse(this.basicUser.trim())
      if (!usernameValidation.success) {
        const zodError = usernameValidation.error.issues[0]
        // Check error code: 'too_small' for min(), 'invalid_string' for regex()
        const errorKey =
          zodError.code === 'too_small'
            ? 'routes.config.datastoreConnection.validation.basicUser.required'
            : 'routes.config.datastoreConnection.validation.basicUser.invalid'
        this.setFieldError('basicUser', this.t(errorKey))
        isValid = false
      }
    }

    // Validate basic password using Zod schema
    if (this.isBasicPassRequired) {
      const isEmpty = this.basicPass.trim().length === 0
      const passwordValidation = PasswordSchema.safeParse(this.basicPass.trim())
      if (!passwordValidation.success) {
        const errorKey = isEmpty
          ? 'routes.config.datastoreConnection.validation.basicPass.required'
          : 'routes.config.datastoreConnection.validation.basicPass.invalid'
        this.setFieldError('basicPass', this.t(errorKey))
        isValid = false
      }
    }

    // Validate CA certificate (Only in PROD to allow Dev testing without certificate)
    if (this.isCaCertsRequired && !this.caCerts.trim()) {
      this.setFieldError(
        'caCerts',
        this.t('routes.config.datastoreConnection.validation.caCerts.required')
      )
      isValid = false
    }

    return isValid
  }

  /**
   * Handles onboarding step validation
   */
  handleOnboardingValidation =
    async (): Promise<OnboardingStepValidationResult> => {
      // Skip validation if success alert is showing
      if (this.showSuccessAlert) {
        return { isValid: true }
      }

      // Let's help the user out by checking for field validation errors, even though we will not validate if showSuccessAlert is false
      const hasFieldValidationErrors = this.validate()

      if (!hasFieldValidationErrors) {
        this._focusFirstInvalidField()
      }
      // validation is false still because showSuccessAlert is not true - we need the user to test and get a success result
      const errorMessage = this.t(
        'routes.onboarding.steps.datastore_connection.validation.required'
      )
      return {
        isValid: false,
        errorMessage
      }
    }

  /**
   * Handles save button click when NOT onboarding
   */
  handleSave = async (): Promise<boolean> => {
    const success = await this._applyConfiguration()
    if (success) this._reloadProductSetupData()
    return success
  }

  /**
   * Handles onboarding step save (happens after validation, but it still calls validate again to be safe)
   */
  handleOnboardingSave = async (): Promise<boolean> => {
    this.logger.info('🔧 DatastoreConnectionStore.handleOnboardingSave called')

    if (!this.validate()) {
      this.logger.error('❌ DatastoreConnectionStore validation failed')
      this._focusFirstInvalidField()
      return false
    }

    this.logger.info(
      '✅ DatastoreConnectionStore validation passed, calling applyConfiguration...'
    )
    this.stores.onboardingStore.setSuppressLoadingAnimation(true)

    const success = await this._applyConfiguration()
    this.logger.info(
      '🔧 DatastoreConnectionStore._applyConfiguration returned:',
      success
    )
    if (success) await this._reloadProductSetupData()
    this.stores.onboardingStore.setSuppressLoadingAnimation(false)
    return success
  }

  /**
   * Checks if there are unsaved changes for onboarding step
   *
   * This method controls whether the OnboardingStepPager will attempt to save
   * this page does not have an unsaved changes prompt if the user tries to navigate away
   */
  hasUnsavedChangesForStep = (): boolean => {
    return true
  }

  /**
   * Updates the host value
   */
  @action
  updateHost(value: string): void {
    this.setHost(value)
    this.clearFieldError('host')
  }

  /**
   * Handler methods for form component integration
   */

  /**
   * Handler for domain/IP address changes
   */
  handleHostChange = (value: string): void => {
    this._clearOnboardingValidationError()
    this.updateHost(value)
  }

  /**
   * Handler for username changes
   */
  handleBasicUserChange = (value: string): void => {
    this._clearOnboardingValidationError()
    this.setBasicUser(value)
    this.clearFieldError('basicUser')
  }

  /**
   * Handler for password changes
   */
  handleBasicPassChange = (value: string): void => {
    this._clearOnboardingValidationError()
    this.setBasicPass(value)
    this.clearFieldError('basicPass')
  }

  /**
   * Handler for certificate changes
   */
  handleCaCertsChange = (value: string): void => {
    this._clearOnboardingValidationError()
    this.setCaCerts(value)
    this.clearFieldError('caCerts')
  }

  /**
   * Handler for test connection button
   */
  handleTestConnection = async (): Promise<void> => {
    this._clearOnboardingValidationError()
    await this.testConnection()
  }

  /**
   * Handler for reconnect modal confirmation
   */
  handleReconnectConfirm = async (): Promise<void> => {
    // Resolve the pending promise with confirmation BEFORE hiding the modal
    if (this._reconnectModalResolver) {
      this._reconnectModalResolver(true)
      this.setReconnectModalResolver(null)
    }

    this.setShowReconnectModal(false)
  }

  /**
   * Handler for reconnect modal cancellation
   */
  handleReconnectCancel = (): void => {
    // Resolve the pending promise with cancellation BEFORE hiding the modal
    if (this._reconnectModalResolver) {
      this._reconnectModalResolver(false)
      this.setReconnectModalResolver(null)
    }

    this.setShowReconnectModal(false)
  }

  /**
   * Handler for datastore updated modal confirmation (Go to root page)
   */
  handleDatastoreUpdatedConfirm = async () => {
    this.setShowDatastoreUpdatedModal(false)

    // revoke the magic link session
    await this.stores.onboardingStore.revokeMagicLink()
    // disable auto-login
    this.stores.userStore.setIsAutoLoginDisabled(true)
    // log this user out
    await this.stores.userStore.logout()
    // Navigate to home page
    this._navigateToHomePage()
  }

  /**
   * Handler for edit button clicks
   */
  handleEdit = (): void => {
    this.enableEditing()
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the host value
   */
  @computed
  get host(): string {
    return this.$host
  }

  /**
   * Gets the basic username
   */
  @computed
  get basicUser(): string {
    return this.$basicUser
  }

  /**
   * Determines if the basic user field is required
   */
  @computed
  get isBasicUserRequired(): boolean {
    return this.$isBasicUserRequired
  }

  /**
   * Gets the basic password
   */
  @computed
  get basicPass(): string {
    return this.$basicPass
  }

  /**
   * Determines if the basic password field is required
   */
  @computed
  get isBasicPassRequired(): boolean {
    return this.$isBasicPassRequired
  }

  /**
   * Gets the CA certificates
   */
  @computed
  get caCerts(): string {
    return this.$caCerts
  }

  /**
   * Determines if the CA certificates field is required
   */
  @computed
  get isCaCertsRequired(): boolean {
    return this.$isCaCertsRequired
  }

  /**
   * Gets the verify certificates flag
   */
  @computed
  get verifyCerts(): boolean {
    return this.$verifyCerts
  }

  /**
   * Gets the request timeout
   */
  @computed
  get requestTimeout(): number {
    return this.$requestTimeout
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }

  /**
   * Gets the testing state
   */
  @computed
  get isTesting(): boolean {
    return this.$isTesting
  }

  /**
   * Gets the applying state
   */
  @computed
  get isApplying(): boolean {
    return this.$isApplying
  }
  /**
   * Gets the reloading state
   */
  @computed
  get isReloading(): boolean {
    return this.$isReloading
  }

  /**
   * Gets whether the store is initialized
   */
  @computed
  get isInitialized(): boolean {
    return this.$isInitialized
  }

  /**
   * Gets the field validation errors
   */
  @computed
  get fieldErrors(): DatastoreFieldValidationErrors {
    return this.$fieldErrors
  }

  /**
   * Gets the public IP address (if available)
   */
  @computed
  get egressIp(): string | undefined {
    return this.$connectionStatus?.egress_ip ?? undefined
  }

  /**
   * Gets the test result
   */
  @computed
  get testResult(): ProductSetupResponse | null {
    return this.$testResult
  }

  /**
   * Gets the connection status
   */
  @computed
  get connectionStatus(): ProductSetupDomain.ProductSetupStatusResponse | null {
    return this.$connectionStatus
  }

  /**
   * Gets the connection configuration
   */
  @computed
  get connectionConfig(): ProductSetupDomain.ProductSetupConfigResponse | null {
    return this.$connectionConfig
  }

  /**
   * Checks if the configuration is valid
   */
  @computed
  get isValid(): boolean {
    return Object.keys(this.fieldErrors).length === 0
  }

  /**
   * Checks if any async operation is in progress
   */
  @computed
  get isBusy(): boolean {
    return (
      this.isLoading || this.isTesting || this.isApplying || this.isReloading
    )
  }

  /**
   * Determines if the save button should be disabled
   */
  @computed
  get isSaveButtonDisabled(): boolean {
    return (
      !this.isInitialized || !this.hasUnsavedChangesForStep() || this.isBusy
    )
  }

  /**
   * Checks if the domain field is invalid
   */
  @computed
  get isHostInvalid(): boolean {
    return !!this.fieldErrors.host
  }

  /**
   * Gets the host error message
   */
  @computed
  get hostErrorMessage(): string | undefined {
    return this.fieldErrors.host
  }

  /**
   * Determines if the domain/host field is required
   */
  @computed
  get isHostRequired(): boolean {
    return this.$isHostRequired
  }

  /**
   * Determines if the success alert should be shown
   */
  @computed
  get showSuccessAlert(): boolean {
    return this.testResult ? this.testResult.ok : false
  }

  /**
   * Determines if the error alert should be shown
   */
  @computed
  get showErrorAlert(): boolean {
    return this.testResult ? !this.testResult.ok : false
  }
  /**
   * Determines if the error alert should be shown
   */
  @computed
  get bootstrapStatus() {
    return this.connectionStatus?.bootstrap_status
  }

  /**
   * Determines if the error alert should be shown
   */
  @computed
  get showBootstrapErrorAlert(): boolean {
    return this.bootstrapStatus === 'error'
  }

  /**
   * Determines if the error alert should be shown
   */
  @computed
  get bootstrapError(): string | null | undefined {
    return this.connectionStatus?.bootstrap_error
  }

  /**
   * Determines if the version requirements alert should be shown
   * Shows when there are no success or error alerts currently showing
   */
  @computed
  get showVersionRequirementsAlert(): boolean {
    return !(this.showSuccessAlert || this.showErrorAlert)
  }

  /**
   * Gets the editing state
   */
  @computed
  get isEditing(): boolean {
    return this.$isEditing
  }

  /**
   * Determines if the form should be disabled
   * Form is disabled when success alert is showing and not in editing mode
   */
  @computed
  get isFormDisabled(): boolean {
    return this.isTesting || (this.showSuccessAlert && !this.isEditing)
  }

  /**
   * Checks if any form fields have been filled out
   */
  @computed
  get hasAnyFieldsFilledOut(): boolean {
    return !!(
      this.host.trim() ||
      this.basicUser.trim() ||
      this.basicPass.trim() ||
      this.caCerts.trim()
    )
  }

  /**
   * Gets the reconnect modal visibility state
   */
  @computed
  get showReconnectModal(): boolean {
    return this.$showReconnectModal
  }

  /**
   * Gets the datastore updated modal visibility state
   */
  @computed
  get showDatastoreUpdatedModal(): boolean {
    return this.$showDatastoreUpdatedModal
  }

  /**
   * Gets the original host value
   */
  @computed
  get originalHost(): string {
    return this.$originalHost
  }
  /**
   * Determines if the reconnect modal should be shown
   * Shows when there was a previous host
   */
  @computed
  get hasConfig(): boolean {
    return this.connectionStatus?.has_config === true
  }

  /**
   * Determines if the reconnect modal should be shown
   * Shows when there was a previous host
   */
  @computed
  get shouldShowReconnectModal(): boolean {
    return (
      !this.showBootstrapDialog &&
      this.hasConfig &&
      this.$originalHost.trim() !== ''
    )
  }

  /**
   * Returns true if system is busy bootstrapping
   */
  @computed
  get isBusyBootstrapping(): boolean {
    return this.$connectionStatus?.bootstrap_status === 'in_progress'
  }

  /**
   * Returns true if the bootstrap dialog should be shown
   */
  @computed
  get showBootstrapDialog(): boolean {
    // Show bootstrap dialog when datastore is bootstrapping or if we are still applying the config or reloading
    return this.isBusyBootstrapping || this.isApplying || this.isReloading
  }

  /**
   * Actions
   */

  /**
   * Sets the host value
   */
  @action
  setHost(host: string): void {
    this.$host = host
  }

  /**
   * Sets the basic username
   */
  @action
  setBasicUser(basicUser: string): void {
    this.$basicUser = basicUser
    this.clearFieldError('basicUser')
  }

  /**
   * Sets the basic password
   */
  @action
  setBasicPass(basicPass: string): void {
    this.$basicPass = basicPass
    this.clearFieldError('basicPass')
  }

  /**
   * Sets the CA certificates
   */
  @action
  setCaCerts(caCerts: string): void {
    this.$caCerts = caCerts
    this.clearFieldError('caCerts')
  }

  /**
   * Sets the verify certificates flag
   */
  @action
  setVerifyCerts(verifyCerts: boolean): void {
    this.$verifyCerts = verifyCerts
  }

  /**
   * Sets the request timeout
   */
  @action
  setRequestTimeout(requestTimeout: number): void {
    this.$requestTimeout = requestTimeout
  }

  /**
   * Sets the reconnect modal visibility state
   */
  @action
  setShowReconnectModal(show: boolean): void {
    this.$showReconnectModal = show

    // Only auto-reject if modal is being hidden and there's still a pending resolver
    // (This handles cases like ESC key or clicking outside modal, but not explicit confirm/cancel)
    // The explicit handlers will resolve the promise before calling this method
    if (!show && this._reconnectModalResolver) {
      this._reconnectModalResolver(false)
      this._reconnectModalResolver = null
    }
  }

  /**
   * Sets the datastore updated modal visibility state
   */
  @action
  setShowDatastoreUpdatedModal(show: boolean): void {
    this.$showDatastoreUpdatedModal = show
  }

  /**
   * Sets the original host value
   */
  @action
  setOriginalHost(host: string): void {
    this.$originalHost = host
  }

  /**
   * Sets the loading state
   */
  @action
  setIsLoading(isLoading: boolean): void {
    this.$isLoading = isLoading
  }

  /**
   * Sets the testing state
   */
  @action
  setIsTesting(isTesting: boolean): void {
    this.$isTesting = isTesting
  }

  /**
   * Sets the applying state
   */
  @action
  setIsApplying(isApplying: boolean): void {
    this.$isApplying = isApplying
  }

  /**
   * Sets the reloading state
   */
  @action
  setIsReloading(isReloading: boolean): void {
    this.$isReloading = isReloading
  }

  /**
   * Marks store as initialized
   */
  @action
  markAsInitialized(): void {
    this.$isInitialized = true
  }

  /**
   * Sets a field-specific validation error
   */
  @action
  setFieldError(
    field: keyof DatastoreFieldValidationErrors,
    error: string
  ): void {
    this.$fieldErrors = { ...this.$fieldErrors, [field]: error }
  }

  /**
   * Clears all field validation errors
   */
  @action
  clearFieldErrors(): void {
    this.$fieldErrors = {}
  }

  /**
   * Clears a specific field validation error
   */
  @action
  clearFieldError(field: keyof DatastoreFieldValidationErrors): void {
    const { [field]: _, ...rest } = this.$fieldErrors
    this.$fieldErrors = rest
  }

  /**
   * Sets the test result
   */
  @action
  setTestResult(testResult: ProductSetupResponse | null): void {
    this.$testResult = testResult
  }

  /**
   * Sets the bootstrap complete processed flag
   */
  @action
  private setBootstrapCompleteProcessed(value: boolean): void {
    this.$bootstrapCompleteProcessed = value
  }

  /**
   * Sets the editing state
   */
  @action
  private setIsEditing(value: boolean): void {
    this.$isEditing = value
  }

  /**
   * Sets the reconnect modal resolver
   */
  @action
  private setReconnectModalResolver(
    resolver: ((confirmed: boolean) => void) | null
  ): void {
    this._reconnectModalResolver = resolver
  }

  /**
   * Sets the connection status
   */
  @action
  setConnectionStatus(
    connectionStatus: ProductSetupDomain.ProductSetupStatusResponse | null
  ): void {
    this.$connectionStatus = connectionStatus

    // Reset bootstrap completion flag when bootstrap starts or changes status
    if (connectionStatus?.bootstrap_status === 'in_progress') {
      this.setBootstrapCompleteProcessed(false)
    }
  }

  /**
   * Sets the connection configuration and populates form fields
   * All fields are reset either from config data or to default/blank values
   */
  @action
  setConnectionConfig(
    connectionConfig: ProductSetupDomain.ProductSetupConfigResponse | null
  ): void {
    this.$connectionConfig = connectionConfig

    // Reset all fields from config data or to defaults/blanks
    this.$host = connectionConfig?.config?.hosts?.[0] || ''
    this.$originalHost = this.$host // Store the original host for comparison
    this.$basicUser = connectionConfig?.config?.basic_user || ''
    this.$basicPass = '' // Always reset password for security
    this.$caCerts = '' // Always reset certificate for security (ca_certs is just a file reference)
    this.$verifyCerts = connectionConfig?.config?.verify_certs ?? true
    this.$requestTimeout = connectionConfig?.config?.request_timeout ?? 30
  }

  /**
   * Enables editing mode and clears test results to return to pre-test state
   */
  @action
  enableEditing(): void {
    this.$isEditing = true
    this.$testResult = null
    // Focus on the host input field when entering edit mode (deferred to allow DOM update)
    setTimeout(() => {
      focusOnField({ type: 'datastore', index: 0, field: 'host' })
    }, 100)
  }

  /**
   * Resets editing mode and clears test results on component mount
   */
  @action
  resetEditingState(): void {
    this.$isEditing = false
    this.$testResult = null
  }

  /**
   * Computed Properties
   */

  /**
   * Returns the first invalid field for focus management
   * Returns an object with type, index, and field name
   */
  @computed
  get firstInvalidField(): {
    type: 'datastore'
    index: number
    field: 'host' | 'basicUser' | 'basicPass' | 'caCerts'
  } | null {
    // Check each field for validation errors in order
    if (this.$fieldErrors.host) {
      return { type: 'datastore', index: 0, field: 'host' }
    }
    if (this.$fieldErrors.basicUser) {
      return { type: 'datastore', index: 0, field: 'basicUser' }
    }
    if (this.$fieldErrors.basicPass) {
      return { type: 'datastore', index: 0, field: 'basicPass' }
    }
    if (this.$fieldErrors.caCerts) {
      return { type: 'datastore', index: 0, field: 'caCerts' }
    }

    return null
  }

  /**
   * Private Methods
   */

  /**
   * Focuses the first invalid field using the global helper
   */
  private _focusFirstInvalidField(): void {
    const firstInvalid = this.firstInvalidField
    if (!firstInvalid) return

    focusOnField(firstInvalid)
  }

  /**
   * Creates a Promise that waits for the user to confirm or cancel the reconnect modal
   */
  private async _waitForReconnectConfirmation(): Promise<boolean> {
    return await new Promise(resolve => {
      this._reconnectModalResolver = resolve
    })
  }
  /**
   * Navigates to a URL directly, setting loading state appropriately beforehand
   * @param url
   */
  private _navigateToUrlDirectly = (url: string): void => {
    if (this.rootStore.siteMode === 'onboarding') {
      this.stores.onboardingStore.setIsLoading(true)
    } else {
      this.setIsLoading(true)
    }
    window.location.href = url
  }
  /**
   * Navigates directly to the home page
   */
  private _navigateToHomePage = (): void => {
    this.logger.info('_navigateToHomePage called')
    this._navigateToUrlDirectly('/')
  }

  /**
   * Navigates directly to the onboarding route
   */
  private _navigateToOnboarding = (): void => {
    this.logger.info('_navigateToOnboarding called')
    this._navigateToUrlDirectly(ROUTES.ONBOARDING)
  }

  /**
   * Navigates directly to the next onboarding step after successful configuration apply
   */
  private _navigateToNextOnboardingStep = (): void => {
    this.logger.info('_navigateToNextOnboardingStep called')
    // get the step that should appear after this one
    // navigate to the next step in /onboarding directly
    // if bootstrap is required, it will automatically start and return to datastore_connection
    // step while showing this bootstrap modal
    const nextStep = this.stores.onboardingStore.getNextStep(
      'datastore_connection'
    )
    this._navigateToUrlDirectly(
      nextStep?.step
        ? `${ROUTES.ONBOARDING}?step=${nextStep.step}`
        : ROUTES.ONBOARDING
    )
  }

  /**
   * Applies the datastore connection configuration
   */
  async _applyConfiguration(): Promise<boolean> {
    this.logger.info('🔧 DatastoreConnectionStore.applyConfiguration called')

    if (!this.validate()) {
      this.logger.error(
        '❌ DatastoreConnectionStore.applyConfiguration validation failed'
      )
      this._focusFirstInvalidField()
      return false
    }

    this.logger.info(
      '✅ DatastoreConnectionStore.applyConfiguration validation passed'
    )
    this.logger.info(
      '🔍 Checking if should show reconnect modal:',
      this.shouldShowReconnectModal
    )

    // Check if host has changed from the original configuration
    if (!this.shouldShowReconnectModal) {
      this.logger.info(
        '🚀 No host change, proceeding directly with configuration'
      )
      return await this._performApplyConfiguration()
    }

    this.logger.info('🔄 Host changed, showing reconnect modal...')
    this.setShowReconnectModal(true)

    // Wait for user confirmation via the modal
    this.logger.info('⏳ Waiting for reconnect confirmation...')
    const confirmed = await this._waitForReconnectConfirmation()
    this.logger.info('📝 Reconnect confirmation result:', confirmed)

    if (!confirmed) {
      this.logger.info('❌ User cancelled reconnect, returning false')
      return false
    }

    // User confirmed, proceed with the configuration
    this.logger.info(
      '✅ User confirmed reconnect, proceeding with configuration'
    )
    return await this._performApplyConfiguration()
  }

  private _reloadProductSetupData = async (): Promise<void> => {
    this.setIsReloading(true)
    try {
      this.logger.info('🔄 Reloading product setup data...')

      // Invalidate product setup caches since configuration has changed
      this.logger.info('🔄 Invalidating product setup caches...')
      await this.productSetupQueryService.invalidateAllProductSetup()
      this.logger.info('✅ Product setup caches invalidated')

      // After successful apply, refresh the onboarding steps to detect busy bootstrapping state
      // This will trigger the bootstrap modal and polling mechanism
      this.logger.info('🔄 Loading onboarding steps...')
      await this.stores.onboardingStore.loadOnboardingSteps()
      this.logger.info('✅ Onboarding steps loaded')

      // Update the original host to the new value after successful apply
      this.logger.info('🔄 Updating original host...')
      this.setOriginalHost(this.host)
      this.logger.info('✅ Original host updated')

      // Reload connection data to reflect any changes
      this.logger.info('🔄 Reloading connection data...')
      await this.loadConnectionData()
      this.logger.info('✅ Connection data reloaded')

      // After reload completes, determine next action based on onboarding status
      this.logger.info('🔍 Checking onboarding completion status...')
      const stepsData =
        await this.environment.onboardingRestService.getOnboardingSteps()

      if (
        !stepsData ||
        !stepsData.completed ||
        !stepsData.steps.every(step => step.completed)
      ) {
        this.logger.info(
          '🔄 Incomplete onboarding steps detected after reconnection, navigating to onboarding...'
        )
        this._navigateToOnboarding()
        return
      }

      // All steps complete, show the datastore updated modal
      this.logger.info('✅ All steps complete, showing datastore updated modal')
      this.setShowDatastoreUpdatedModal(true)
    } catch (error) {
      this.logger.error('💥 Failed to reload product setup data:', error)
    } finally {
      setTimeout(() => {
        this.setIsReloading(false)
      }, 100) // Slight delay to avoid flicker
    }
  }

  /**
   * Performs the actual configuration apply without host change checks
   */
  private async _performApplyConfiguration(): Promise<boolean> {
    this.logger.info(
      '🔧 DatastoreConnectionStore.performApplyConfiguration called'
    )

    try {
      this.setIsApplying(true)
      this.logger.info('🔄 Set isApplying to true')

      const config = this.toConfigObject()
      this.logger.info('📋 Generated config object:', config)

      this.logger.info('🌐 Making API call to configApply...')
      const response =
        await this.environment.productSetupRestService.configApply(config)
      this.logger.info('🔧 Returning result:', response.ok)
      return response.ok
    } catch (error: unknown) {
      this.logger.error('💥 Failed to apply datastore configuration:', error)

      // Extract error information from HTTP response for display in UI
      const errorDetails: ProductSetupResponse = { ok: false }

      if (
        error &&
        typeof error === 'object' &&
        'response' in error &&
        error.response &&
        typeof error.response === 'object'
      ) {
        // HTTP error with response - extract status code and error details
        const response = error.response as {
          status?: number
          statusText?: string
          data?: unknown
        }
        errorDetails.httpStatus = response.status
        errorDetails.httpStatusText = response.statusText
        errorDetails.serverResponse = response.data
        if ('message' in error && typeof error.message === 'string') {
          errorDetails.originalError = error.message
        }
      } else if (
        error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
      ) {
        // Network error or other error with message
        errorDetails.originalError = error.message
      }

      // Set the test result to display the error in the UI
      this.setTestResult(errorDetails)
      return false
    } finally {
      setTimeout(() => {
        this.logger.info('🔄 Setting isApplying to false')
        this.setIsApplying(false)
      }, 100) // Slight delay to allow UI to update
      this.logger.info(
        '🏁 DatastoreConnectionStore.performApplyConfiguration completed'
      )
    }
  }
  /**
   * Clears the onboarding validation error when user interacts with the form
   */
  private _clearOnboardingValidationError(): void {
    this.stores.onboardingStore.clearValidationError()
  }
  /**
   * Static Methods
   */
}
