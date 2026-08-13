import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, Dialog, Heading, Link, Switch } from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { GroupBasedRoleAssignments } from '@/src/components/ui/GroupBasedRoleAssignments/GroupBasedRoleAssignments'
import { Loader } from '@/src/components/ui/Loader'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import PageContentRow from '@/src/components/ui/PageContentRow'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowTitle from '@/src/components/ui/PageContentRowTitle'
import PageSection from '@/src/components/ui/PageSection'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import SelectRole from '@/src/components/ui/SelectRole'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { MicrosoftLoading } from './MicrosoftLoading'

export default observer(function MicrosoftRoute() {
  const { t } = useTypedI18n()
  useDebugLog()
  const { microsoftAuthStore } = useStores()
  const { toast } = useToast()

  // load settings from server on mount
  useEffect(() => {
    microsoftAuthStore.init()
  }, [microsoftAuthStore])

  // save settings to middleware
  const handleSave = () => {
    microsoftAuthStore.handleSave({
      toast
    })
  }

  // role profile deletion
  const handleDeleteProfile = (index: number) => {
    microsoftAuthStore.handleDeleteProfile(index)
  }

  const confirmDeleteProfile = () => {
    microsoftAuthStore.confirmDeleteProfile()
  }

  const handleLeave = () => {
    microsoftAuthStore.discardUnsavedChanges()
  }

  // Custom function to determine if navigation should be blocked
  const shouldBlockNavigation = () => {
    return microsoftAuthStore.shouldBlockNavigation()
  }

  const isSaving = microsoftAuthStore.saveLoader.isLoading
  const isBusy = microsoftAuthStore.isBusy
  return (
    <Page
      breadcrumb={{
        label: t('routes.config.microsoft.title'),
        navigation: '/config/microsoft'
      }}
    >
      <Loader
        stores={microsoftAuthStore.loader}
        throwOnError
        forceLoading={!microsoftAuthStore.isInitialized}
        loadingComponent={
          <PageContentLoading>
            <MicrosoftLoading />
          </PageContentLoading>
        }
      >
        <PageContent
          testIdKey={TestSelectors.pages.MicrosoftRouteSelectors.containerKey}
        >
          <LoginSettingsHeader
            title={t('routes.config.microsoft.pageTitle')}
            instructions={t('routes.config.microsoft.subtitle')}
            isStatusEnabled={microsoftAuthStore.active}
            isSaving={isSaving}
            isInitialized={microsoftAuthStore.isInitialized}
            protocol={microsoftAuthStore.protocol}
            handleSave={handleSave}
            testIdKey={
              TestSelectors.pages.MicrosoftRouteSelectors.loginSettingsHeaderKey
            }
          />
          <PageContentBody>
            {/* GENERAL */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MicrosoftRouteSelectors.general.sectionKey
              }
            >
              <Heading
                level={2}
                variant="h5"
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general.titleKey
                }
              >
                {t('routes.config.microsoft.general.title')}
              </Heading>

              {/* SIGN-UP */}
              <PageContentRow
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general.signUp
                    .containerKey
                }
              >
                <PageContentRowHeader>
                  <PageContentRowTitle
                    className="text-base"
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general.signUp
                        .titleKey
                    }
                  >
                    {t('routes.config.microsoft.general.signUp.title')}
                  </PageContentRowTitle>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general.signUp
                        .descriptionKey
                    }
                  >
                    {t('routes.config.microsoft.general.signUp.description')}
                  </SectionSubtitle>
                </PageContentRowHeader>
                <Switch
                  isSelected={microsoftAuthStore.signupEnabled}
                  onChange={value => microsoftAuthStore.setSignupEnabled(value)}
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.general.signUp
                      .toggleKey
                  }
                />
              </PageContentRow>

              {/* AUTO LOGIN */}
              <PageContentRow
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general.autoLogin
                    .containerKey
                }
              >
                <PageContentRowHeader>
                  <PageContentRowTitle
                    className="text-base"
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general
                        .autoLogin.titleKey
                    }
                  >
                    {t('routes.config.microsoft.general.autoLogin.title')}
                  </PageContentRowTitle>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general
                        .autoLogin.descriptionKey
                    }
                  >
                    {t('routes.config.microsoft.general.autoLogin.description')}
                  </SectionSubtitle>
                </PageContentRowHeader>
                <Switch
                  isSelected={microsoftAuthStore.autoLogin}
                  onChange={value => microsoftAuthStore.setAutoLogin(value)}
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.general
                      .autoLogin.toggleKey
                  }
                />
              </PageContentRow>

              {/* ACTIVATE NEW ACCOUNT */}
              <PageContentRow
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general
                    .activateNewAccount.containerKey
                }
              >
                <PageContentRowHeader>
                  <PageContentRowTitle
                    className="text-base"
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general
                        .activateNewAccount.titleKey
                    }
                  >
                    {t(
                      'routes.config.microsoft.general.activateNewAccount.title'
                    )}
                  </PageContentRowTitle>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.general
                        .activateNewAccount.descriptionKey
                    }
                  >
                    <TypedTrans
                      i18nKey="routes.config.microsoft.general.activateNewAccount.description"
                      components={{
                        trustedDomainsLink: (
                          <Link
                            testIdKey={
                              TestSelectors.pages.MicrosoftRouteSelectors
                                .general.activateNewAccount
                                .trustedDomainsLinkKey
                            }
                            href={'/config/security-settings'}
                            variant="inline-link"
                          />
                        ),
                        userManagementLink: (
                          <Link
                            testIdKey={
                              TestSelectors.pages.MicrosoftRouteSelectors
                                .general.activateNewAccount
                                .userManagementLinkKey
                            }
                            href={'/config/accounts'}
                            variant="inline-link"
                          />
                        )
                      }}
                    />
                  </SectionSubtitle>
                </PageContentRowHeader>
                <Switch
                  isSelected={microsoftAuthStore.activateNewAccount}
                  onChange={value =>
                    microsoftAuthStore.setActivateNewAccount(value)
                  }
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.general
                      .activateNewAccount.toggleKey
                  }
                />
              </PageContentRow>
            </PageSection>
            {/* DELETE CONFIRMATION DIALOG */}
            <Dialog
              className="w-[560px] p-6 border-none"
              isOpen={microsoftAuthStore.deleteConfirmationOpen}
              isDismissable={false}
              closeButton={false}
              modal={true}
              testIdKey={
                TestSelectors.pages.MicrosoftRouteSelectors.roles
                  .deleteConfirmationModal.containerKey
              }
            >
              <div className="text-sm">
                <div
                  className="font-[600] text-[20px] -mt-4 mb-5 "
                  data-testid={
                    TestSelectors.pages.MicrosoftRouteSelectors.roles
                      .deleteConfirmationModal.title
                  }
                >
                  {t('routes.config.microsoft.roles.removeConfirmation.title')}
                </div>
                <div
                  data-testid={
                    TestSelectors.pages.MicrosoftRouteSelectors.roles
                      .deleteConfirmationModal.description
                  }
                >
                  {t(
                    'routes.config.microsoft.roles.removeConfirmation.description'
                  )}
                </div>
                <div className="flex justify-end gap-2 pt-6">
                  <Button
                    variant="outline"
                    onClick={() => microsoftAuthStore.cancelDeleteProfile()}
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.roles
                        .deleteConfirmationModal.cancelButtonKey
                    }
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={confirmDeleteProfile}
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.roles
                        .deleteConfirmationModal.removeButtonKey
                    }
                  >
                    {t(
                      'routes.config.microsoft.roles.removeConfirmation.remove'
                    )}
                  </Button>
                </div>
              </div>
            </Dialog>

            {/* GROUP-BASED ROLE ASSIGNMENTS */}
            <GroupBasedRoleAssignments
              profiles={microsoftAuthStore.profiles}
              onAddProfile={() => microsoftAuthStore.addProfile()}
              onUpdateProfile={(index, updates) =>
                microsoftAuthStore.updateProfile(index, updates)
              }
              onRemoveProfile={index => handleDeleteProfile(index)}
              onClearGroupNameValidation={index =>
                microsoftAuthStore.clearGroupNameValidation(index)
              }
              onClearProfileValidation={index =>
                microsoftAuthStore.clearProfileValidation(index)
              }
              isAddDisabled={isBusy}
              isFieldDisabled={isBusy}
              labels={{
                sectionTitle: t('routes.config.microsoft.roles.title'),
                sectionDescription: t(
                  'routes.config.microsoft.roles.description'
                ),
                groupNameHeader: t('routes.config.microsoft.roles.groupName'),
                roleHeader: t('routes.config.microsoft.roles.role'),
                groupNamePlaceholder: t(
                  'routes.config.microsoft.roles.groupNamePlaceholder'
                ),
                rolePlaceholder: t(
                  'routes.config.microsoft.roles.rolePlaceholder'
                ),
                addButton: t('routes.config.microsoft.roles.button'),
                removeAriaLabel: t('routes.config.microsoft.roles.removeRole'),
                tableAriaLabel: t(
                  'routes.config.microsoft.roles.rolesTable.ariaLabel'
                )
              }}
              testIdKey={
                TestSelectors.pages.MicrosoftRouteSelectors.roles.sectionKey
              }
              testIds={{
                titleKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles.titleKey,
                descriptionKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .descriptionKey,
                tableKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles.tableKey,
                groupNameColumnHeaderKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .groupNameColumnHeaderKey,
                roleColumnHeaderKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .roleColumnHeaderKey,
                groupNameInputKey: profileId =>
                  TestSelectors.helpers.formatTestIdKey(
                    TestSelectors.pages.MicrosoftRouteSelectors.roles
                      .groupNameInputKeyFormat,
                    { profileId }
                  ),
                roleSelectKey: profileId =>
                  TestSelectors.helpers.formatTestIdKey(
                    TestSelectors.pages.MicrosoftRouteSelectors.roles
                      .roleSelectKeyFormat,
                    { profileId }
                  ),
                removeButtonKey: profileId =>
                  TestSelectors.helpers.formatTestIdKey(
                    TestSelectors.pages.MicrosoftRouteSelectors.roles
                      .removeButtonKeyFormat,
                    { profileId }
                  ),
                addButtonKey:
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .addRoleButtonKey
              }}
            />

            {/* DEFAULT ROLE */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MicrosoftRouteSelectors.defaultRole
                  .sectionKey
              }
            >
              <PageContentRowHeader>
                <Heading
                  level={2}
                  variant="h5"
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.defaultRole
                      .titleKey
                  }
                >
                  {t('routes.config.microsoft.roles.defaultRole.title')}
                </Heading>
                <SectionSubtitle
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.defaultRole
                      .descriptionKey
                  }
                >
                  {t('routes.config.microsoft.roles.defaultRole.description')}
                </SectionSubtitle>
              </PageContentRowHeader>

              <SelectRole
                roleId={microsoftAuthStore.defaultRole || ''}
                onSelectionChange={roleId =>
                  microsoftAuthStore.setDefaultRole(roleId)
                }
                className="w-full"
                aria-label={t('routes.config.roles.assign.rolePlaceholder')}
                isDisabled={isBusy}
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.defaultRole
                    .roleSelectKey
                }
              />
            </PageSection>
          </PageContentBody>

          <UnsavedChangesPrompt
            hasUnsavedChanges={microsoftAuthStore.unsavedChanges}
            shouldBlock={shouldBlockNavigation}
            onLeave={handleLeave}
          />
        </PageContent>
      </Loader>
    </Page>
  )
})
