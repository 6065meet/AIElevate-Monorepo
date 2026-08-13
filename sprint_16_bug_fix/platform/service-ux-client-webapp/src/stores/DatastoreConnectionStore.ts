import { action, computed, makeObservable, observable } from 'mobx'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { ProductSetupQueryService } from '@/src/services/ProductSetupQueryService'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import { focusInvalidField } from '@/src/utils/focusFieldValidation'
import { BaseStore } from './BaseStore'
import type { RootStore } from './RootStore'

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
 * Manages datastore connection configuration and testing
 */
export class DatastoreConnectionStore extends BaseStore {
  @observable private $host: string = ''
  @observable private $basicUser: string = ''
  @observable private $basicPass: string = ''
  @observable private $caCerts: string = ''
  @observable private $verifyCerts: boolean = true
  @observable private $requestTimeout: number = 30
  @observable private $isLoading: boolean = false
  @observable private $isTesting: boolean = false
  @observable private $isApplying: boolean = false
  @observable private $isInitialized: boolean = false
  @observable private $isEditing: boolean = false
  @observable private $egressIp: string = ''
  @observable private $fieldErrors: DatastoreFieldValidationErrors = {}
  @observable private $showReconnectModal: boolean = false
  @observable private $showDatastoreUpdatedModal: boolean = false
  @observable private $originalHost: string = ''
  @observable
  private $testResult: ProductSetupDomain.ProductSetupResponse | null = null
  @observable private $bootstrapCompleteProcessed: boolean = false

