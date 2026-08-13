import { useNavigate } from '@tanstack/react-router'
import { ArrowRightIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Dialog } from '@/service-design-system'
import { TextWithOnPremTag } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { OnboardingStepsList } from '../OnboardingStepsList'
import { OnboardingModalHeading } from './shared'

export const WelcomeDialog = observer(() => {
  const { onboardingStore } = useStores()
  const { t } = useTypedI18n()
  const navigate = useNavigate()

  if (!onboardingStore.showWelcomeDialog) {
    return null
  }

  const allSteps = onboardingStore.steps
  const currentStep = onboardingStore.bookmarkedStep

  // each step is around 112px tall, so we can calculate the height of the dialog based on the number of steps
  const stepHeight = 112
  const baseHeight = 200
  const maxDialogHeight = Math.floor(baseHeight + allSteps.length * stepHeight)

  return (
    <>
      <title>
        {t('routes.onboarding.documentTitleFormat', {
          stepTitle: t('routes.onboarding.welcome.documentTitle')
        })}
      </title>
      <Dialog
        className="w-[95vw] max-w-[40rem] h-[95vh] max-h-[95vh]"
        style={{ maxHeight: `${maxDialogHeight}px` }}
        isOpen={true}
        closeButton={false}
        isDismissable={false}
        modal={true}
        contentWrapper={{ className: 'flex flex-col overflow-auto h-full' }}
        title={
          <OnboardingModalHeading
            title={
              <TextWithOnPremTag>
                <span
                  data-testid={
                    TestSelectors.webapp.OnboardingWelcomeDialogSelectors.title
                  }
                >
                  {t('routes.onboarding.welcome.title')}
                </span>
              </TextWithOnPremTag>
            }
            description={t('routes.onboarding.welcome.description')}
          />
        }
        footerContent={
          <div>
            {/* Get Started button */}
            <Button
              data-testid={
                TestSelectors.webapp.OnboardingWelcomeDialogSelectors
                  .getStartedButton
              }
              onClick={() =>
                navigate({
                  to: ROUTES.ONBOARDING,
                  search: { step: currentStep?.step }
                })
              }
              variant="secondary"
              size="lg"
              className="w-full"
              iconAfter={<ArrowRightIcon />}
            >
              {t('routes.onboarding.welcome.getStarted')}
            </Button>
          </div>
        }
      >
        <OnboardingStepsList
          steps={allSteps}
          showDescriptions={true}
          showCompletedState={false}
          testIdKey={
            TestSelectors.webapp.OnboardingWelcomeDialogSelectors.stepListKey
          }
        />
      </Dialog>
    </>
  )
})
