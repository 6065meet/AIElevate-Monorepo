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
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowSubtitle from '@/src/components/ui/PageContentRowSubtitle'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const TrustedDomainListSection = observer(
  function TrustedDomainListSection() {
    const { t } = useTypedI18n()
    const { securitySettingsStore: store } = useStores()

    return (
      <PageSection
        testIdKey={
          TestSelectors.pages.SecuritySettingsRouteSelectors.trustedDomainList
            .sectionKey
        }
      >
        <HeadingWithToggle
          title={t('routes.config.securitySettings.domainList.enableTitle')}
          description={t(
            'routes.config.securitySettings.domainList.enableDescription'
          )}
          value={store.domainsActive}
          onChange={value => store.setDomainsActive(value, true)}
          isDisabled={store.isBusy}
          titleTestIdKey={
            TestSelectors.pages.SecuritySettingsRouteSelectors.trustedDomainList
              .titleKey
          }
          descriptionTestIdKey={
            TestSelectors.pages.SecuritySettingsRouteSelectors.trustedDomainList
              .descriptionKey
          }
          toggleTestIdKey={
            TestSelectors.pages.SecuritySettingsRouteSelectors.trustedDomainList
              .toggleKey
          }
        />
        {store.showDomainListForm && (
          <>
            <PageContentRowHeader
              testIdKey={
                TestSelectors.pages.SecuritySettingsRouteSelectors
                  .trustedDomainList.formRowHeaderKey
              }
            >
              <PageContentRowSubtitle
                testIdKey={
                  TestSelectors.pages.SecuritySettingsRouteSelectors
                    .trustedDomainList.formRowSubtitleKey
                }
              >
                {t('routes.config.securitySettings.domainList.title')}
              </PageContentRowSubtitle>
              <SectionSubtitle
                testIdKey={
                  TestSelectors.pages.SecuritySettingsRouteSelectors
                    .trustedDomainList.formSectionSubtitleKey
                }
              >
                {t('routes.config.securitySettings.domainList.description')}
              </SectionSubtitle>
            </PageContentRowHeader>

            <Table
              aria-label={t(
                'routes.config.securitySettings.domainList.enableTitle'
              )}
              isHeaderEmphasized
              isStriped
              testIdKey={
                TestSelectors.pages.SecuritySettingsRouteSelectors
                  .trustedDomainList.tableKey
              }
            >
              <TableHeader>
                <Row>
                  <Column
                    isRowHeader
                    className="w-[16rem]"
                    testIdKey={
                      TestSelectors.pages.SecuritySettingsRouteSelectors
                        .trustedDomainList.domainColumnHeaderKey
                    }
                  >
                    {t('common.labels.domain')}
                  </Column>
                  <Column
                    testIdKey={
                      TestSelectors.pages.SecuritySettingsRouteSelectors
                        .trustedDomainList.descriptionColumnHeaderKey
                    }
                  >
                    {t('common.labels.description')}
                  </Column>
                </Row>
              </TableHeader>
              <TableBody>
                {store.domains.map((entry, index) => (
                  <Row key={entry.id}>
                    <Cell className="align-top">
                      <div className="space-y-1">
                        <TextField
                          data-field-id={`domain-${index}-domain`}
                          aria-label={t('common.labels.domain')}
                          value={entry.domain}
                          onChange={value =>
                            store.updateDomainField(index, 'domain', value)
                          }
                          placeholder={t(
                            'routes.config.securitySettings.domainList.domainPlaceholder'
                          )}
                          isInvalid={
                            !!store.fieldErrors.domainEntries[index]?.domain
                          }
                          errorMessage={
                            store.fieldErrors.domainEntries[index]?.domain
                          }
                          autoFocus={
                            index === store.domains.length - 1 &&
                            !entry.domain &&
                            !entry.description
                          }
                          isDisabled={!store.isDomainEditable(index, entry)}
                          testIdKey={TestSelectors.helpers.formatTestIdKey(
                            TestSelectors.pages.SecuritySettingsRouteSelectors
                              .trustedDomainList.domainFieldKeyFormat,
                            { index }
                          )}
                        />
                      </div>
                    </Cell>
                    <Cell className="align-top">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 space-y-1">
                          <TextField
                            data-field-id={`domain-${index}-description`}
                            aria-label={t('common.labels.description')}
                            value={entry.description}
                            onChange={value =>
                              store.updateDomainField(
                                index,
                                'description',
                                value
                              )
                            }
                            placeholder={t(
                              'routes.config.securitySettings.descriptionPlaceholder'
                            )}
                            isInvalid={
                              !!store.fieldErrors.domainEntries[index]
                                ?.description
                            }
                            errorMessage={
                              store.fieldErrors.domainEntries[index]
                                ?.description
                            }
                            className="w-full"
                            isDisabled={
                              !store.isDomainDescriptionEditable(index, entry)
                            }
                            testIdKey={TestSelectors.helpers.formatTestIdKey(
                              TestSelectors.pages.SecuritySettingsRouteSelectors
                                .trustedDomainList.descriptionFieldKeyFormat,
                              { index }
                            )}
                          />
                        </div>
                        <RemoveButton
                          onClick={() => store.removeDomain(index)}
                          isDisabled={!store.isDomainRemovable(index, entry)}
                          testIdKey={TestSelectors.helpers.formatTestIdKey(
                            TestSelectors.pages.SecuritySettingsRouteSelectors
                              .trustedDomainList.removeButtonKeyFormat,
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
                onClick={() => store.addDomain()}
                isDisabled={!store.isDomainCreationAllowed}
                aria-label={t(
                  'routes.config.securitySettings.domainList.addDomain'
                )}
                className="flex-0 -mr-4"
                testIdKey={
                  TestSelectors.pages.SecuritySettingsRouteSelectors
                    .trustedDomainList.addButtonKey
                }
              >
                {t('routes.config.securitySettings.domainList.addDomain')}
              </Button>
            </div>
          </>
        )}
      </PageSection>
    )
  }
)
