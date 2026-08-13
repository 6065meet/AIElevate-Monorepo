import { useNavigate } from '@tanstack/react-router'
import { ArrowRightIcon, PartyPopperIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Dialog,
  LoadingAnimation,
  Paragraph
} from '@/service-design-system'
import { TextWithOnPremTag } from '@/src/components/common'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { OnboardingStepsList } from '../OnboardingStepsList'
import { OnboardingModalHeading } from './shared'

export const CompletionDialog = observer(() => {
  const { onboardingStore } = useStores()
  const { t } = useTypedI18n()
  const navigate = useNavigate()
  const [isNavigating, setIsNavigating] = useState(false)

  if (!onboardingStore.showCompletionDialog) {
    return null
  }

  const allSteps = onboardingStore.steps

  // each step is 70px tall, so we can calculate the height of the dialog based on the number of steps
  const stepHeight = 90
  const baseHeight = 360
  const maxDialogHeight = Math.floor(baseHeight + allSteps.length * stepHeight)

  return (
    <>
      <title>
        {t('routes.onboarding.documentTitleFormat', {
          stepTitle: t('routes.onboarding.completion.documentTitle')
        })}
      </title>
      <Dialog
        data-testid={
          TestSelectors.webapp.OnboardingCompletionDialogSelectors.dialog
        }
        aria-label={t('routes.onboarding.completion.title')}
        className="w-[95vw] max-w-[40rem] h-[95vh] max-h-[95vh] relative"
        style={{ maxHeight: `${maxDialogHeight}px` }}
        isOpen={true}
        closeButton={false}
        isDismissable={false}
        modal={true}
        contentWrapper={{ className: 'flex flex-col overflow-auto h-full' }}
        title={
          <OnboardingModalHeading
            icon={<PartyPopperIcon className="size-[2.08438rem]" />}
            title={
              <TextWithOnPremTag>
                {t('routes.onboarding.completion.title')}
              </TextWithOnPremTag>
            }
            description={t('routes.onboarding.completion.description')}
          />
        }
        footerContent={
          <div className="flex flex-col gap-4">
            {/* Instructions */}
            <Paragraph
              data-testid={
                TestSelectors.webapp.OnboardingCompletionDialogSelectors
                  .instructions
              }
            >
              <TypedTrans i18nKey="routes.onboarding.completion.instructions" />
            </Paragraph>
            <div className="flex gap-4 justify-end">
              <div>
                {/* Go to Login Page button */}
                <Button
                  testIdKey={
                    TestSelectors.webapp.OnboardingCompletionDialogSelectors
                      .goToLoginButtonKey
                  }
                  onClick={async () => {
                    setIsNavigating(true)
                    const shouldNavigate =
                      await onboardingStore.handleGoToLoginClick()
                    if (shouldNavigate) {
                      navigate({ to: ROUTES.LOGIN, replace: true })
                    } else setIsNavigating(false)
                  }}
                  variant="secondary"
                  size="lg"
                  className="w-full"
                  iconAfter={
                    isNavigating ? (
                      <span className="w-4 h-4 inline-block">
                        <LoadingAnimation
                          testIdKey={
                            TestSelectors.webapp
                              .OnboardingCompletionDialogSelectors
                              .navigatingToLoginKey
                          }
                        />
                      </span>
                    ) : (
                      <ArrowRightIcon />
                    )
                  }
                  isDisabled={isNavigating}
                >
                  {t('routes.onboarding.completion.goToLoginPage')}
                </Button>
              </div>
            </div>
          </div>
        }
      >
        <OnboardingStepsList
          steps={allSteps}
          showDescriptions={false}
          showCompletedState={true}
          testIdKey={
            TestSelectors.webapp.OnboardingCompletionDialogSelectors.stepListKey
          }
        />
      </Dialog>
    </>
  )
})
