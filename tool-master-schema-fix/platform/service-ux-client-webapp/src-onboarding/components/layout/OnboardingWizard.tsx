import { Heading, Paragraph } from '@/service-design-system'
import { Section } from '@/src-onboarding/components/atoms/Section'
import {
  wizardDotClass,
  wizardItemClass,
  wizardListClass
} from '@/src-onboarding/components/layout/OnboardingLayout.styles'
import {
  type OnboardingStepKey,
  onboardingSteps
} from '@/src-onboarding/components/layout/onboardingSteps'

type StepStatus = 'pending' | 'current' | 'complete'

/**
 * Displays the static onboarding wizard timeline in the right rail.
 */
export function OnboardingWizard(props: {
  currentStep: OnboardingStepKey
}): React.ReactElement {
  const currentIndex = onboardingSteps.findIndex(
    step => step.key === props.currentStep
  )

  const getStatus = (index: number): StepStatus => {
    if (index < currentIndex) {
      return 'complete'
    }

    if (index === currentIndex) {
      return 'current'
    }

    return 'pending'
  }

  return (
    <Section aria-label="Onboarding progress" className={wizardListClass()}>
      <Heading level={2} variant="h5">
        Setup journey
      </Heading>

      {onboardingSteps.map((step, index) => {
        const status = getStatus(index)

        return (
          <div key={step.key} className={wizardItemClass({ status })}>
            <span aria-hidden className={wizardDotClass({ status })} />
            <Paragraph variant="body" weight="medium">
              {step.label}
            </Paragraph>
          </div>
        )
      })}
    </Section>
  )
}
