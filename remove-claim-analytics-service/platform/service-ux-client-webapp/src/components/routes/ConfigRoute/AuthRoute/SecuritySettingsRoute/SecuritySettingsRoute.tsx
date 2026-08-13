import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useOnboardingConfirmation } from '@/src/hooks/useOnboardingConfirmation'
import { useSecuritySettingsLoader } from '@/src/hooks/useSecuritySettingsLoader'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { usePostSecuritySettingsQuery } from '@/src/queries/usePostSecuritySettingsQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type {
  OnboardingStepProps,
  OnboardingStepValidationResult
} from '@/src/types/OnboardingStepRef'
import OnboardingStepPager from '../../../OnboardingRoute/OnboardingStepPager'
import { IPAllowListSection } from './IPAllowListSection'
import { LoadingSkeletons } from './LoadingSkeletons'
import { TrustedDomainListSection } from './TrustedDomainListSection'

export default observer(function SecuritySettingsRoute(
  props: OnboardingStepProps
) {
  const { isOnboarding = false, currentStep } = props
  const { t } = useTypedI18n()
  const { isLoading, isError, error, store } = useSecuritySettingsLoader()
  const { mutate: saveSettings, isPending: isSaving } =
    usePostSecuritySettingsQuery()
  const { toast } = useToast()
  const { createShowConfirm } = useOnboardingConfirmation()

  useEffect(() => {
    if (isError && error) {
      throw error
    }
  }, [isError, error])

  // Helper to focus on the first invalid field using store method
  const focusFirstInvalidField = () => {
    store.focusFirstInvalidField()
  }
  const handleLeave = async () => {
    await store.handleLeaveWithoutSaving()
  }

  // Onboarding step validation function
  const validateOnboardingStep =
    async (): Promise<OnboardingStepValidationResult> => {
      return store.handleOnboardingValidation({
        showConfirm: createShowConfirm(),
        focusFirstInvalidField
      })
    }

  // Onboarding step save function
  const handleOnboardingSaveStep = async (): Promise<boolean> => {
    return store.handleOnboardingSave({
      saveSettings,
      toast,
      focusFirstInvalidField
    })
  }

  // Onboarding step unsaved changes check function
  const hasUnsavedChangesStep = (): boolean => {
    return store.hasUnsavedChangesForStep()
  }

  const handleSave = async () => {
    await store.handleSave({
      toast,
      focusFirstInvalidField
    })
  }

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (store.unsavedChanges) {
        e.preventDefault()
        e.returnValue = ''
        return ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [store.unsavedChanges])

  if (isLoading) {
    return (
      <PageContentLoading>
        <LoadingSkeletons />
      </PageContentLoading>
    )
  }

  return (
    <Page
      breadcrumb={
        isOnboarding
          ? undefined
          : {
              label: t('routes.config.securitySettings.title'),
              navigation: ROUTES.SECURITY_SETTINGS
            }
      }
    >
      <PageContent
        testIdKey={
          TestSelectors.pages.SecuritySettingsRouteSelectors.containerKey
        }
      >
        {isOnboarding && (
          <title>
            {t('routes.onboarding.documentTitleFormat', {
              stepTitle: t('routes.config.securitySettings.title')
            })}
          </title>
        )}
        <LoginSettingsHeader
          title={t('routes.config.securitySettings.title')}
          instructions={t('routes.config.securitySettings.description')}
          isSaveButtonDisabled={!store.isInitialized || !store.unsavedChanges}
          isSaving={isSaving}
          hideSaveButton={isOnboarding}
          handleSave={handleSave}
          hideStatusAndProtocol={true}
          testIdKey={
            TestSelectors.pages.SecuritySettingsRouteSelectors
              .loginSettingsHeaderKey
          }
        />
        <PageContentBody>
          {/* IP Allow List */}
          <IPAllowListSection />

          {/* Trusted Domain List */}
          <TrustedDomainListSection />
        </PageContentBody>
        <UnsavedChangesPrompt
          hasUnsavedChanges={store.unsavedChanges}
          onLeave={handleLeave}
        />
        {isOnboarding && currentStep && (
          <OnboardingStepPager
            currentStep={currentStep}
            validateStep={validateOnboardingStep}
            saveStep={handleOnboardingSaveStep}
            hasUnsavedChanges={hasUnsavedChangesStep}
          />
        )}
      </PageContent>
    </Page>
  )
})
