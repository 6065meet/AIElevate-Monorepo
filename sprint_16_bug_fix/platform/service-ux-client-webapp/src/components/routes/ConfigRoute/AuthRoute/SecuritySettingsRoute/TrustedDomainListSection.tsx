import {
  Button,
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableHeader,
  TextField
} from '@ailevate/design-system'
import { PlusIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import HeadingWithToggle from '@/src/components/ui/HeadingWithToggle'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowSubtitle from '@/src/components/ui/PageContentRowSubtitle'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import { useSecuritySettingsLoader } from '@/src/hooks/useSecuritySettingsLoader'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'

export const TrustedDomainListSection = observer(
  function TrustedDomainListSection() {
    const { t } = useTypedI18n()
    const { store } = useSecuritySettingsLoader()

    return (
      <PageSection isInvalid={store.isDomainListInvalid}>
        <HeadingWithToggle
          title={t('routes.config.securitySettings.domainList.enableTitle')}
          description={t(
            'routes.config.securitySettings.domainList.enableDescription'
          )}
          value={store.domainsActive}
          onChange={value => store.setDomainsActive(value, true)}
        />
        {store.showDomainListForm && (
          <>
            <PageContentRowHeader>
              <PageContentRowSubtitle>
                {t('routes.config.securitySettings.domainList.title')}
              </PageContentRowSubtitle>
              <SectionSubtitle>
                {t('routes.config.securitySettings.domainList.description')}
              </SectionSubtitle>
            </PageContentRowHeader>

            <Table
              aria-label={t(
                'routes.config.securitySettings.domainList.enableTitle'
              )}
              isHeaderEmphasized
              isStriped
            >
              <TableHeader>
                <Row>
                  <Column isRowHeader className="w-[16rem]">
                    {t('common.labels.domain')}
                  </Column>
                  <Column>{t('common.labels.description')}</Column>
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
                          />
                        </div>
                        <RemoveButton
                          onClick={() => store.removeDomain(index)}
                          isDisabled={!store.isDomainRemovable(index, entry)}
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
                iconBefore={<PlusIcon />}
                onClick={() => store.addDomain()}
                isDisabled={!store.isDomainCreationAllowed}
                aria-label={t(
                  'routes.config.securitySettings.domainList.addDomain'
                )}
                className="flex-0 -mr-4"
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
