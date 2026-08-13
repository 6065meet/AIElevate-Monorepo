import { observer } from 'mobx-react-lite'
import {
  Button,
  Cell,
  Column,
  Heading,
  Row,
  Table,
  TableBody,
  TableHeader,
  Text
} from '@/service-design-system'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { handleDeleteProvider } from './handlers'

export const IdentityProviderTable = observer(function IdentityProviderTable() {
  const { t } = useTypedI18n()
  const { samlConfigurationStore, samlIdentityProviderStore: store } =
    useStores()
  const providers = store.providers

  return (
    <PageSection>
      <div className="flex items-center justify-between">
        <Heading level={2} variant="h5">
          {t('routes.config.saml.identityProviders')}
        </Heading>
        <Button
          onPress={() => {
            store.resetTransientState()
            samlConfigurationStore.openCreateProviderDrawer()
          }}
        >
          {t('routes.config.saml.addProvider')}
        </Button>
      </div>

      <Table aria-label={t('routes.config.saml.identityProvidersTable')}>
        <TableHeader>
          <Row>
            <Column isRowHeader>{t('routes.config.saml.providerName')}</Column>
            <Column>{t('routes.config.saml.entityId')}</Column>
            <Column>{t('routes.config.saml.status')}</Column>
            <Column>{t('routes.config.saml.actions')}</Column>
          </Row>
        </TableHeader>
        <TableBody>
          {providers.length === 0 ? (
            <Row>
              <Cell>{t('routes.config.saml.noProviders')}</Cell>
              <Cell />
              <Cell />
              <Cell />
            </Row>
          ) : (
            providers.map(provider => (
              <Row key={provider.id}>
                <Cell>{provider.name}</Cell>
                <Cell className="font-mono text-xs">{provider.entity_id}</Cell>
                <Cell>
                  <Text
                    variant="inherit"
                    tone={provider.enabled ? 'success' : 'muted'}
                    className="text-xs font-medium"
                  >
                    {provider.enabled
                      ? t('routes.config.saml.enabled')
                      : t('routes.config.saml.disabled')}
                  </Text>
                </Cell>
                <Cell>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onPress={() => {
                        store.resetTransientState()
                        samlConfigurationStore.openEditProviderDrawer(provider)
                      }}
                    >
                      {t('routes.config.saml.edit')}
                    </Button>
                    <RemoveButton
                      onClick={() => handleDeleteProvider(store, provider)()}
                      isDisabled={store.isDeleting}
                    />
                  </div>
                </Cell>
              </Row>
            ))
          )}
        </TableBody>
      </Table>
    </PageSection>
  )
})