  // Promise resolver for the reconnect modal confirmation
  private $reconnectModalResolver: ((confirmed: boolean) => void) | null = null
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
      status.bootstrap_status === 'complete'
    ) {
      return
    }
    // Mark as processed to prevent duplicate calls
    if (status.bootstrap_status === 'complete') {
      this.$bootstrapCompleteProcessed = true
    }

    // If we're on the onboarding route and have a navigation callback, advance to next step
    if (isOnboarding) {
      window.location.href = '/onboarding'
      return
    }
    // Check if all SaaS steps are complete, if not redirect to onboarding
    const stepsData =
      await this.rootStore.environment.onboardingRestService.getOnboardingSteps()
    if (
      !stepsData ||
      !stepsData.completed ||
      !stepsData.steps.every(step => step.completed)
    ) {
      window.location.href = '/onboarding'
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
      this.setIsLoading(false)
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
      this.setIsLoading(false)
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
  async testConnection(): Promise<boolean> {
    if (!this.validate()) {
      this.focusFirstInvalidField()
      return false
    }

    try {
      this.setIsTesting(true)
      // Reset editing state when starting a new test
      this.$isEditing = false
      const config = this.toConfigObject()
      const response =
        await this.rootStore.environment.productSetupRestService.configTest(
          config
        )
      this.setTestResult(response)
      return response.ok
    } catch (error: any) {
      console.error('Failed to test datastore connection:', error)

      // Extract error information from HTTP response for display in UI
      let errorDetails: any = { ok: false }

      if (error?.response) {
        // HTTP error with response - extract status code and error details
        errorDetails = {
          ok: false,
          httpStatus: error.response.status,
          httpStatusText: error.response.statusText,
          serverResponse: error.response.data,
          originalError: error.message
        }
      } else if (error?.message) {
        // Network error or other error with message
        errorDetails = {
          ok: false,
          originalError: error.message
        }
      }

      this.setTestResult(errorDetails)
      return false
    } finally {
      this.setIsTesting(false)
    }
  }

  /**
   * Applies the datastore connection configuration
   */
  async applyConfiguration(): Promise<boolean> {
    if (!this.validate()) {
      this.focusFirstInvalidField()
      return false
    }

    // Check if host has changed from the original configuration
    if (this.shouldShowReconnectModal) {
      this.setShowReconnectModal(true)

      // Wait for user confirmation via the modal
      const confirmed = await this.waitForReconnectConfirmation()
      if (!confirmed) {
        return false
      }

      // User confirmed, proceed with the configuration
      return this.performApplyConfiguration()
    }

    return this.performApplyConfiguration()
  }

  /**
   * Performs the actual configuration apply without host change checks
   */
  async performApplyConfiguration(): Promise<boolean> {
    try {
      this.setIsApplying(true)
      const config = this.toConfigObject()
      const response =
        await this.rootStore.environment.productSetupRestService.configApply(
          config
        )

      if (response.ok) {
        // Invalidate product setup caches since configuration has changed
        await this.productSetupQueryService.invalidateAllProductSetup()

        // After successful apply, refresh the onboarding steps to detect busy bootstrapping state
        // This will trigger the bootstrap modal and polling mechanism
        await this.rootStore.stores.onboardingStore.loadOnboardingSteps()

        // Update the original host to the new value after successful apply
        this.setOriginalHost(this.host)
      }

      return response.ok
    } catch (error) {
      console.error('Failed to apply datastore configuration:', error)
      return false
    } finally {
      this.setIsApplying(false)
    }
  }

  /**
   * Converts store data to configuration object
   */
  toConfigObject(): ProductSetupDomain.ProductSetupRequest {
    return {
      host: this.host,
      username: this.basicUser,
      password: this.basicPass,
      certificate: this.caCerts
    }
  }

  /**
   * Validates current configuration
   */
  validate(): boolean {
    let isValid = true
    this.clearFieldErrors()

    // Validate host - only check that it's not blank
    if (!this.host.trim()) {
      this.setFieldError(
        'host',
        this.t('routes.config.datastoreConnection.validation.host.required')
      )
      isValid = false
    }

    // Validate basic user
    if (!this.basicUser.trim()) {
      this.setFieldError(
        'basicUser',
        this.t(
          'routes.config.datastoreConnection.validation.basicUser.required'
        )
      )
      isValid = false
    }

    // Validate basic password
    if (!this.basicPass.trim()) {
      this.setFieldError(
        'basicPass',
        this.t(
          'routes.config.datastoreConnection.validation.basicPass.required'
        )
      )
      isValid = false
    }

    // Validate CA certificate
    if (!this.caCerts.trim()) {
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
        this.focusFirstInvalidField()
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
   * Handles onboarding step save
   */
  handleOnboardingSave = async (): Promise<boolean> => {
    if (!this.validate()) {
      this.focusFirstInvalidField()
      return false
    }

    const success = await this.applyConfiguration()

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
  updateHost(value: string): void {
    this.setHost(value)
    this.clearFieldError('host')
  }

  /**
   * Handler methods for form component integration
   */

  /**
   * Clears the onboarding validation error when user interacts with the form
   */
  private clearOnboardingValidationError(): void {
    this.rootStore.stores.onboardingStore.clearValidationError()
  }

  /**
   * Handler for domain/IP address changes
   */
  handleDomainChange = (value: string): void => {
    this.clearOnboardingValidationError()
    this.updateHost(value)
  }

  /**
   * Handler for username changes
   */
  handleUsernameChange = (value: string): void => {
    this.clearOnboardingValidationError()
    this.setBasicUser(value)
    this.clearFieldError('basicUser')
  }

  /**
   * Handler for password changes
   */
  handlePasswordChange = (value: string): void => {
    this.clearOnboardingValidationError()
    this.setBasicPass(value)
    this.clearFieldError('basicPass')
  }

  /**
   * Handler for certificate changes
   */
  handleCertificateChange = (value: string): void => {
    this.clearOnboardingValidationError()
    this.setCaCerts(value)
    this.clearFieldError('caCerts')
  }

  /**
   * Handler for test connection button
   */
  handleTestConnection = async (): Promise<void> => {
    this.clearOnboardingValidationError()
    await this.testConnection()
  }

  /**
   * Creates a Promise that waits for the user to confirm or cancel the reconnect modal
   */
  private waitForReconnectConfirmation(): Promise<boolean> {
    return new Promise(resolve => {
      this.$reconnectModalResolver = resolve
    })
  }

  /**
   * Handler for reconnect modal confirmation
   */
  handleReconnectConfirm = async (): Promise<void> => {
    // Resolve the pending promise with confirmation BEFORE hiding the modal
    if (this.$reconnectModalResolver) {
      this.$reconnectModalResolver(true)
      this.$reconnectModalResolver = null
    }

    this.setShowReconnectModal(false)
  }

  /**
   * Handler for reconnect modal cancellation
   */
  handleReconnectCancel = (): void => {
    // Resolve the pending promise with cancellation BEFORE hiding the modal
    if (this.$reconnectModalResolver) {
      this.$reconnectModalResolver(false)
      this.$reconnectModalResolver = null
    }

    this.setShowReconnectModal(false)
  }

  /**
   * Handler for datastore updated modal confirmation (Go to root page)
   */
  handleDatastoreUpdatedConfirm = async () => {
    this.setShowDatastoreUpdatedModal(false)

    // revoke the magic link session
    await this.rootStore.stores.onboardingStore.revokeMagicLink()
    // disable auto-login
    localStorage.setItem('disableAutoLogin', 'true')
    // log this user out
    await this.rootStore.stores.userStore.logout()
    // Navigate to home page
    window.location.href = '/'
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
   * Gets the basic password
   */
  @computed
  get basicPass(): string {
    return this.$basicPass
  }

  /**
   * Gets the CA certificates
   */
  @computed
  get caCerts(): string {
    return this.$caCerts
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
    return this.$egressIp
  }

  /**
   * Gets the test result
   */
  @computed
  get testResult(): ProductSetupDomain.ProductSetupResponse | null {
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
    return this.isLoading || this.isTesting || this.isApplying
  }

  /**
   * Determines if the save button should be disabled
   */
  @computed
  get isSaveButtonDisabled(): boolean {
    return !this.isInitialized || !this.hasUnsavedChangesForStep()
  }

  /**
   * Checks if the domain field is invalid
   */
  @computed
  get isDomainInvalid(): boolean {
    return !!this.fieldErrors.host
  }

  /**
   * Gets the domain error message
   */
  @computed
  get domainErrorMessage(): string | undefined {
    return this.fieldErrors.host
  }

  /**
   * Determines if the success alert should be shown
   */
  @computed
  get showSuccessAlert(): boolean {
    return !!this.testResult?.ok
  }

  /**
   * Determines if the error alert should be shown
   */
  @computed
  get showErrorAlert(): boolean {
    return this.testResult != null && !this.testResult.ok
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
    return this.showSuccessAlert && !this.isEditing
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
  get shouldShowReconnectModal(): boolean {
    return this.$originalHost.trim() !== ''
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
    // Show bootstrap dialog when datastore is bootstrapping
    return this.isBusyBootstrapping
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
    if (!show && this.$reconnectModalResolver) {
      this.$reconnectModalResolver(false)
      this.$reconnectModalResolver = null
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
  setTestResult(
    testResult: ProductSetupDomain.ProductSetupResponse | null
  ): void {
    this.$testResult = testResult
  }

  /**
   * Sets the connection status
   */
  @action
  setConnectionStatus(
    connectionStatus: ProductSetupDomain.ProductSetupStatusResponse | null
  ): void {
    this.$connectionStatus = connectionStatus
    this.$egressIp = connectionStatus?.egress_ip ?? ''

    // Reset bootstrap completion flag when bootstrap starts or changes status
    if (connectionStatus?.bootstrap_status === 'in_progress') {
      this.$bootstrapCompleteProcessed = false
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
  enableEditing = (): void => {
    this.$isEditing = true
    this.$testResult = null
    // Focus on the host input field when entering edit mode (deferred to allow DOM update)
    setTimeout(() => {
      focusInvalidField({ type: 'datastore', index: 0, field: 'host' })
    }, 100)
  }

  /**
   * Focuses the first invalid field using the global helper
   */
  focusFirstInvalidField(): void {
    const firstInvalid = this.firstInvalidField
    if (!firstInvalid) return

    focusInvalidField(firstInvalid)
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
   * Static Methods
   */
}
