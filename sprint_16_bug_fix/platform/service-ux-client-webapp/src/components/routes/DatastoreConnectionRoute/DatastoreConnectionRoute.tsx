import { ExternalLink } from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type { OnboardingStepProps } from '@/src/types/OnboardingStepRef'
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
  const { datastoreConnectionStore, onboardingStore } = useStores()

  // Track reconnection mode separately from wizard interface
  const isReconnectionMode = onboardingStore.isReconnectionMode
  const showWizardInterface = isOnboarding

  useEffect(() => {
    // Load connection status on mount
    datastoreConnectionStore.loadConnectionData()
  }, [datastoreConnectionStore])

  if (!datastoreConnectionStore.isInitialized) {
    return (
      <PageContentLoading>
        <DatastoreConnectionLoadingSkeleton />
      </PageContentLoading>
    )
  }

  const handleSave = async () => {
    await datastoreConnectionStore.applyConfiguration()
  }

  return (
    <PageContent>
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
                />
              )
            }}
          />
        }
        maxWidth={null}
        showStatus={false}
        isSaveButtonDisabled={datastoreConnectionStore.isSaveButtonDisabled}
        isSaving={datastoreConnectionStore.isApplying}
        hideSaveButton={showWizardInterface}
        handleSave={handleSave}
      />

      <PageContentBody>
        {/* Configuration Form */}
        <DatastoreConfigurationForm />
      </PageContentBody>

      {isOnboarding && currentStep && (
        <OnboardingStepPager
          currentStep={currentStep}
          validateStep={datastoreConnectionStore.handleOnboardingValidation}
          saveStep={datastoreConnectionStore.handleOnboardingSave}
          hasUnsavedChanges={datastoreConnectionStore.hasUnsavedChangesForStep}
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
