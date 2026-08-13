import { useNavigate, useSearch } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { OnboardingRouteSelectors } from '@/library-common-resources/testing/selectors/webapp'
import { LoadingAnimation } from '@/service-design-system'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import PageContent from '../../ui/PageContent'
import MagicLinkRoute from '../ConfigRoute/AuthRoute/MagicLinkRoute/MagicLinkRoute'
import SecuritySettingsRoute from '../ConfigRoute/AuthRoute/SecuritySettingsRoute/SecuritySettingsRoute'
import { DatastoreConnectionRoute } from '../DatastoreConnectionRoute'
import EhrConnectionRoute from '../EhrConnectionRoute/EhrConnectionRoute'
import InviteUsersRoute from '../InviteUsersRoute/InviteUsersRoute'
import { CompletionDialog, WelcomeDialog } from './dialogs'

const OnboardingRoute = observer(() => {
  const { step } = useSearch({
    strict: false
  })
  const { onboardingStore } = useStores()
  const navigate = useNavigate()
  const { info } = useDebugLog()
  // Get the step entity based on the step from the search params, or else from the currentStep property of the onboardingStore.
  const stepEntity = step
    ? onboardingStore.getStep(step)
    : onboardingStore.bookmarkedStep
  // To be sure we only show a step if it is enabled for the user, we use the getEnabledStepForUser method. This way the useEffect below will redirect to the proper step if the step in the url is not enabled for the user.
  const currentStep = stepEntity
    ? onboardingStore.getEnabledStepForUser(stepEntity)
    : undefined

  // Update store with current step from search params to make showWelcomeDialog reactive
  useEffect(() => {
    onboardingStore.setCurrentStepFromSearchParams(step || null)
  }, [step, onboardingStore])

  useEffect(() => {
    if (!currentStep) return
    if (onboardingStore.isNoneCompleted && !step) return

    if (onboardingStore.isCompleted) {
      info(`all steps are completed, navigating to completion step`)
      navigate({
        to: ROUTES.ONBOARDING,
        search: { complete: true },
        replace: true
      })
      return
    }
    if (step !== currentStep.step) {
      info(`step is not matching, navigating to ${currentStep.step} step`)
      navigate({
        to: ROUTES.ONBOARDING,
        search: { step: currentStep?.step || undefined },
        replace: true
      })
    }
  }, [
    step,
    currentStep,
    onboardingStore.isNoneCompleted,
    onboardingStore.isCompleted,
    navigate,
    info
  ])

  // Clear validation errors when the step changes
  useEffect(() => {
    onboardingStore.clearValidationError()
  }, [currentStep?.step, onboardingStore])

  if (!currentStep) {
    info(
      `No step found for ${step}, should redirect to first incomplete step or the last step if all are completed`
    )
    return (
      <PageContent>
        <LoadingAnimation
          block="screen"
          data-testid={OnboardingRouteSelectors.redirectingStep}
        />
      </PageContent>
    )
  }

  // Helper to render step component
  const renderStepComponent = () => {
    const stepEnum = currentStep.step

    switch (stepEnum) {
      case 'datastore_connection':
        return (
          <DatastoreConnectionRoute
            isOnboarding={true}
            currentStep={currentStep}
          />
        )
      case 'magiclink':
        return <MagicLinkRoute isOnboarding={true} currentStep={currentStep} />
      case 'security_settings':
        return (
          <SecuritySettingsRoute
            isOnboarding={true}
            currentStep={currentStep}
          />
        )
      case 'create_organization':
        return (
          <EhrConnectionRoute isOnboarding={true} currentStep={currentStep} />
        )
      case 'invite_users':
        return (
          <InviteUsersRoute isOnboarding={true} currentStep={currentStep} />
        )
      default: {
        const _exhaustiveCheck: never = stepEnum
        throw new Error(`Unknown step: ${stepEnum}`)
      }
    }
  }

  return (
    <>
      {renderStepComponent()}
      <WelcomeDialog />
      <CompletionDialog />
      {/* Show loading animation as overlay when needed */}
      {onboardingStore.showLoadingAnimation && (
        <div key="onboarding-loading-animation">
          <LoadingAnimation
            block="parent"
            data-testid={OnboardingRouteSelectors.loadingAnimation}
          />
        </div>
      )}
    </>
  )
})

export default OnboardingRoute
