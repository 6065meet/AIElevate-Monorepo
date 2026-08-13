import { OnboardingRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { isDefined } from '@/library-common-resources/utils/predicates'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const OnboardingStepNumberDisplay = ({
  number,
  totalSteps
}: {
  number: number
  totalSteps?: number
}) => {
  const { t } = useTypedI18n()
  return (
    <span
      className="text-[0.75rem] font-bold text-[#505050] dark:text-[#A0A0A0] leading-[150%]"
      data-testid={OnboardingRouteSelectors.stepNumberDisplay}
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
