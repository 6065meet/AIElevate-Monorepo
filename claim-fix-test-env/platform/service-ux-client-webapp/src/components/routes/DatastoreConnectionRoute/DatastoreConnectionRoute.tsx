import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { ExternalLink } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import { SiteMode } from '@/src/enums/SiteMode'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
import PageNotFound from '../../ui/PageNotFound'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager'
import { DatastoreConfigurationForm } from './DatastoreConfigurationForm'
import DatastoreConnectionLoadingSkeleton from './DatastoreConnectionLoadingSkeleton'
import {
  BootstrapDialog,
  DatastoreReconnectModal,
  DatastoreUpdatedModal
} from './dialogs'

export default observer(function DatastoreConnectionRoute(
  props: OnboardingStepProps
) {
  const { isOnboarding = false, currentStep } = props
  const { t } = useTypedI18n()
  const { datastoreConnectionStore, onboardingStore, rootStore } = useStores()
  const siteMode = rootStore.siteMode

  // Track reconnection mode separately from wizard interface
  const isReconnectionMode = onboardingStore.isReconnectionMode
  const showWizardInterface = isOnboarding
  const isAllowed =
    siteMode === SiteMode.ONBOARDING || siteMode === SiteMode.RECONNECTION

  useEffect(() => {
    // Load connection status on mount
    datastoreConnectionStore.loadConnectionData()
    // Reset editing mode and clear test results on mount
    datastoreConnectionStore.resetEditingState()
  }, [datastoreConnectionStore])

  if (!isAllowed) {
    return <PageNotFound />
  }

  if (!datastoreConnectionStore.isInitialized) {
    return (
      <PageContentLoading>
        <DatastoreConnectionLoadingSkeleton />
      </PageContentLoading>
    )
  }

  return (
    <PageContent
      testIdKey={
        TestSelectors.pages.DatastoreConnectionRouteSelectors.containerKey
      }
    >
      {showWizardInterface && (
        <title>
          {t('routes.onboarding.documentTitleFormat', {
            stepTitle: t('routes.config.datastoreConnection.title')
          })}
        </title>
      )}

      {isReconnectionMode && (
        <title>
          {t('routes.config.datastoreConnection.reconnection.documentTitle')}
        </title>
      )}

      <LoginSettingsHeader
        title={t('routes.config.datastoreConnection.title')}
        instructions={
          <TypedTrans
            i18nKey="routes.config.datastoreConnection.description"
            components={{
              1: (
                <ExternalLink
                  href="https://docs.ailevate.com/docs/initial-onboarding"
                  variant="inline-link"
                  iconAfter={null}
                  testIdKey="initial-onboarding"
                />
              )
            }}
          />
        }
        maxWidth={null}
        showStatus={false}
        isSaveButtonDisabled={datastoreConnectionStore.isSaveButtonDisabled}
        isSaving={
          datastoreConnectionStore.isApplying ||
          datastoreConnectionStore.isReloading
        }
        hideSaveButton={showWizardInterface}
        handleSave={datastoreConnectionStore.handleSave}
        testIdKey={
          TestSelectors.pages.DatastoreConnectionRouteSelectors
            .loginSettingsHeaderKey
        }
      />

      <PageContentBody
        testIdKey={
          TestSelectors.pages.DatastoreConnectionRouteSelectors
            .pageContentBodyKey
        }
      >
        {/* Configuration Form */}
        <DatastoreConfigurationForm />
      </PageContentBody>

      {isOnboarding && currentStep && (
        <OnboardingStepPager
          currentStep={currentStep}
          validateStep={datastoreConnectionStore.handleOnboardingValidation}
          saveStep={datastoreConnectionStore.handleOnboardingSave}
          hasUnsavedChanges={datastoreConnectionStore.hasUnsavedChangesForStep}
          testIdKey={
            TestSelectors.pages.DatastoreConnectionRouteSelectors
              .onboardingStepPagerKey
          }
        />
      )}

      {/* Reconnect Modal */}
      <DatastoreReconnectModal />

      {/* Bootstrap Dialog */}
      <BootstrapDialog isOnboarding={isOnboarding} />

      {/* Datastore Updated Modal */}
      <DatastoreUpdatedModal />
    </PageContent>
  )
})
