import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BasicTag,
  BasicTagGroup,
  Button,
  Card,
  CardContent,
  Heading,
  LoadingAnimation,
  Paragraph,
  TextField
} from '@/service-design-system'
import { LabelWithTooltip } from '@/src/components/common'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { DatastoreConnectionAlerts } from './DatastoreConnectionAlerts'

export const DatastoreConfigurationForm = observer(
  function DatastoreConfigurationForm() {
    const { t } = useTypedI18n()
    const { datastoreConnectionStore } = useStores()

    // Only show validation errors if there are field errors from the store (after save attempt)

    return (
      <Card
        className="max-w-[40rem] relative"
        testIdKey={
          TestSelectors.pages.DatastoreConnectionRouteSelectors
            .configurationForm.cardKey
        }
      >
        <CardContent className="p-4 flex flex-col gap-6">
          {/* All Connection Alerts */}
          <DatastoreConnectionAlerts
            testIdKey={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .configurationForm.alertsKey
            }
          />

          {/* Card Header Content */}

          <div>
            <Heading
              level={3}
              variant="h5"
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.titleKey
              }
            >
              {t('routes.config.datastoreConnection.form.title')}
            </Heading>
            <Paragraph
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.descriptionKey
              }
            >
              {t('routes.config.datastoreConnection.form.description')}
            </Paragraph>
          </div>
          {/* Domain or IP Address */}
          <div
            data-field-id="datastore-0-host"
            data-testid-key={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .configurationForm.hostContainerKey
            }
          >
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
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.hostInputKey
              }
            />
          </div>

          {/* Username and Password Row */}
          <div className="grid grid-cols-2 gap-4">
            <div
              data-field-id="datastore-0-basicUser"
              data-testid-key={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.usernameContainerKey
              }
            >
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
                testIdKey={
                  TestSelectors.pages.DatastoreConnectionRouteSelectors
                    .configurationForm.usernameInputKey
                }
              />
            </div>
            <div
              data-field-id="datastore-0-basicPass"
              data-testid-key={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.passwordContainerKey
              }
            >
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
                testIdKey={
                  TestSelectors.pages.DatastoreConnectionRouteSelectors
                    .configurationForm.passwordInputKey
                }
              />
            </div>
          </div>

          {/* Certificate */}
          <div
            data-field-id="datastore-0-caCerts"
            data-testid-key={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .configurationForm.certificateContainerKey
            }
          >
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
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.certificateInputKey
              }
            />
          </div>

          {/* Public IP Info */}
          {datastoreConnectionStore.egressIp && (
            <BasicTagGroup
              label={t('routes.config.datastoreConnection.form.publicIP.label')}
              labelLayout="before"
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.publicIpGroupKey
              }
            >
              <BasicTag
                variant="light"
                size="micro"
                shape="tag"
                data-testid-key={
                  TestSelectors.pages.DatastoreConnectionRouteSelectors
                    .configurationForm.publicIpTagKey
                }
              >
                {datastoreConnectionStore.egressIp}
              </BasicTag>
            </BasicTagGroup>
          )}
          <div className="flex justify-between items-center">
            {/* Test Connection Button */}
            <Button
              onClick={datastoreConnectionStore.handleTestConnection}
              isDisabled={datastoreConnectionStore.isFormDisabled}
              testIdKey={
                TestSelectors.pages.DatastoreConnectionRouteSelectors
                  .configurationForm.testConnectionButtonKey
              }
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
                testIdKey={
                  TestSelectors.pages.DatastoreConnectionRouteSelectors
                    .configurationForm.editButtonKey
                }
              >
                {t('common.labels.edit')}
              </Button>
            )}
          </div>
        </CardContent>

        {/* Loading Animation */}
        {datastoreConnectionStore.isTesting && (
          <LoadingAnimation
            block="parent"
            testIdKey={
              TestSelectors.pages.DatastoreConnectionRouteSelectors
                .configurationForm.loadingAnimationKey
            }
          />
        )}
      </Card>
    )
  }
)
