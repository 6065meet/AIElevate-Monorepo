import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { Alert, Button, Skeleton } from '@/service-design-system'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleLoadConfiguration, handleLoadProviders } from './handlers'
import { IdentityProviderDrawer } from './IdentityProviderDrawer'
import { IdentityProviderTable } from './IdentityProviderTable'
import { RoleMappingEditor } from './RoleMappingEditor'
import { SpConfigurationCard } from './SpConfigurationCard'

export default observer(function SamlRoute() {
  const { t } = useTypedI18n()
  const { samlConfigurationStore, samlIdentityProviderStore } = useStores()

  useEffect(() => {
    handleLoadConfiguration(samlConfigurationStore)()
    handleLoadProviders(samlIdentityProviderStore)()
  }, [samlConfigurationStore, samlIdentityProviderStore])

  if (samlConfigurationStore.isLoading) {
    return (
      <PageContentLoading>
        <div className="flex flex-col space-y-4 mt-4">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </PageContentLoading>
    )
  }

  if (!samlConfigurationStore.isLoaded) {
    return (
      <Page
        breadcrumb={{
          label: t('routes.config.saml.title'),
          navigation: '/config/saml'
        }}
      >
        <PageContent>
          <PageContentBody>
            <Alert variant="error">
              {samlConfigurationStore.errorMessage ??
                t('routes.config.saml.loadError')}
            </Alert>
            <Button
              variant="outline"
              onPress={handleLoadConfiguration(samlConfigurationStore)}
            >
              {t('routes.config.saml.retry')}
            </Button>
          </PageContentBody>
        </PageContent>
      </Page>
    )
  }

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.saml.title'),
        navigation: '/config/saml'
      }}
    >
      <PageContent>
        {samlConfigurationStore.errorMessage && (
          <Alert variant="error">{samlConfigurationStore.errorMessage}</Alert>
        )}
        {samlIdentityProviderStore.errorMessage && (
          <Alert variant="error">
            {samlIdentityProviderStore.errorMessage}
          </Alert>
        )}
        <LoginSettingsHeader
          title={t('routes.config.saml.pageTitle')}
          instructions={t('routes.config.saml.subtitle')}
          isStatusEnabled={samlConfigurationStore.active}
          isSaveButtonDisabled={
            !samlConfigurationStore.hasUnsavedChanges ||
            samlConfigurationStore.isSaving
          }
          isSaving={samlConfigurationStore.isSaving}
          isInitialized={samlConfigurationStore.isLoaded}
          protocol={t('routes.config.status.authMethods.samlProtocol')}
          handleSave={() => samlConfigurationStore.saveSpConfiguration()}
          testIdKey="saml-settings-header"
        />

        <PageContentBody>
          <SpConfigurationCard />
          <RoleMappingEditor />
          <IdentityProviderTable />
        </PageContentBody>

        <IdentityProviderDrawer />
        <UnsavedChangesPrompt
          hasUnsavedChanges={samlConfigurationStore.hasUnsavedChanges}
          onLeave={() => samlConfigurationStore.discardUnsavedChanges()}
        />
      </PageContent>
    </Page>
  )
})
