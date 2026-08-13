import { TestSelectors } from '@/library-common-resources/testing'
import { formatTestIdKey } from '@/library-common-resources/testing/utils/formatTestIdKey'
import { isDefined } from '@/library-common-resources/utils/predicates'
import type { OnboardingStep as OnboardingStepType } from '@/src/entities/OnboardingStepEnum'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const OnboardingStepNumberDisplay = ({
  number,
  totalSteps,
  step
}: {
  number: number
  totalSteps?: number
  step?: OnboardingStepType
}) => {
  const { t } = useTypedI18n()
  return (
    <span
      className="text-[0.75rem] font-bold text-[#505050] dark:text-[#A0A0A0] leading-[150%]"
      data-testid={
        TestSelectors.webapp.OnboardingRouteSelectors.stepNumberDisplay
      }
      data-testid-key={
        step
          ? formatTestIdKey(
              TestSelectors.webapp.OnboardingRouteSelectors
                .stepNumberDisplayKeyFormat,
              { step }
            )
          : undefined
      }
    >
      {isDefined(totalSteps)
        ? t('routes.onboarding.stepNumberOfTotalDisplay', {
            number,
            totalSteps
          })
        : t('routes.onboarding.stepNumberDisplay', { number })}
    </span>
  )
}
