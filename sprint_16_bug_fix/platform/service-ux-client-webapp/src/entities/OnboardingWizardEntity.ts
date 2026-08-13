import type { OnboardingDomain } from '@/library-common-resources/validators/domains/Onboarding'
import {
  type ExtendedOnboardingStepStatus,
  type ExtendedOnboardingWizard,
  type OnboardingStep,
  OnboardingStepEnum
} from '@/src/entities/OnboardingStepEnum'
import { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'

/**
 * Entity representing the onboarding wizard and its steps.
 */
export class OnboardingWizardEntity {
  static readonly ONBOARDING_STEPS_ORDER_ON_PREM: OnboardingStep[] = [
    OnboardingStepEnum.DATASTORE_CONNECTION,
    OnboardingStepEnum.MAGICLINK,
    OnboardingStepEnum.SECURITY_SETTINGS,
    OnboardingStepEnum.CREATE_ORGANIZATION,
    OnboardingStepEnum.INVITE_USERS
  ]

  static readonly ONBOARDING_STEPS_ORDER_SAAS: OnboardingStep[] = [
    OnboardingStepEnum.MAGICLINK,
    OnboardingStepEnum.SECURITY_SETTINGS,
    OnboardingStepEnum.CREATE_ORGANIZATION,
    OnboardingStepEnum.INVITE_USERS
  ]

  private data: ExtendedOnboardingWizard
  private _isOnPrem: boolean
  private _isBusyBootstrapping: boolean = false

  constructor(
    data: ExtendedOnboardingWizard,
    isOnPrem: boolean = false,
    isBusyBootstrapping: boolean = false
  ) {
    this.data = data
    this._isOnPrem = isOnPrem
    this._isBusyBootstrapping = isBusyBootstrapping
  }

  /**
   * Get the appropriate step order based on deployment type
   */
  private get stepOrder(): OnboardingStep[] {
    return this._isOnPrem
      ? OnboardingWizardEntity.ONBOARDING_STEPS_ORDER_ON_PREM
      : OnboardingWizardEntity.ONBOARDING_STEPS_ORDER_SAAS
  }

  /**
   * Returns true if all steps are completed, otherwise false.
   * If steps are not defined, it defaults to false.
   * This is useful for checking if the onboarding process is fully completed.
   */
  get isCompleted(): boolean {
    return this.data.steps?.every(step => step.completed) ?? false
  }

  /**
   * Returns true if the entire onboarding wizard is marked as fully completed.
   * This is based on the 'completed' flag in the wizard data.
   */
  get isFullyCompleted(): boolean {
    return this.data.completed
  }

  /**
   * Returns true if the wizard is for an on-prem deployment.
   */
  get isBusyBootstrapping(): boolean {
    return this._isBusyBootstrapping
  }

  /**
   * Returns true if the wizard is for an on-prem deployment.
   */
  get isOnPrem(): boolean {
    return this._isOnPrem
  }

  /**
   * Retrieves the step data for a given onboarding step enum.
   */
  getStepDataByEnum(step: OnboardingStep): ExtendedOnboardingStepStatus {
    const rawStep = this.data.steps?.find(s => s.step === step)
    return rawStep || { step, completed: false }
  }

  /**
   * Returns an array of OnboardingStepStatusEntity instances for each step in the defined order.
   * If a step is not present in the data, it will return a default step with completed set to false.
   */
  get steps(): OnboardingStepStatusEntity[] {
    return this.stepOrder.map((step: OnboardingStep) =>
      OnboardingStepStatusEntity.createEntity(this.getStepDataByEnum(step))
    )
  }
  /**
   * Returns the first step that is not completed.
   * If all steps are completed, it returns undefined.
   */
  get firstIncompleteStep(): OnboardingStepStatusEntity | undefined {
    return this.steps.find(step => !step.isCompleted)
  }

  /**
   * STATIC
   */

  /**
   * Creates an OnboardingWizardEntity instance from base onboarding wizard data.
   */
  static createEntity(
    data: OnboardingDomain.OnboardingWizard,
    isOnPrem: boolean
  ): OnboardingWizardEntity
  static createEntity(
    data: ExtendedOnboardingWizard,
    isOnPrem?: boolean
  ): OnboardingWizardEntity
  static createEntity(
    data: OnboardingDomain.OnboardingWizard | ExtendedOnboardingWizard,
    isOnPrem: boolean = false
  ): OnboardingWizardEntity {
    if (
      'steps' in data &&
      data.steps.length > 0 &&
      'step' in data.steps[0] &&
      'completed' in data.steps[0]
    ) {
      // Check if this is already extended data
      const firstStep = data.steps[0] as any
      if (
        typeof firstStep.step === 'string' &&
        (firstStep.step === 'datastore_connection' ||
          firstStep.step === 'magiclink' ||
          firstStep.step === 'security_settings' ||
          firstStep.step === 'create_organization' ||
          firstStep.step === 'invite_users')
      ) {
        // This is already extended data
        return new OnboardingWizardEntity(
          data as ExtendedOnboardingWizard,
          isOnPrem
        )
      }
    }

    // Convert base wizard data to extended format
    const extendedData: ExtendedOnboardingWizard = {
      steps: (data as OnboardingDomain.OnboardingWizard).steps,
      completed: data.completed
    }
    return new OnboardingWizardEntity(extendedData, isOnPrem)
  }

  /**
   * Creates an OnboardingWizardEntity with all steps marked as incomplete.
   * Used for on-prem deployments where we don't call the onboarding API.
   */
  static createEntityWithAllStepsIncomplete(
    isOnPrem: boolean = false,
    isBusyBootstrapping: boolean = false
  ): OnboardingWizardEntity {
    const stepOrder = isOnPrem
      ? OnboardingWizardEntity.ONBOARDING_STEPS_ORDER_ON_PREM
      : OnboardingWizardEntity.ONBOARDING_STEPS_ORDER_SAAS

    // Create step status objects for all applicable steps
    const allSteps: ExtendedOnboardingStepStatus[] = stepOrder.map(
      (step: OnboardingStep) => ({
        step,
        completed: false
      })
    )

    const wizardData: ExtendedOnboardingWizard = {
      steps: allSteps,
      completed: false
    }

    return new OnboardingWizardEntity(wizardData, isOnPrem, isBusyBootstrapping)
  }
}
