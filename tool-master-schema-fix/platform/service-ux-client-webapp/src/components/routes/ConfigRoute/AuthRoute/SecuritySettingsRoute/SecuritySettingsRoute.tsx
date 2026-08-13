import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Loader } from '@/src/components/ui/Loader'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { IPAllowListSection } from './IPAllowListSection'
import { LoadingSkeletons } from './LoadingSkeletons'
import { TrustedDomainListSection } from './TrustedDomainListSection'

export default observer(function SecuritySettingsRoute() {
  const { t } = useTypedI18n()
  const { securitySettingsStore: store } = useStores()
  const { toast } = useToast()

  useEffect(() => {
    store.init()
  }, [store])

  // Helper to focus on the first invalid field using store method
  const focusFirstInvalidField = () => {
    store.focusFirstInvalidField()
  }
  const handleLeave = async () => {
    await store.handleLeaveWithoutSaving()
  }

  const handleSave = () => {
    store.handleSave({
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

  const isSaving = store.saveLoader.isLoading

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.securitySettings.title'),
        navigation: '/config/security-settings'
      }}
    >
      <Loader
        stores={store.loader}
        throwOnError
        forceLoading={!store.isInitialized}
        loadingComponent={
          <PageContentLoading>
            <LoadingSkeletons />
          </PageContentLoading>
        }
      >
        <PageContent
          testIdKey={
            TestSelectors.pages.SecuritySettingsRouteSelectors.containerKey
          }
        >
          <LoginSettingsHeader
            title={t('routes.config.securitySettings.title')}
            instructions={t('routes.config.securitySettings.description')}
            isSaving={isSaving}
            isInitialized={store.isInitialized}
            hideSaveButton={false}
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
        </PageContent>
      </Loader>
    </Page>
  )
})
