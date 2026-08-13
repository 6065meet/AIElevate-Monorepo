import type { RouteComponent } from '@tanstack/react-router'
import { action, computed, makeObservable, observable } from 'mobx'
import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import type { ProductSetupDomain } from '@/library-common-resources/validators/domains/ProductSetup'
import { isConnectionLostError } from '@/src/components/ui/ErrorPage'
import {
  type ExtendedOnboardingWizard,
  isBaseOnboardingStep,
  type OnboardingStep
} from '@/src/entities/OnboardingStepEnum'
import { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'
import { OnboardingWizardEntity } from '@/src/entities/OnboardingWizardEntity'
import { getDebugLogger } from '@/src/libs/logger'
import { ProductSetupQueryService } from '@/src/services/ProductSetupQueryService'
import { BaseStore } from '@/src/stores/BaseStore'
import type { RootStore } from '@/src/stores/RootStore'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import MagicLinkRoute from '../components/routes/ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute'
import SecuritySettingsRoute from '../components/routes/ConfigRoute/AuthRoute/SecuritySettingsRoute/SecuritySettingsRoute'
import DatastoreConnectionRoute from '../components/routes/DatastoreConnectionRoute/DatastoreConnectionRoute'
import EhrConnectionRoute from '../components/routes/EhrConnectionRoute/EhrConnectionRoute'
import InviteUsersRoute from '../components/routes/InviteUsersRoute/InviteUsersRoute'

/**
 * Query key factory for onboarding-related queries
 */
const onboardingKeys = {
  all: ['onboarding'] as const,
  steps: () => [...onboardingKeys.all, 'steps'] as const,
  stepsWithDeploymentType: (isOnPrem: boolean) =>
    [...onboardingKeys.steps(), { isOnPrem }] as const
}
/**
 * Store for managing onboarding state, steps progression, and API interactions
 */
export class OnboardingStore extends BaseStore {
  @observable private $onboardingSteps: OnboardingWizardEntity | null = null
  @observable private $isLoading = false
  @observable private $isSaving = false
  @observable private $isSavingSteps = false
  @observable private $isValidating = false
  @observable private $error: string | null = null
  @observable private $validationError: string | null = null
  @observable private $currentStepFromSearchParams: OnboardingStep | null = null
  @observable private $isReconnectionMode = false
  @observable private $suppressLoadingAnimation = false

  private readonly productSetupQueryService: ProductSetupQueryService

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

  /**
   * Get a specific step by enum
   */
  getStep(step: OnboardingStep): OnboardingStepStatusEntity | undefined {
    if (!this.$onboardingSteps) return undefined
    const rawStep = this.$onboardingSteps.getStepDataByEnum(step)
    return OnboardingStepStatusEntity.createEntity(rawStep)
  }

  /**
   * Get the route component for a specific step
   */
  getStepComponent(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): RouteComponent {
    const stepEnum =
      step instanceof OnboardingStepStatusEntity ? step.step : step
    switch (stepEnum) {
      case 'magiclink':
        return MagicLinkRoute
      case 'security_settings':
        return SecuritySettingsRoute
      case 'create_organization':
        return EhrConnectionRoute
      case 'invite_users':
        return InviteUsersRoute
      case 'datastore_connection':
        return DatastoreConnectionRoute
      default: {
        const _exhaustiveCheck: never = stepEnum
        throw new Error(`Unknown step: ${stepEnum}`)
      }
    }
  }

  /**
   * Check if a step is enabled (can be shown to the user)
   */
  isStepEnabled(step: OnboardingStep | OnboardingStepStatusEntity): boolean {
    if (!this.$onboardingSteps || this.steps.length === 0) return false

    const targetStep =
      step instanceof OnboardingStepStatusEntity ? step.step : step
    const targetIndex = this.steps.findIndex(s => s.step === targetStep)

    if (targetIndex === -1) return false // Step not found

    // Check if all previous steps are completed
    for (let i = 0; i < targetIndex; i++) {
      if (!this.steps[i].isCompleted) {
        return false
      }
    }

    return true
  }

  /**
   * Get the step entity that the user should be on based on order dependency
   */
  getEnabledStepForUser(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): OnboardingStepStatusEntity | undefined {
    if (!this.$onboardingSteps || this.steps.length === 0) return undefined

    const targetStep =
      step instanceof OnboardingStepStatusEntity ? step.step : step
    const targetIndex = this.steps.findIndex(s => s.step === targetStep)

    if (targetIndex === -1) return undefined // Step not found

    // Check if all previous steps are completed
    for (let i = 0; i < targetIndex; i++) {
      if (!this.steps[i].isCompleted) {
        // Return the first incomplete step
        return this.steps[i]
      }
    }

    // All previous steps are completed, return the target step
    return this.steps[targetIndex]
  }

  /**
   * Get the index of a specific step in the steps array
   */
  getStepIndex(step: OnboardingStep | OnboardingStepStatusEntity): number {
    if (!this.$onboardingSteps || this.steps.length === 0) return -1

    const targetStep =
      step instanceof OnboardingStepStatusEntity ? step.step : step
    return this.steps.findIndex(s => s.step === targetStep)
  }

  /**
   * Get the previous step entity for a given step
   */
  getPreviousStep(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): OnboardingStepStatusEntity | undefined {
    const currentIndex = this.getStepIndex(step)
    if (currentIndex <= 0) return undefined

    return this.steps[currentIndex - 1]
  }

  /**
   * Get the next step entity for a given step
   */
  getNextStep(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): OnboardingStepStatusEntity | undefined {
    const currentIndex = this.getStepIndex(step)
    if (currentIndex === -1 || currentIndex >= this.steps.length - 1)
      return undefined

    return this.steps[currentIndex + 1]
  }

  /**
   * Check if there is a previous step for a given step
   */
  hasPreviousStep(step: OnboardingStep | OnboardingStepStatusEntity): boolean {
    return this.getPreviousStep(step) !== undefined
  }

  /**
   * Check if there is a next step for a given step
   */
  hasNextStep(step: OnboardingStep | OnboardingStepStatusEntity): boolean {
    return this.getNextStep(step) !== undefined
  }

  /**
   * Check if the next step is enabled
   */
  isNextStepEnabled(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): boolean {
    const nextStep = this.getNextStep(step)
    return nextStep ? this.isStepEnabled(nextStep) : false
  }

  /**
   * Check if the previous step is enabled
   */
  isPreviousStepEnabled(
    step: OnboardingStep | OnboardingStepStatusEntity
  ): boolean {
    return this.hasPreviousStep(step)
  }

  /**
   * Check the product setup status - used for polling during bootstrap
   *
   * This method is called by the bootstrap modal's polling mechanism every 2 seconds
   * to monitor when the bootstrap process completes. Returns null on error to allow
   * the polling to continue gracefully.
   */
  async checkProductSetupStatus(): Promise<ProductSetupDomain.ProductSetupStatusResponse | null> {
    const debugLogger = getDebugLogger()

    try {
      debugLogger.info('Checking product setup status for bootstrap polling', {
        currentBootstrapState: this.$onboardingSteps?.isBusyBootstrapping
      })

      // Use the polling-specific cached method from ProductSetupQueryService with 2-second staleTime
      const result =
        await this.productSetupQueryService.fetchProductSetupStatusForPolling()
      return result
    } catch (error) {
      debugLogger.error('Failed to check product setup status', { error })
      return null
    }
  }

  /**
   * Check if connection is lost by making a request to the login_methods endpoint
   * This endpoint should always be available and will return 503 if services are unavailable
   * Returns true if connection is lost (503 error), false otherwise
   */
  async checkIsConnectionLost(): Promise<boolean> {
    try {
      await this.rootStore.environment.restService.getLoginMethods({})
      return false
    } catch (error) {
      if (isConnectionLostError(error)) {
        this.logger.info(
          'Detected 503 error from login_methods endpoint - connection lost',
          { error }
        )
        return true
      }
      // For other errors, log but consider connection as not lost
      this.logger.warn(
        'Error checking login_methods endpoint, but not a 503 error',
        { error }
      )
      return false
    }
  }

  /**
   * Load onboarding steps from the API
   */
  async loadOnboardingSteps(): Promise<void> {
    this.setIsLoading(true)
    this.clearError()

    try {
      // Check for connection loss (503 errors) early
      const isConnectionLost = await this.checkIsConnectionLost()

      // First check product setup status to include in cache key
      const productSetupStatus =
        await this.productSetupQueryService.fetchProductSetupStatus()

      // Handle case where product setup status is unavailable
      if (!productSetupStatus) {
        throw new Error('Unable to determine product setup status')
      }

      // Invalidate the cache to ensure fresh data after configuration changes
      await this.rootStore.environment.queryClient.invalidateQueries({
        queryKey: onboardingKeys.stepsWithDeploymentType(
          productSetupStatus.on_prem
        )
      })

      const stepsEntity =
        await this.rootStore.environment.queryClient.fetchQuery({
          queryKey: onboardingKeys.stepsWithDeploymentType(
            productSetupStatus.on_prem
          ),
          queryFn: async (): Promise<OnboardingWizardEntity> => {
            if (!productSetupStatus.on_prem) {
              // For SaaS deployments, reset reconnection mode and call the onboarding API normally
              this.setIsReconnectionMode(false)
              // Don't include datastore_connection step

              const stepsData =
                await this.rootStore.environment.onboardingRestService.getOnboardingSteps()
              return OnboardingWizardEntity.createEntity(stepsData, false)
            }
            // For on-prem deployments, if the bootstrap is not complete, return all steps as incomplete including datastore_connection
            // isOnPremComplete is false if connection is lost, as it's essentially a more reliable elastic_connected check
            const isOnPremComplete =
              !isConnectionLost &&
              productSetupStatus.bootstrap_status === 'complete' &&
              productSetupStatus.elastic_connected
            if (isOnPremComplete) {
              // If bootstrap is complete and elastic is connected, get the onboarding steps from the API
              const stepsData =
                await this.rootStore.environment.onboardingRestService.getOnboardingSteps()
              //map these base steps to an extended onboarding wizard
              const extendedStepsData: ExtendedOnboardingWizard = {
                steps: stepsData.steps,
                completed: stepsData.completed
              }
              // then prepend datastore_connection step, marked as completed since we're past that step
              extendedStepsData.steps.unshift({
                step: 'datastore_connection',
                completed: true
              })
              return OnboardingWizardEntity.createEntity(
                extendedStepsData,
                true
              )
            }
            // otherwise, return all steps as incomplete, including datastore_connection

            if (!this.isReconnectionMode) {
              // Check if we have entered into reconnection mode
              // We enter reconnection mode if connection is lost (503 error) AND not on onboarding page
              const isNotOnOnboardingPage =
                window.location.pathname !== '/onboarding'

              const isReconnectionMode =
                isConnectionLost && isNotOnOnboardingPage

              if (isReconnectionMode) {
                this.logger.info('Entering reconnection mode', {
                  isConnectionLost,
                  isNotOnOnboardingPage
                })
                this.setIsReconnectionMode(true)
              }
            }

            const isBusyBootstrapping =
              productSetupStatus.bootstrap_status === 'in_progress'

            this.logger.info(
              'On-prem bootstrap not complete, returning all onboarding steps as incomplete',
              { productSetupStatus, isBusyBootstrapping, isConnectionLost }
            )
            return OnboardingWizardEntity.createEntityWithAllStepsIncomplete(
              true,
              isBusyBootstrapping
            )
          },
          staleTime: 0, // Force fresh fetch after configuration changes
          gcTime: 1000 * 60 * 10
        })

      this.setOnboardingSteps(stepsEntity)
      this.setIsLoading(false)
    } catch (error) {
      this.setError(
        error instanceof Error
          ? error.message
          : 'Failed to load onboarding steps'
      )
      this.setIsLoading(false)
    }
  }

  /**
   * Revoke the magic link session
   */
  @action
  async revokeMagicLink(): Promise<void> {
    const userEmail = this.rootStore.stores.userStore.userEmail

    if (!userEmail) {
      this.logger.warn('Cannot revoke magic link: user email not found')
      return
    }

    try {
      await this.rootStore.environment.onboardingRestService.magicLinkRevoke({
        email: userEmail
      })

      this.logger.info('Magic link revoked successfully')
    } catch (error) {
      this.logger.error('Failed to revoke magic link:', error)
    }
  }

  /**
   * Save onboarding steps to the API
   */
  async saveOnboardingSteps(
    markFullyCompletedIfAllStepsComplete: boolean = false
  ): Promise<void> {
    if (!this.$onboardingSteps) {
      throw new Error('No onboarding steps data to save')
    }
    try {
      this.setIsSavingSteps(true)
      this.clearError()

      // For on-prem deployments, don't save to API until bootstrap is complete
      if (this.$onboardingSteps.isOnPrem) {
        const productSetupStatus =
          await this.productSetupQueryService.fetchProductSetupStatus()

        if (!productSetupStatus) {
          this.logger.warn(
            'Unable to check bootstrap status, skipping API save'
          )
          return
        }

        const isBootstrapComplete =
          productSetupStatus.bootstrap_status === 'complete' &&
          productSetupStatus.elastic_connected

        if (!isBootstrapComplete) {
          this.logger.info(
            'Skipping onboarding steps save to API - on-prem bootstrap not yet complete',
            {
              bootstrap_status: productSetupStatus.bootstrap_status,
              elastic_connected: productSetupStatus.elastic_connected
            }
          )
          // Just update local state, don't call API
          return
        }
      }

      // Convert entity back to raw data for API (filter out client-specific steps)
      const stepsData: OnboardingDomain.OnboardingWizard = {
        steps: this.convertStepsForAPI(this.steps),
        completed: !!(markFullyCompletedIfAllStepsComplete && this.isCompleted)
      }

      // Create and execute mutation using QueryClient
      const mutation = this.rootStore.environment.queryClient
        .getMutationCache()
        .build(this.rootStore.environment.queryClient, {
          mutationKey: ['saveOnboardingSteps'],
          mutationFn: async (data: OnboardingDomain.OnboardingWizard) => {
            await this.rootStore.environment.onboardingRestService.saveWizard(
              data
            )
          },
          onSuccess: () => {
            // Invalidate the onboarding steps query to refetch the latest data
            this.rootStore.environment.queryClient.invalidateQueries({
              queryKey: onboardingKeys.steps()
            })
            // Also invalidate product setup status as onboarding completion might affect it
            this.productSetupQueryService.invalidateProductSetupStatus()
          }
        })

      await mutation.execute(stepsData)
    } catch (error) {
      this.setError(
        error instanceof Error
          ? error.message
          : 'Failed to save onboarding steps'
      )
    } finally {
      setTimeout(() => {
        this.setIsSavingSteps(false)
      }, 100)
    }
  }

  /**
   * Mark a specific step as completed and save to the API
   *
   * This method preserves the current entity state (isOnPrem, isBusyBootstrapping)
   * when updating step completion to avoid disrupting ongoing processes like bootstrap.
   */
  @action
  async completeStep(stepName: OnboardingStep): Promise<void> {
    if (!this.$onboardingSteps) {
      await this.loadOnboardingSteps()
    }

    if (!this.$onboardingSteps) {
      throw new Error('Failed to load onboarding steps')
    }

    // Update client-side entity with all steps (including client-specific ones)
    const allUpdatedSteps = this.steps.map(step => ({
      step: step.step,
      completed: step.step === stepName ? true : step.isCompleted
    }))

    const extendedStepsData: ExtendedOnboardingWizard = {
      steps: allUpdatedSteps,
      completed: false
    }

    // Preserve the busy bootstrapping state when updating the entity
    // This is critical to prevent disrupting the bootstrap polling process
    const newEntity = new OnboardingWizardEntity(
      extendedStepsData,
      this.$onboardingSteps.isOnPrem,
      this.$onboardingSteps.isBusyBootstrapping
    )
    this.setOnboardingSteps(newEntity)

    // Save to API (will be skipped for on-prem during bootstrap)
    await this.saveOnboardingSteps()
  }

  /**
   * Handle the next button action in the onboarding pager
   * Validates the current step, saves if needed, and navigates to the next step
   */
  async handlePagerNext(
    currentStep: OnboardingStepStatusEntity,
    validateStep: () => Promise<OnboardingStepValidationResult>,
    saveStep: () => Promise<boolean>,
    hasUnsavedChanges?: () => boolean,
    navigate?: (options: {
      to: string
      search: { step: OnboardingStep }
    }) => void
  ): Promise<void> {
    this.logger.log('🚀 Starting handlePagerNext for step:', currentStep.step)
    // Set validation state while validating
    this.setIsValidating(true)

    if (this.$validationError) {
      // Clear any validation errors when attempting to proceed
      this.clearValidationError()
      // Delay for 100 ms so we can see that the validation message got cleared, to make it apparent that re-validation is occurring in case we get the same message after
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    this.logger.log('🔍 Starting validation...')

    try {
      // First validate
      const validationResult = await validateStep()
      this.logger.log('✅ Validation completed. Result:', validationResult)

      if (!validationResult.isValid) {
        // Set the validation error message if provided
        if (validationResult.errorMessage) {
          this.setValidationError(validationResult.errorMessage)
        }
        this.logger.log('❌ Current step validation failed')
        return
      }
    } finally {
      // Always clear validation state, but delay slightly to avoid flicker
      setTimeout(() => {
        this.setIsValidating(false)
      }, 100)
      this.logger.log('🏁 Validation state cleared')
    }

    // Check if there are unsaved changes
    this.logger.log('🔍 Checking for unsaved changes...')
    const hasChanges = hasUnsavedChanges?.()
    this.logger.log('📊 hasUnsavedChanges result:', hasChanges)
    this.logger.log(
      '📊 hasUnsavedChanges function provided:',
      !!hasUnsavedChanges
    )

    // Only save if there are unsaved changes
    if (hasChanges) {
      this.setIsSaving(true)
      this.logger.log('💾 Starting save operation...')

      try {
        this.logger.log('💾 About to call saveStep() function...')
        const saved = await saveStep()
        this.logger.log('💾 Save operation completed. Result:', saved)

        if (!saved) {
          this.logger.log('❌ Current step save failed')
          return
        }
        this.logger.log('✅ Current step saved successfully')
      } catch (error) {
        this.logger.error('💥 Error during save operation:', error)
        throw error // Re-throw to let error boundaries handle it
      } finally {
        // Always clear saving state, but delay slightly to avoid flicker
        setTimeout(() => {
          this.setIsSaving(false)
        }, 100)
        this.logger.log('🏁 Saving state cleared')
      }
    } else {
      this.logger.log('ℹ️ No unsaved changes, skipping save')
    }

    this.logger.log('🎯 Marking step as completed...')
    // Mark the step as completed in the store
    await this.completeStep(currentStep.step)

    this.logger.log('✅ Current step completed successfully.')

    // Check if we're in the middle of bootstrapping - if so, don't navigate
    const isBusyBootstrapping =
      this.onboardingSteps?.isBusyBootstrapping ?? false
    this.logger.log('🔍 Checking bootstrap status:', isBusyBootstrapping)

    if (isBusyBootstrapping) {
      this.logger.log(
        '🔄 Bootstrap in progress - staying on current step until completion'
      )
      return
    }

    // Navigate to next step if navigation function is provided
    if (navigate) {
      const nextStep = this.getNextStep(currentStep)
      if (nextStep) {
        this.logger.log('🧭 Navigating to next step:', nextStep.step)
        navigate({
          to: '/onboarding',
          search: { step: nextStep.step }
        })
      } else {
        // success modal should appear automatically once all steps are complete
        this.logger.log('🎉 All onboarding steps completed!')
      }
    } else {
      this.logger.log('⚠️ No navigate function provided')
    }

    this.logger.log('🏁 handlePagerNext completed for step:', currentStep.step)
  }

  /**
   * Validates the current step requirements and marks it as complete if valid
   * This is a fallback method for backwards compatibility
   */
  async validateAndCompleteCurrentStep(
    step: OnboardingStepStatusEntity
  ): Promise<boolean> {
    // Clear any previous validation errors
    this.clearValidationError()

    this.logger.warn(
      `No step functions available for step ${step.step}, falling back to basic validation logic`
    )

    // Fallback to basic validation for backwards compatibility
    switch (step.step) {
      case 'magiclink':
        // Optional step - always valid, mark as complete
        await this.completeStep(step.step)
        return true

      case 'security_settings':
        // For now, always mark as complete
        await this.completeStep(step.step)
        return true

      case 'create_organization':
        // For now, always mark as complete
        await this.completeStep(step.step)
        return true

      case 'invite_users':
        // For now, always mark as complete
        await this.completeStep(step.step)
        return true

      case 'datastore_connection':
        // For now, always mark as complete
        await this.completeStep(step.step)
        return true
      default: {
        const _exhaustiveCheck: never = step.step
        this.logger.warn(
          `Step ${step.step} does not have a defined fallback validation logic, returning true by default`
        )
        return true
      }
    }
  }

  /**
   * Computed Properties
   */

  /**
   * Gets the onboarding steps entity
   */
  @computed
  get onboardingSteps(): OnboardingWizardEntity | null {
    return this.$onboardingSteps
  }

  /**
   * Gets the loading state
   */
  @computed
  get isLoading(): boolean {
    return this.$isLoading
  }
  /**
   * Gets the saving state
   */
  @computed
  get isSaving(): boolean {
    return this.$isSaving
  }

  /**
   * Gets the onboarding steps saving state
   */
  @computed
  get isSavingSteps(): boolean {
    return this.$isSavingSteps
  }

  /**
   * Gets the validation state
   */
  @computed
  get isValidating(): boolean {
    return this.$isValidating
  }

  /**
   * Gets the loading state
   * Hides loading animation when reconnect modal should be shown to allow user interaction
   */
  @computed
  get showLoadingAnimation(): boolean {
    // Don't show loading animation if suppressed
    if (this.$suppressLoadingAnimation) {
      return false
    }

    // Don't show loading animation if we are busy bootstrapping - the bootstrap modal should take precedence
    if (this.isBusyBootstrapping) {
      return false
    }

    if (this.showCompletionDialog) {
      return false
    }

    return (
      this.$isSaving ||
      this.$isSavingSteps ||
      this.$isLoading ||
      this.$isValidating
    )
  }

  /**
   * Gets the error message
   */
  @computed
  get error(): string | null {
    return this.$error
  }

  /**
   * Gets the validation error message
   */
  @computed
  get validationError(): string | null {
    return this.$validationError
  }

  /**
   * Gets whether this is an on-premise deployment
   */
  @computed
  get isOnPrem(): boolean {
    return this.$onboardingSteps?.isOnPrem ?? false
  }

  /**
   * Gets whether the store is in reconnection mode
   */
  @computed
  get isReconnectionMode(): boolean {
    return this.$isReconnectionMode
  }

  /**
   * Get the first incomplete onboarding step entity
   */
  @computed
  get firstIncompleteStep(): OnboardingStepStatusEntity | undefined {
    return this.$onboardingSteps?.firstIncompleteStep
  }

  /**
   * Get all onboarding step entities in the defined order
   */
  @computed
  get steps(): OnboardingStepStatusEntity[] {
    return this.$onboardingSteps?.steps ?? []
  }

  /**
   * Get the step that the user is currently on - either the first incomplete step or the last step if all are completed
   */
  @computed
  get bookmarkedStep(): OnboardingStepStatusEntity | undefined {
    if (!this.$onboardingSteps || this.steps.length === 0) return undefined

    const firstIncomplete = this.firstIncompleteStep
    if (firstIncomplete) {
      return firstIncomplete
    }

    return this.steps[this.steps.length - 1]
  }

  /**
   * Returns true if all onboarding steps are completed
   */
  @computed
  get isCompleted(): boolean {
    return this.$onboardingSteps?.isCompleted ?? false
  }

  /**
   * Returns true if onboarding is fully completed (flag completed is true)
   */
  @computed
  get isFullyCompleted(): boolean {
    return this.$onboardingSteps?.isFullyCompleted ?? false
  }

  /**
   * Returns true if none of the onboarding steps are completed
   */
  @computed
  get isNoneCompleted(): boolean {
    if (!this.$onboardingSteps || this.steps.length === 0) return true
    return this.steps.every(step => !step.isCompleted)
  }

  /**
   * Returns true if the welcome dialog should be shown
   */
  @computed
  get showWelcomeDialog(): boolean {
    return (
      this.isNoneCompleted &&
      !this.isBusyBootstrapping &&
      !this.$currentStepFromSearchParams &&
      !this.$isLoading &&
      !this.$isSaving &&
      !this.$isSavingSteps &&
      !this.$isValidating
    )
  }

  /**
   * Returns true if the completion dialog should be shown
   */
  @computed
  get showCompletionDialog(): boolean {
    return this.isCompleted
  }

  /**
   * Returns true if the bootstrap dialog should be shown
   */
  @computed
  get showBootstrapDialog(): boolean {
    return this.isBusyBootstrapping
  }

  /**
   * Returns true if system is busy bootstrapping
   */
  @computed
  get isBusyBootstrapping(): boolean {
    return this.$onboardingSteps?.isBusyBootstrapping ?? false
  }

  /**
   * Actions
   */

  /**
   * Sets the onboarding steps
   */
  @action
  setOnboardingSteps(steps: OnboardingWizardEntity | null): void {
    this.$onboardingSteps = steps
  }
  /**
   * Sets the saving state
   */
  @action
  setIsSaving(isSaving: boolean): void {
    this.$isSaving = isSaving
  }

  /**
   * Sets the saving steps state
   */
  @action
  setIsSavingSteps(isSavingSteps: boolean): void {
    this.$isSavingSteps = isSavingSteps
  }

  /**
   * Sets the validating state
   */
  @action
  setIsValidating(isValidating: boolean): void {
    this.$isValidating = isValidating
  }

  /**
   * Sets the loading state
   */
  @action
  setIsLoading(isLoading: boolean): void {
    this.$isLoading = isLoading
  }

  /**
   * Sets the validation paused state
   */
  @action
  setSuppressLoadingAnimation(suppress: boolean): void {
    this.$suppressLoadingAnimation = suppress
  }

  /**
   * Sets the reconnection mode state
   */
  @action
  setIsReconnectionMode(isReconnectionMode: boolean): void {
    this.$isReconnectionMode = isReconnectionMode
  }

  /**
   * Sets the error message
   */
  @action
  setError(error: string | null): void {
    this.$error = error
  }

  /**
   * Clear any error state
   */
  @action
  clearError(): void {
    this.$error = null
  }

  /**
   * Sets the validation error message
   */
  @action
  setValidationError(error: string | null): void {
    this.$validationError = error
  }

  /**
   * Clear any validation error state
   */
  @action
  clearValidationError(): void {
    this.$validationError = null
  }

  /**
   * Sets the current step from search params - used to make showWelcomeDialog reactive to URL changes
   */
  @action
  setCurrentStepFromSearchParams(step: OnboardingStep | null): void {
    this.$currentStepFromSearchParams = step
  }

  /**
   * Handles the logic for going to the login page from the completion dialog
   * Saves onboarding steps and returns whether navigation should proceed
   */
  @action
  async handleGoToLoginClick(): Promise<boolean> {
    try {
      await this.saveOnboardingSteps(true)
      // revoke the magic link session
      await this.revokeMagicLink()
      // disable auto-login
      this.rootStore.stores.userStore.setIsAutoLoginDisabled(true)
      // log this user out
      await this.rootStore.stores.userStore.logout()
      return true
    } catch (error) {
      this.logger.error(
        'Failed to save onboarding steps before navigating to login',
        error
      )
      return false
    }
  }

  /**
   * Private Methods
   */

  /**
   * Converts client steps to API-compatible base steps, filtering out client-specific steps
   */
  private convertStepsForAPI(
    steps: OnboardingStepStatusEntity[],
    stepToComplete?: OnboardingStep
  ): OnboardingDomain.OnboardingStepStatus[] {
    return steps
      .filter(
        (
          step
        ): step is OnboardingStepStatusEntity & {
          step: OnboardingDomain.OnboardingStep
        } => isBaseOnboardingStep(step.step)
      )
      .map(step => ({
        step: step.step, // No cast needed after proper type narrowing
        completed: stepToComplete
          ? step.step === stepToComplete || step.isCompleted
          : step.isCompleted
      }))
  }

  /**
   * Static Methods
   */
}

// Note: onboardingStore instance should be created with a QueryClient
// Example: new OnboardingStore(rootStore, { queryClient })
// This is typically done in RootStore where the QueryClient is available
