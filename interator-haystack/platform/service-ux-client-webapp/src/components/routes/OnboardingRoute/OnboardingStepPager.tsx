import { useNavigate } from '@tanstack/react-router'
import { ArrowRightIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Dialog, ErrorMessage, Heading } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import type { OnboardingStepStatusEntity } from '@/src/entities/OnboardingStepStatusEntity'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ensureTranslationKey } from '@/src/libs/i18n/i18nHelpers'
import { cn } from '@/src/libs/utils'
import { ROUTES } from '@/src/routes/config/routeConstants'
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
  /** Test ID key for the component */
  testIdKey?: string
}

export default observer(
  ({
    validateStep,
    saveStep,
    hasUnsavedChanges,
    currentStep,
    testIdKey
  }: OnboardingStepPagerProps) => {
    const { onboardingStore } = useStores()
    const { t } = useTypedI18n()
    const navigate = useNavigate()

    if (!currentStep) {
      return null
    }

    // Get navigation state using helper methods
    const previousStep = onboardingStore.getPreviousStep(currentStep)
    const hasPrevious = onboardingStore.hasPreviousStep(currentStep)

    // Get current step information
    const allSteps = onboardingStore.steps
    const currentStepIndex = onboardingStore.getStepIndex(currentStep)

    const handleBack = () => {
      // Clear any validation errors when navigating back
      onboardingStore.clearValidationError()

      if (previousStep) {
        navigate({
          to: ROUTES.ONBOARDING,
          search: { step: previousStep.step }
        })
      }
    }

    const handleNext = async () => {
      await onboardingStore.handlePagerNext(
        currentStep,
        validateStep,
        saveStep,
        hasUnsavedChanges,
        navigate
      )
    }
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
        className="bg-white dark:bg-[#1f2023] left-auto top-auto right-2 bottom-2 translate-x-0 translate-y-0  w-[95vw] max-w-[25rem] max-h-[95vh] dark:shadow-white/10 dark:ring-1 ring-black/20 dark:ring-white/10"
        aria-label={stepTitle}
        testIdKey={testIdKey}
      >
        <div className="min-h-[21rem] flex flex-col gap-6">
          <div>
            <OnboardingHorizontalStepIndicators
              steps={allSteps}
              currentStep={currentStep}
              testIdKey={
                TestSelectors.webapp.OnboardingStepPagerSelectors
                  .horizontalIndicatorsKey
              }
            />
          </div>
          {/* Step text indicator */}
          <div className="flex flex-col">
            <OnboardingStepNumberDisplay
              number={currentStepIndex + 1}
              totalSteps={allSteps.length}
            />
            <Heading
              level={2}
              variant="h4"
              testIdKey={
                TestSelectors.webapp.OnboardingStepPagerSelectors.stepTitleKey
              }
            >
              {stepTitle}
            </Heading>
          </div>
          <div className="flex flex-col gap-6 flex-1">
            <div
              className="generic-styles"
              data-testid={
                TestSelectors.webapp.OnboardingStepPagerSelectors
                  .stepDescriptionKey
              }
            >
              <TypedTrans i18nKey={stepDescriptionKey} />
            </div>

            {/* Display validation error if present */}
            <ErrorMessage
              isInvalid={!!onboardingStore.validationError}
              testIdKey={
                TestSelectors.webapp.OnboardingStepPagerSelectors
                  .validationErrorKey
              }
            >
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
              <Button
                onClick={handleBack}
                variant="outline"
                size="lg"
                testIdKey={
                  TestSelectors.webapp.OnboardingStepPagerSelectors
                    .backButtonKey
                }
              >
                {t('routes.onboarding.navigation.back')}
              </Button>
            )}

            <Button
              onClick={handleNext}
              variant="secondary"
              size="lg"
              iconAfter={<ArrowRightIcon />}
              isDisabled={
                onboardingStore.isValidating || onboardingStore.isSaving
              }
              testIdKey={
                TestSelectors.webapp.OnboardingStepPagerSelectors.nextButtonKey
              }
            >
              {t('routes.onboarding.navigation.next')}
            </Button>
          </div>
        </div>
      </Dialog>
    )
  }
)
