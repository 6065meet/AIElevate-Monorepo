import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  FormContainer,
  FormRow,
  Heading,
  Paragraph,
  Switch,
  Text,
  TextField
} from '@/service-design-system'
import Drawer from '@/src/components/common/Drawer'
import {
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter
} from '@/src/components/ui/DrawerLayout'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import {
  handleImportMetadata,
  handleSaveProvider,
  handleTestConnection,
  handleTestSuccess
} from './handlers'

export const IdentityProviderDrawer = observer(
  function IdentityProviderDrawer() {
    const { t } = useTypedI18n()
    const { samlConfigurationStore, samlIdentityProviderStore: idpStore } =
      useStores()
    const [configurationMode, setConfigurationMode] = useState<
      'import' | 'manual'
    >('import')

    const providerId = samlConfigurationStore.idpDrawerStore.data?.providerId
    const isEditing = providerId !== undefined
    const isDrawerOpen = samlConfigurationStore.idpDrawerStore.isOpen
    const formStore = samlConfigurationStore.idpFormStore
    const isSaving = idpStore.isSaving
    const hasImported = idpStore.importResult !== null
    const isTesting = idpStore.testState === 'testing'
    const testError = idpStore.testError
    const testErrorMessage =
      testError === 'unknown_error'
        ? t('routes.config.saml.testError')
        : testError === 'popup_blocked'
          ? t('routes.config.saml.testErrorPopupBlocked')
          : testError === 'popup_closed'
            ? t('routes.config.saml.testErrorPopupClosed')
            : testError === 'timeout'
              ? t('routes.config.saml.testErrorTimeout')
              : testError
    const handleClose = () => {
      idpStore.resetTransientState()
      samlConfigurationStore.closeProviderDrawer()
      setConfigurationMode('import')
    }

    useEffect(() => {
      if (isDrawerOpen) {
        setConfigurationMode(isEditing ? 'manual' : 'import')
      }
    }, [isDrawerOpen, isEditing])

    return (
      <Drawer
        drawerStore={samlConfigurationStore.idpDrawerStore}
        showHeader={false}
      >
        {/* Header with close button on the same line */}
        <div className="flex items-center justify-between pt-6 pb-4 px-6 border-b border-token-base-border">
          <Heading level={2} variant="h4" className="mb-0">
            {isEditing
              ? t('routes.config.saml.editProvider')
              : t('routes.config.saml.addProvider')}
          </Heading>
          <DrawerCloseButton onPress={handleClose} isDisabled={isSaving} />
        </div>

        {/* Scrollable form content */}
        <DrawerContent>
          {idpStore.errorMessage && (
            <Alert variant="error" className="mx-6 mt-6">
              {idpStore.errorMessage}
            </Alert>
          )}
          <FormContainer id={formStore.validationScopeId} isDisabled={isSaving}>
            <FormRow>
              <TextField
                label={t('routes.config.saml.providerName')}
                description={t('routes.config.saml.providerNameDescription')}
                placeholder={t('routes.config.saml.providerNamePlaceholder')}
                value={formStore.getValue('name')}
                onChange={v => formStore.setValue('name', v)}
                isRequired={formStore.isRequired('name')}
                isInvalid={formStore.isInvalid('name')}
                errorMessage={formStore.getErrorMessage('name') ?? undefined}
                autoFocus
              />
            </FormRow>

            <FormRow>
              <div>
                <span className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  {t('routes.config.saml.enabled')}
                </span>
                <Paragraph variant="body" tone="muted" className="mt-1">
                  {t('routes.config.saml.enabledDescription')}
                </Paragraph>
                <div className="mt-2">
                  <Switch
                    isSelected={formStore.getValue('enabled')}
                    onChange={v => formStore.setValue('enabled', v)}
                  >
                    {formStore.getValue('enabled')
                      ? t('common.status.enabled')
                      : t('common.status.disabled')}
                  </Switch>
                </div>
              </div>
            </FormRow>

            {/* Mode selector */}
            <FormRow>
              <div className="flex gap-1">
                <Button
                  variant={configurationMode === 'import' ? 'outline' : 'ghost'}
                  size="sm"
                  onPress={() => setConfigurationMode('import')}
                  aria-pressed={configurationMode === 'import'}
                >
                  {t('routes.config.saml.importXmlMode')}
                </Button>
                <Button
                  variant={configurationMode === 'manual' ? 'outline' : 'ghost'}
                  size="sm"
                  onPress={() => setConfigurationMode('manual')}
                  aria-pressed={configurationMode === 'manual'}
                >
                  {t('routes.config.saml.manualMode')}
                </Button>
              </div>
            </FormRow>

            {/* Import XML mode — URL field + Import button */}
            {configurationMode === 'import' && !hasImported && (
              <>
                <FormRow>
                  <TextField
                    label={t('routes.config.saml.importMetadataUrl')}
                    description={t(
                      'routes.config.saml.importMetadataUrlDescription'
                    )}
                    placeholder={t(
                      'routes.config.saml.importMetadataUrlPlaceholder'
                    )}
                    value={formStore.getValue('metadataUrl')}
                    onChange={v => formStore.setValue('metadataUrl', v)}
                  />
                </FormRow>
                <FormRow>
                  <div className="flex justify-end">
                    <Button
                      onPress={handleImportMetadata(
                        samlConfigurationStore,
                        idpStore
                      )}
                      isDisabled={
                        !formStore.getValue('metadataUrl')?.trim() ||
                        idpStore.isImporting
                      }
                    >
                      {t('routes.config.saml.import')}
                    </Button>
                  </div>
                </FormRow>
              </>
            )}

            {/* Import XML mode — read-only fields after import */}
            {configurationMode === 'import' && hasImported && (
              <>
                <FormRow>
                  <div className="border border-token-base-border rounded p-3 bg-token-neutral-bg-50 text-sm">
                    <div>
                      {t('routes.config.saml.entityId')}:{' '}
                      {idpStore.importResult?.entity_id}
                    </div>
                    <div>
                      {t('routes.config.saml.ssoUrl')}:{' '}
                      {idpStore.importResult?.sso_url}
                    </div>
                    {idpStore.importResult?.slo_url && (
                      <div>
                        {t('routes.config.saml.sloUrl')}:{' '}
                        {idpStore.importResult.slo_url}
                      </div>
                    )}
                  </div>
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.entityId')}
                    description={t('routes.config.saml.entityIdDescription')}
                    value={formStore.getValue('entityId')}
                    isReadOnly
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.ssoUrl')}
                    description={t('routes.config.saml.ssoUrlDescription')}
                    value={formStore.getValue('ssoUrl')}
                    isReadOnly
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.sloUrl')}
                    description={t('routes.config.saml.sloUrlDescription')}
                    value={formStore.getValue('sloUrl')}
                    isReadOnly
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.certificate')}
                    description={t('routes.config.saml.certificateDescription')}
                    value={formStore.getValue('certificate')}
                    textArea
                    controlProps={{ rows: 6 }}
                    isReadOnly
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.caCertificate')}
                    description={t(
                      'routes.config.saml.caCertificateDescription'
                    )}
                    value={formStore.getValue('caCertificate')}
                    textArea
                    controlProps={{ rows: 6 }}
                    isReadOnly
                  />
                </FormRow>

                <FormRow>
                  <Button
                    variant="outline"
                    onPress={() => setConfigurationMode('manual')}
                  >
                    {t('routes.config.saml.edit')}
                  </Button>
                </FormRow>
              </>
            )}

            {/* Manual mode — all fields editable */}
            {configurationMode === 'manual' && (
              <>
                <FormRow>
                  <TextField
                    label={t('routes.config.saml.entityId')}
                    description={t('routes.config.saml.entityIdDescription')}
                    placeholder={t('routes.config.saml.entityIdPlaceholder')}
                    value={formStore.getValue('entityId')}
                    onChange={v => formStore.setValue('entityId', v)}
                    isRequired={formStore.isRequired('entityId')}
                    isInvalid={formStore.isInvalid('entityId')}
                    errorMessage={
                      formStore.getErrorMessage('entityId') ?? undefined
                    }
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.ssoUrl')}
                    description={t('routes.config.saml.ssoUrlDescription')}
                    placeholder={t('routes.config.saml.ssoUrlPlaceholder')}
                    value={formStore.getValue('ssoUrl')}
                    onChange={v => formStore.setValue('ssoUrl', v)}
                    isRequired={formStore.isRequired('ssoUrl')}
                    isInvalid={formStore.isInvalid('ssoUrl')}
                    errorMessage={
                      formStore.getErrorMessage('ssoUrl') ?? undefined
                    }
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.sloUrl')}
                    description={t('routes.config.saml.sloUrlDescription')}
                    placeholder={t('routes.config.saml.sloUrlPlaceholder')}
                    value={formStore.getValue('sloUrl')}
                    onChange={v => formStore.setValue('sloUrl', v)}
                    isInvalid={formStore.isInvalid('sloUrl')}
                    errorMessage={
                      formStore.getErrorMessage('sloUrl') ?? undefined
                    }
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.certificate')}
                    description={t('routes.config.saml.certificateDescription')}
                    placeholder={t('routes.config.saml.certificatePlaceholder')}
                    value={formStore.getValue('certificate')}
                    onChange={v => formStore.setValue('certificate', v)}
                    isRequired={formStore.isRequired('certificate')}
                    isInvalid={formStore.isInvalid('certificate')}
                    errorMessage={
                      formStore.getErrorMessage('certificate') ?? undefined
                    }
                    textArea
                    controlProps={{ rows: 6 }}
                  />
                </FormRow>

                <FormRow>
                  <TextField
                    label={t('routes.config.saml.caCertificate')}
                    description={t(
                      'routes.config.saml.caCertificateDescription'
                    )}
                    placeholder={t(
                      'routes.config.saml.caCertificatePlaceholder'
                    )}
                    value={formStore.getValue('caCertificate')}
                    onChange={v => formStore.setValue('caCertificate', v)}
                    isInvalid={formStore.isInvalid('caCertificate')}
                    errorMessage={
                      formStore.getErrorMessage('caCertificate') ?? undefined
                    }
                    textArea
                    controlProps={{ rows: 6 }}
                  />
                </FormRow>
              </>
            )}
          </FormContainer>
        </DrawerContent>

        {/* Sticky footer */}
        <DrawerFooter className="flex justify-end gap-2">
          {testError && (
            <Text
              variant="inherit"
              tone="error"
              className="text-sm mr-auto self-center"
            >
              {testErrorMessage}
            </Text>
          )}
          {idpStore.testState === 'success' && (
            <Text
              variant="inherit"
              tone="success"
              className="text-sm mr-auto self-center"
            >
              {t('routes.config.saml.testSuccess')}
            </Text>
          )}
          <Button
            variant="outline"
            onPress={handleClose}
            isDisabled={isSaving || isTesting}
          >
            {t('routes.config.saml.cancel')}
          </Button>
          <Button
            variant="outline"
            onPress={handleTestConnection(samlConfigurationStore, idpStore)}
            isDisabled={isSaving || isTesting}
          >
            {isTesting
              ? t('routes.config.saml.testingConnection')
              : t('routes.config.saml.testConnection')}
          </Button>
          {idpStore.testState === 'success' ? (
            <Button
              onPress={handleTestSuccess(
                samlConfigurationStore,
                idpStore,
                isEditing,
                providerId
              )}
              isDisabled={isSaving || isTesting}
            >
              {t('routes.config.saml.save')}
            </Button>
          ) : (
            <Button
              onPress={handleSaveProvider(
                samlConfigurationStore,
                idpStore,
                isEditing,
                providerId
              )}
              isDisabled={isSaving || isTesting}
            >
              {t('routes.config.saml.save')}
            </Button>
          )}
        </DrawerFooter>
      </Drawer>
    )
  }
)
