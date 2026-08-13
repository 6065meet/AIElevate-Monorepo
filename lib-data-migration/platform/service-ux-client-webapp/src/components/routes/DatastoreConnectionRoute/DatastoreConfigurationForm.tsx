import {
  BasicTag,
  BasicTagGroup,
  Button,
  Heading,
  LoadingAnimation,
  Paragraph,
  TextField
} from '@ailevate/design-system'
import { observer } from 'mobx-react-lite'
import { LabelWithTooltip } from '@/src/components/common'
import { Card, CardContent } from '@/src/components/ui/card'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { DatastoreConnectionAlerts } from './DatastoreConnectionAlerts'

export const DatastoreConfigurationForm = observer(
  function DatastoreConfigurationForm() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore } = useStores()

    // Only show validation errors if there are field errors from the store (after save attempt)

    return (
      <Card className="max-w-[40rem] relative">
        <CardContent className="p-4 flex flex-col gap-6">
          {/* All Connection Alerts */}
          <DatastoreConnectionAlerts />

          {/* Card Header Content */}

          <div>
            <Heading level={3} variant="h5">
              {t('routes.config.datastoreConnection.form.title')}
            </Heading>
            <Paragraph>
              {t('routes.config.datastoreConnection.form.description')}
            </Paragraph>
          </div>
          {/* Domain or IP Address */}
          <div data-field-id="datastore-0-host">
            <TextField
              autoFocus
              label={t('routes.config.datastoreConnection.form.host.label')}
              value={datastoreConnectionStore.host}
              onChange={datastoreConnectionStore.handleHostChange}
              placeholder={t(
                'routes.config.datastoreConnection.form.host.placeholder'
              )}
              isInvalid={datastoreConnectionStore.isHostInvalid}
              errorMessage={datastoreConnectionStore.hostErrorMessage}
              isRequired={datastoreConnectionStore.isHostRequired}
              isDisabled={datastoreConnectionStore.isFormDisabled}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  datastoreConnectionStore.handleTestConnection()
                }
              }}
            />
          </div>

          {/* Username and Password Row */}
          <div className="grid grid-cols-2 gap-4">
            <div data-field-id="datastore-0-basicUser">
              <TextField
                label={t(
                  'routes.config.datastoreConnection.form.username.label'
                )}
                value={datastoreConnectionStore.basicUser}
                onChange={datastoreConnectionStore.handleBasicUserChange}
                placeholder={t(
                  'routes.config.datastoreConnection.form.username.placeholder'
                )}
                isRequired={datastoreConnectionStore.isBasicUserRequired}
                isInvalid={!!datastoreConnectionStore.fieldErrors.basicUser}
                errorMessage={datastoreConnectionStore.fieldErrors.basicUser}
                isDisabled={datastoreConnectionStore.isFormDisabled}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    datastoreConnectionStore.handleTestConnection()
                  }
                }}
              />
            </div>
            <div data-field-id="datastore-0-basicPass">
              <TextField
                label={t(
                  'routes.config.datastoreConnection.form.password.label'
                )}
                type="password"
                value={datastoreConnectionStore.basicPass}
                onChange={datastoreConnectionStore.handleBasicPassChange}
                placeholder={t(
                  'routes.config.datastoreConnection.form.password.placeholder'
                )}
                isRequired={datastoreConnectionStore.isBasicPassRequired}
                isInvalid={!!datastoreConnectionStore.fieldErrors.basicPass}
                errorMessage={datastoreConnectionStore.fieldErrors.basicPass}
                isDisabled={datastoreConnectionStore.isFormDisabled}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    datastoreConnectionStore.handleTestConnection()
                  }
                }}
              />
            </div>
          </div>

          {/* Certificate */}
          <div data-field-id="datastore-0-caCerts">
            <TextField
              label={
                <LabelWithTooltip
                  label={t(
                    'routes.config.datastoreConnection.form.certificate.label'
                  )}
                  tooltip={t(
                    'routes.config.datastoreConnection.form.certificate.tooltip'
                  )}
                />
              }
              value={datastoreConnectionStore.caCerts}
              onChange={datastoreConnectionStore.handleCaCertsChange}
              placeholder={t(
                'routes.config.datastoreConnection.form.certificate.placeholder'
              )}
              isRequired={datastoreConnectionStore.isCaCertsRequired}
              textArea
              isInvalid={!!datastoreConnectionStore.fieldErrors.caCerts}
              errorMessage={datastoreConnectionStore.fieldErrors.caCerts}
              isDisabled={datastoreConnectionStore.isFormDisabled}
            />
          </div>

          {/* Public IP Info */}
          {datastoreConnectionStore.egressIp && (
            <BasicTagGroup
              label={t('routes.config.datastoreConnection.form.publicIP.label')}
              labelLayout="before"
            >
              <BasicTag variant="light" size="micro" shape="tag">
                {datastoreConnectionStore.egressIp}
              </BasicTag>
            </BasicTagGroup>
          )}
          <div className="flex justify-between items-center">
            {/* Test Connection Button */}
            <Button
              onClick={datastoreConnectionStore.handleTestConnection}
              isDisabled={datastoreConnectionStore.isFormDisabled}
            >
              {datastoreConnectionStore.isTesting
                ? t('routes.config.datastoreConnection.buttons.testing')
                : t('routes.config.datastoreConnection.buttons.testConnection')}
            </Button>

            {/* Edit Button - shown when form is disabled (success alert showing) */}
            {datastoreConnectionStore.isFormDisabled && (
              <Button
                variant="outline"
                onClick={datastoreConnectionStore.handleEdit}
                isDisabled={datastoreConnectionStore.isBusy}
              >
                {t('common.labels.edit')}
              </Button>
            )}
          </div>
        </CardContent>

        {/* Loading Animation */}
        {datastoreConnectionStore.isTesting && (
          <LoadingAnimation block="parent" />
        )}
      </Card>
    )
  }
)
