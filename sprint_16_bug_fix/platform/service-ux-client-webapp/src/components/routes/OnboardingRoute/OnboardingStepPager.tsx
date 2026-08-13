import { Button, Dialog, ErrorMessage, Heading } from '@ailevate/design-system'
import { useNavigate } from '@tanstack/react-router'
import { ArrowRightIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ensureTranslationKey } from '@/src/libs/i18n/i18nHelpers'
import { cn } from '@/src/libs/utils'
import type { OnboardingStepValidationResult } from '@/src/types/OnboardingStepRef'
import { OnboardingHorizontalStepIndicators } from './OnboardingHorizontalStepIndicators'
import { OnboardingStepNumberDisplay } from './OnboardingStepNumberDisplay'

interface OnboardingStepPagerProps {
  /** The current step entity */
  currentStep: OnboardingStepStatusEntity
  /** Function to validate the current step */
  validateStep: () => Promise<OnboardingStepValidationResult>
  /** Function to save the current step */
  saveStep: () => Promise<boolean>
  /** Optional function to check if step has unsaved changes */
  hasUnsavedChanges?: () => boolean
}

export default observer(
  ({
    validateStep,
    saveStep,
    hasUnsavedChanges,
    currentStep
  }: OnboardingStepPagerProps) => {
    const { onboardingStore } = useStores()
    const { t } = useTypedI18n()
    const navigate = useNavigate()
    const debugLog = useDebugLog()

    if (!currentStep) {
      return null
    }

    // Get navigation state using helper methods
    const previousStep = onboardingStore.getPreviousStep(currentStep)
    const nextStep = onboardingStore.getNextStep(currentStep)
    const hasPrevious = onboardingStore.hasPreviousStep(currentStep)

    // Get current step information
    const allSteps = onboardingStore.steps
    const currentStepIndex = onboardingStore.getStepIndex(currentStep)

    const handleBack = () => {
      // Clear any validation errors when navigating back
      onboardingStore.clearValidationError()

      if (previousStep) {
        navigate({
          to: '/onboarding',
          search: { step: previousStep.step }
        })
      }
    }

    const handleNext = async () => {
      // Clear any validation errors when attempting to proceed
      onboardingStore.clearValidationError()

      // First validate
      const validationResult = await validateStep()
      if (!validationResult.isValid) {
        // Set the validation error message if provided
        if (validationResult.errorMessage) {
          onboardingStore.setValidationError(validationResult.errorMessage)
        }
        debugLog.log('❌ Current step validation failed')
        return
      }

      // Only save if there are unsaved changes
      const hasChanges = hasUnsavedChanges?.()
      if (hasChanges) {
        const saved = await saveStep()
        if (!saved) {
          debugLog.log('❌ Current step save failed')
          return
        }
        debugLog.log('✅ Current step saved successfully')
      } else {
        debugLog.log('ℹ️ No unsaved changes, skipping save')
      }

      // Mark the step as completed in the store
      await onboardingStore.completeStep(currentStep.step)

      debugLog.log('✅ Current step completed successfully.')

      // Check if we're in the middle of bootstrapping - if so, don't navigate
      const isBusyBootstrapping =
        onboardingStore.onboardingSteps?.isBusyBootstrapping ?? false
      if (isBusyBootstrapping) {
        debugLog.log(
          '🔄 Bootstrap in progress - staying on current step until completion'
        )
        return
      }

      if (nextStep) {
        debugLog.log('Navigating to next step:', nextStep.step)
        navigate({
          to: '/onboarding',
          search: { step: nextStep.step }
        })
      } else {
        // success modal should appear automatically once all steps are complete
        debugLog.log('🎉 All onboarding steps completed!')
      }
    }

    // Get step-specific content
    const stepTitleKey = ensureTranslationKey(
      `routes.onboarding.steps.${currentStep.step}.title`
    )
    const stepDescriptionKey = ensureTranslationKey(
      `routes.onboarding.steps.${currentStep.step}.description`
    )
    const stepTitle = t(stepTitleKey)

    return (
      <Dialog
        modal={false}
        isOpen={true}
        closeButton={false}
        isDismissable={false}
        contentWrapper={{
          className: 'h-full'
        }}
        className="bg-white dark:bg-[#1f2023] left-auto top-auto right-2 bottom-2 translate-x-0 translate-y-0  w-[95vw] max-w-[25rem] max-h-[95vh]"
        aria-label={stepTitle}
      >
        <div className="min-h-[21rem] flex flex-col gap-6">
          <div>
            <OnboardingHorizontalStepIndicators
              steps={allSteps}
              currentStep={currentStep}
            />
          </div>
          {/* Step text indicator */}
          <div className="flex flex-col">
            <OnboardingStepNumberDisplay
              number={currentStepIndex + 1}
              totalSteps={allSteps.length}
            />
            <Heading level={2} variant="h4">
              {stepTitle}
            </Heading>
          </div>
          <div className="flex flex-col gap-6 flex-1">
            <div className="generic-styles">
              <TypedTrans i18nKey={stepDescriptionKey} />
            </div>

            {/* Display validation error if present */}
            <ErrorMessage isInvalid={!!onboardingStore.validationError}>
              {onboardingStore.validationError}
            </ErrorMessage>
          </div>
          <div
            className={cn('w-full flex gap-2 items-center justify-between', {
              'justify-between': hasPrevious,
              'justify-end': !hasPrevious
            })}
          >
            {hasPrevious && (
              <Button onClick={handleBack} variant="outline" size="lg">
                {t('routes.onboarding.navigation.back')}
              </Button>
            )}

            <Button
              onClick={handleNext}
              variant="secondary"
              size="lg"
              iconAfter={<ArrowRightIcon />}
            >
              {t('routes.onboarding.navigation.next')}
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }
)
