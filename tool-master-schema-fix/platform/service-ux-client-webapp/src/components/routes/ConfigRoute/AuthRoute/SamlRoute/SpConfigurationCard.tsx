import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import { Heading, Paragraph, Switch, TextField } from '@/service-design-system'
import PageContentRow from '@/src/components/ui/PageContentRow'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowTitle from '@/src/components/ui/PageContentRowTitle'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const SpConfigurationCard = observer(function SpConfigurationCard() {
  const { t } = useTypedI18n()
  const { samlConfigurationStore: store } = useStores()

  return (
    <PageSection
      testIdKey={
        TestSelectors.pages.SamlRouteSelectors.spConfiguration.sectionKey
      }
    >
      <Heading
        level={2}
        variant="h5"
        testIdKey={
          TestSelectors.pages.SamlRouteSelectors.spConfiguration.titleKey
        }
      >
        {t('routes.config.saml.spConfiguration')}
      </Heading>
      <Paragraph variant="body" tone="muted">
        {t('routes.config.saml.spConfigurationDescription')}
      </Paragraph>

      <PageContentRow
        testIdKey={
          TestSelectors.pages.SamlRouteSelectors.spConfiguration.signUp
            .containerKey
        }
      >
        <PageContentRowHeader>
          <PageContentRowTitle
            className="text-base"
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration.signUp
                .titleKey
            }
          >
            {t('routes.config.saml.signupEnabled')}
          </PageContentRowTitle>
          <SectionSubtitle
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration.signUp
                .descriptionKey
            }
          >
            {t('routes.config.saml.signupEnabledDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <Switch
          aria-label={t('routes.config.saml.signupEnabled')}
          testIdKey={
            TestSelectors.pages.SamlRouteSelectors.spConfiguration.signUp
              .toggleKey
          }
          isSelected={store.signupEnabled}
          onChange={value =>
            store.spConfigFormStore.setValue('signupEnabled', value)
          }
        />
      </PageContentRow>

      <PageContentRow
        testIdKey={
          TestSelectors.pages.SamlRouteSelectors.spConfiguration
            .activateNewAccount.containerKey
        }
      >
        <PageContentRowHeader>
          <PageContentRowTitle
            className="text-base"
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration
                .activateNewAccount.titleKey
            }
          >
            {t('routes.config.saml.activateNewAccount')}
          </PageContentRowTitle>
          <SectionSubtitle
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration
                .activateNewAccount.descriptionKey
            }
          >
            {t('routes.config.saml.activateNewAccountDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <Switch
          aria-label={t('routes.config.saml.activateNewAccount')}
          testIdKey={
            TestSelectors.pages.SamlRouteSelectors.spConfiguration
              .activateNewAccount.toggleKey
          }
          isSelected={store.activateNewAccount}
          onChange={value =>
            store.spConfigFormStore.setValue('activateNewAccount', value)
          }
        />
      </PageContentRow>

      <PageContentRow
        testIdKey={
          TestSelectors.pages.SamlRouteSelectors.spConfiguration
            .signOutgoingRequests.containerKey
        }
      >
        <PageContentRowHeader>
          <PageContentRowTitle
            className="text-base"
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration
                .signOutgoingRequests.titleKey
            }
          >
            {t('routes.config.saml.signOutgoingRequests')}
          </PageContentRowTitle>
          <SectionSubtitle
            testIdKey={
              TestSelectors.pages.SamlRouteSelectors.spConfiguration
                .signOutgoingRequests.descriptionKey
            }
          >
            {t('routes.config.saml.signOutgoingRequestsDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <Switch
          aria-label={t('routes.config.saml.signOutgoingRequests')}
          testIdKey={
            TestSelectors.pages.SamlRouteSelectors.spConfiguration
              .signOutgoingRequests.toggleKey
          }
          isSelected={store.signOutgoingRequests}
          onChange={value =>
            store.spConfigFormStore.setValue('signOutgoingRequests', value)
          }
        />
      </PageContentRow>

      <PageContentRow>
        <PageContentRowHeader>
          <PageContentRowTitle className="text-base">
            {t('routes.config.saml.spEntityId')}
          </PageContentRowTitle>
          <SectionSubtitle>
            {t('routes.config.saml.spEntityIdDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <TextField
          aria-label={t('routes.config.saml.spEntityId')}
          value={store.spEntityId}
          onChange={value =>
            store.spConfigFormStore.setValue('spEntityId', value)
          }
          className="w-80"
        />
      </PageContentRow>

      <PageContentRow>
        <PageContentRowHeader>
          <PageContentRowTitle className="text-base">
            {t('routes.config.saml.serverUrl')}
          </PageContentRowTitle>
          <SectionSubtitle>
            {t('routes.config.saml.serverUrlDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <TextField
          aria-label={t('routes.config.saml.serverUrl')}
          value={store.serverUrl}
          isReadOnly
          className="w-80"
        />
      </PageContentRow>

      <PageContentRow>
        <PageContentRowHeader>
          <PageContentRowTitle className="text-base">
            {t('routes.config.saml.acsUrl')}
          </PageContentRowTitle>
          <SectionSubtitle>
            {t('routes.config.saml.acsUrlDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <TextField
          aria-label={t('routes.config.saml.acsUrl')}
          value={store.acsUrl}
          isReadOnly
          className="w-80"
        />
      </PageContentRow>

      <PageContentRow>
        <PageContentRowHeader>
          <PageContentRowTitle className="text-base">
            {t('routes.config.saml.metadataUrl')}
          </PageContentRowTitle>
          <SectionSubtitle>
            {t('routes.config.saml.metadataUrlDescription')}
          </SectionSubtitle>
        </PageContentRowHeader>
        <TextField
          aria-label={t('routes.config.saml.metadataUrl')}
          value={store.metadataUrl}
          isReadOnly
          className="w-80"
        />
      </PageContentRow>

      {store.spPublicCertificate && (
        <PageContentRow>
          <PageContentRowHeader>
            <PageContentRowTitle className="text-base">
              {t('routes.config.saml.publicCertificate')}
            </PageContentRowTitle>
            <SectionSubtitle>
              {t('routes.config.saml.publicCertificateDescription')}
            </SectionSubtitle>
          </PageContentRowHeader>
          <TextField
            aria-label={t('routes.config.saml.publicCertificate')}
            value={store.spPublicCertificate}
            isReadOnly
            className="w-full font-mono text-xs"
          />
        </PageContentRow>
      )}
    </PageSection>
  )
})
