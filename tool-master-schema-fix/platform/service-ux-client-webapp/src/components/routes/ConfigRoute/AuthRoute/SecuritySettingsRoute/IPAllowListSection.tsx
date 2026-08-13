import { observer } from 'mobx-react-lite'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Button,
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
  TextField
} from '@/service-design-system'
import HeadingWithToggle from '@/src/components/ui/HeadingWithToggle'
import PageContentRow from '@/src/components/ui/PageContentRow'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowSubtitle from '@/src/components/ui/PageContentRowSubtitle'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const IPAllowListSection = observer(function IPAllowListSection() {
  const { t } = useTypedI18n()
  const { securitySettingsStore: store } = useStores()

  return (
    <PageSection
      testIdKey={
        TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
          .sectionKey
      }
    >
      <HeadingWithToggle
        title={t('routes.config.securitySettings.ipAllowList.enableTitle')}
        description={t(
          'routes.config.securitySettings.ipAllowList.enableDescription'
        )}
        value={store.ipsActive}
        onChange={value => store.setIpsActive(value, true)}
        isDisabled={store.isBusy}
        titleTestIdKey={
          TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
            .titleKey
        }
        descriptionTestIdKey={
          TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
            .descriptionKey
        }
        toggleTestIdKey={
          TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
            .toggleKey
        }
      />
      {store.showIPAllowListForm && (
        <>
          <PageContentRow
            testIdKey={
              TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                .formRowKey
            }
          >
            <PageContentRowHeader
              testIdKey={
                TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                  .formRowHeaderKey
              }
            >
              <PageContentRowSubtitle
                testIdKey={
                  TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                    .formRowSubtitleKey
                }
              >
                {t('routes.config.securitySettings.ipAllowList.title')}
              </PageContentRowSubtitle>
              <SectionSubtitle
                testIdKey={
                  TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                    .formSectionSubtitleKey
                }
              >
                {t('routes.config.securitySettings.ipAllowList.description')}
              </SectionSubtitle>
            </PageContentRowHeader>
          </PageContentRow>
          <Table
            aria-label={t(
              'routes.config.securitySettings.ipAllowList.enableTitle'
            )}
            isHeaderEmphasized
            isStriped
            testIdKey={
              TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                .tableKey
            }
          >
            <TableHeader>
              <Row>
                <Column
                  isRowHeader
                  className="w-[16rem]"
                  testIdKey={
                    TestSelectors.pages.SecuritySettingsRouteSelectors
                      .ipAllowList.ipColumnHeaderKey
                  }
                >
                  {t('routes.config.securitySettings.ipAllowList.ipAddress')}
                </Column>
                <Column
                  testIdKey={
                    TestSelectors.pages.SecuritySettingsRouteSelectors
                      .ipAllowList.descriptionColumnHeaderKey
                  }
                >
                  {t('common.labels.description')}
                </Column>
              </Row>
            </TableHeader>
            <TableBody>
              {store.ips.map((entry, index) => (
                <Row key={entry.id}>
                  <Cell className="align-top">
                    <div className="space-y-1">
                      <TextField
                        data-field-id={`ip-${index}-ip`}
                        aria-label={t(
                          'routes.config.securitySettings.ipAllowList.ipAddress'
                        )}
                        value={entry.ip}
                        onChange={value =>
                          store.updateIpField(index, 'ip', value)
                        }
                        placeholder={t(
                          'routes.config.securitySettings.ipAllowList.ipPlaceholder'
                        )}
                        isInvalid={!!store.fieldErrors.ipEntries[index]?.ip}
                        errorMessage={store.fieldErrors.ipEntries[index]?.ip}
                        autoFocus={
                          index === store.ips.length - 1 &&
                          !entry.ip &&
                          !entry.description
                        }
                        isDisabled={!store.isIpAddressEditable(index, entry)}
                        testIdKey={TestSelectors.helpers.formatTestIdKey(
                          TestSelectors.pages.SecuritySettingsRouteSelectors
                            .ipAllowList.ipFieldKeyFormat,
                          { index }
                        )}
                      />
                    </div>
                  </Cell>
                  <Cell className="align-top">
                    <div className="flex items-start gap-4">
                      <div className="flex-1 space-y-1">
                        <TextField
                          data-field-id={`ip-${index}-description`}
                          aria-label={t('common.labels.description')}
                          value={entry.description}
                          onChange={value =>
                            store.updateIpField(index, 'description', value)
                          }
                          placeholder={t(
                            'routes.config.securitySettings.descriptionPlaceholder'
                          )}
                          isInvalid={
                            !!store.fieldErrors.ipEntries[index]?.description
                          }
                          errorMessage={
                            store.fieldErrors.ipEntries[index]?.description
                          }
                          className="w-full"
                          isDisabled={
                            !store.isIpDescriptionEditable(index, entry)
                          }
                          testIdKey={TestSelectors.helpers.formatTestIdKey(
                            TestSelectors.pages.SecuritySettingsRouteSelectors
                              .ipAllowList.descriptionFieldKeyFormat,
                            { index }
                          )}
                        />
                      </div>
                      <RemoveButton
                        onClick={() => store.removeIp(index)}
                        isDisabled={!store.isIpRemovable(index, entry)}
                        testIdKey={TestSelectors.helpers.formatTestIdKey(
                          TestSelectors.pages.SecuritySettingsRouteSelectors
                            .ipAllowList.removeButtonKeyFormat,
                          { index }
                        )}
                      />
                    </div>
                  </Cell>
                </Row>
              ))}
            </TableBody>
          </Table>

          <div>
            <Button
              variant="outline"
              iconBefore={<StandardIcon type="create" />}
              onClick={() => store.addIp()}
              isDisabled={!store.isIpCreationAllowed}
              aria-label={t(
                'routes.config.securitySettings.ipAllowList.addIpAddress'
              )}
              className="flex-0 -mr-4"
              testIdKey={
                TestSelectors.pages.SecuritySettingsRouteSelectors.ipAllowList
                  .addButtonKey
              }
            >
              {t('routes.config.securitySettings.ipAllowList.addIpAddress')}
            </Button>
          </div>
        </>
      )}
    </PageSection>
  )
})
