import { useMatches, useNavigate } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  BasicCheckbox,
  Button,
  Cell,
  Column,
  Dialog,
  Heading,
  Link,
  LoadingAnimation,
  Row,
  Switch,
  Table,
  TableBody,
  TableHeader,
  TextField
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import LoginSettingsHeader from '@/src/components/ui/LoginSettingsHeader'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentLoading from '@/src/components/ui/PageContentLoading'
import PageContentRow from '@/src/components/ui/PageContentRow'
import PageContentRowHeader from '@/src/components/ui/PageContentRowHeader'
import PageContentRowTitle from '@/src/components/ui/PageContentRowTitle'
import PageSection from '@/src/components/ui/PageSection'
import { RemoveButton } from '@/src/components/ui/RemoveButton'
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import SelectRole from '@/src/components/ui/SelectRole'
import { StandardIcon } from '@/src/components/ui/StandardIcon'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { ROUTES } from '@/src/config/routeConstants'
import { getRolesWithDisplayNames } from '@/src/constants/UserRoles'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetMicrosoftAuthSettingsQuery } from '@/src/queries/useGetMicrosoftAuthSettingsQuery'
import { useGetMicrosoftGrantAccessQuery } from '@/src/queries/useGetMicrosoftGrantAccessQuery'
import { usePostMicrosoftGrantAccessValidateQuery } from '@/src/queries/usePostMicrosoftGrantAccessValidateQuery'
import { usePutMicrosoftAuthSettingsQuery } from '@/src/queries/usePutMicrosoftAuthSettingsQuery'
import type { ValidateAccessFunction } from '@/src/stores/MicrosoftAuthStore'
import { MicrosoftLoading } from './MicrosoftLoading'

export default observer(function MicrosoftRoute() {
  const { t } = useTypedI18n()
  const debugLog = useDebugLog()
  const { microsoftAuthStore, userStore } = useStores()
  const matches = useMatches()
  const navigate = useNavigate()
  const {
    data: middlewareSettings,
    isLoading,
    error
  } = useGetMicrosoftAuthSettingsQuery()
  const { mutate: updateSettings, isPending: isSaving } =
    usePutMicrosoftAuthSettingsQuery()
  const { data: grantAccessResponse } = useGetMicrosoftGrantAccessQuery()
  const { mutate: validateAccess, isPending: isValidating } =
    usePostMicrosoftGrantAccessValidateQuery()
  const { toast } = useToast()

  const availableRoles = getRolesWithDisplayNames(t)

  // load settings from middleware
  useEffect(() => {
    if (middlewareSettings && !microsoftAuthStore.unsavedChanges) {
      microsoftAuthStore.loadFromServerSettings(middlewareSettings)
    }
  }, [middlewareSettings, microsoftAuthStore])

  // Handle route-based modal opening for grant access and validate dialog
  useEffect(() => {
    const grantAccessMatch = matches.find(
      match => match.routeId === ROUTES.MICROSOFT_GRANT_ACCESS_AND_VALIDATE
    )

    if (grantAccessMatch) {
      microsoftAuthStore.setGrantAccessModalOpen(true)
    } else if (
      matches.some(match => match.routeId === ROUTES.MICROSOFT) &&
      microsoftAuthStore.grantAccessModalOpen
    ) {
      // Close modal when navigating back to main route via browser navigation
      microsoftAuthStore.setGrantAccessModalOpen(false)
    }
  }, [matches, microsoftAuthStore])

  // save settings to middleware
  const handleSave = () => {
    microsoftAuthStore.handleSave({
      updateSettings,
      toast
    })
  }

  // Navigation helper functions for grant access modal
  const handleOpenGrantAccessModal = () => {
    microsoftAuthStore.handleOpenGrantAccessModal(navigate)
  }

  const handleCloseGrantAccessModal = () => {
    microsoftAuthStore.handleCloseGrantAccessModal(navigate)
  }

  // grant access popup window
  const handleGrantAccess = () => {
    microsoftAuthStore.handleGrantAccess({
      grantAccessUrl: grantAccessResponse?.url,
      navigate
    })
  }

  const handleAccessValidation = async () => {
    // Wrap validateAccess to match the expected signature
    const wrappedValidateAccess: ValidateAccessFunction = (data, callbacks) => {
      validateAccess(data, {
        onSuccess: () => callbacks.onSuccess(),
        onError: callbacks.onError
      })
    }

    microsoftAuthStore.handleAccessValidation({
      validateAccess: wrappedValidateAccess,
      toast,
      navigate,
      grantAccessTenantId: microsoftAuthStore.grantAccessTenantId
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

  if (error) {
    throw error
  }

  if (isLoading || !middlewareSettings) {
    return (
      <PageContentLoading>
        <MicrosoftLoading />
      </PageContentLoading>
    )
  }
  return (
    <Page
      breadcrumb={{
        label: t('routes.config.microsoft.title'),
        navigation: ROUTES.MICROSOFT
      }}
    >
      <PageContent
        testIdKey={TestSelectors.pages.MicrosoftRouteSelectors.containerKey}
      >
        <LoginSettingsHeader
          title={t('routes.config.microsoft.pageTitle')}
          instructions={t('routes.config.microsoft.subtitle')}
          isStatusEnabled={microsoftAuthStore.active}
          isSaveButtonDisabled={!microsoftAuthStore.unsavedChanges}
          isSaving={isSaving}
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
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general.autoLogin
                    .toggleKey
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
                            TestSelectors.pages.MicrosoftRouteSelectors.general
                              .activateNewAccount.trustedDomainsLinkKey
                          }
                          href={ROUTES.SECURITY_SETTINGS}
                          variant="inline-link"
                        />
                      ),
                      userManagementLink: (
                        <Link
                          testIdKey={
                            TestSelectors.pages.MicrosoftRouteSelectors.general
                              .activateNewAccount.userManagementLinkKey
                          }
                          href={ROUTES.ACCOUNTS}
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
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.general
                    .activateNewAccount.toggleKey
                }
              />
            </PageContentRow>
          </PageSection>

          {/* CONFIGURE LOGIN */}
          <PageSection
            testIdKey={
              TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                .sectionKey
            }
          >
            <PageContentRowHeader>
              <Heading
                level={2}
                variant="h5"
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                    .titleKey
                }
              >
                {t('routes.config.microsoft.configureLogin.title')}
              </Heading>
              <SectionSubtitle
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                    .descriptionKey
                }
              >
                {t('routes.config.microsoft.configureLogin.description')}
              </SectionSubtitle>
              <div className="mt-4 -mb-4">
                <Button
                  variant="default"
                  onClick={handleOpenGrantAccessModal}
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                      .grantAccessButtonKey
                  }
                >
                  {t(
                    'routes.config.microsoft.configureLogin.grantAccess.title'
                  )}
                </Button>
              </div>
            </PageContentRowHeader>
            <div>
              {/* GRANT ACCESS AND VALIDATE MODAL */}
              <Dialog
                title={t(
                  'routes.config.microsoft.configureLogin.grantAccess.title'
                )}
                className="w-[560px] p-10 border-none"
                isOpen={microsoftAuthStore.grantAccessModalOpen}
                isDismissable={false}
                closeButton={false}
                modal={true}
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                    .grantAccessModal.containerKey
                }
              >
                <div className="text-sm">
                  {isValidating && <LoadingAnimation block="parent" />}
                  <div
                    data-testid={
                      TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                        .grantAccessModal.description
                    }
                  >
                    {t(
                      'routes.config.microsoft.configureLogin.grantAccess.description'
                    )}
                  </div>

                  <div className="pt-4">
                    <span className="pr-4">
                      {t(
                        'routes.config.microsoft.configureLogin.grantAccess.clickHere'
                      )}
                    </span>
                    <Button
                      variant="outline"
                      onClick={handleGrantAccess}
                      aria-label={t(
                        'routes.config.microsoft.configureLogin.grantAccess.button'
                      )}
                      testIdKey={
                        TestSelectors.pages.MicrosoftRouteSelectors
                          .configureLogin.grantAccessModal.grantAccessButtonKey
                      }
                    >
                      {t(
                        'routes.config.microsoft.configureLogin.grantAccess.button'
                      )}
                    </Button>
                  </div>

                  <div className="flex justify-between items-center pt-10">
                    <div>
                      <BasicCheckbox
                        aria-label={t(
                          'routes.config.microsoft.configureLogin.grantAccess.confirm'
                        )}
                        isSelected={microsoftAuthStore.accessValidated}
                        isDisabled={
                          !microsoftAuthStore.userRequestedAccess ||
                          !microsoftAuthStore.grantAccessTenantId
                        }
                        onChange={value =>
                          microsoftAuthStore.setAccessValidated(value)
                        }
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.grantAccessModal.confirmCheckboxKey
                        }
                      >
                        {t(
                          'routes.config.microsoft.configureLogin.grantAccess.confirm'
                        )}
                      </BasicCheckbox>
                    </div>

                    <div className="flex gap-2 justify-end">
                      <Button
                        variant="outline"
                        onClick={handleCloseGrantAccessModal}
                        aria-label={t(
                          'routes.config.microsoft.configureLogin.grantAccess.cancel'
                        )}
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.grantAccessModal.cancelButtonKey
                        }
                      >
                        {t(
                          'routes.config.microsoft.configureLogin.grantAccess.cancel'
                        )}
                      </Button>

                      <Button
                        isDisabled={
                          !microsoftAuthStore.accessValidated ||
                          !microsoftAuthStore.grantAccessTenantId
                        }
                        onClick={handleAccessValidation}
                        aria-label={t(
                          'routes.config.microsoft.configureLogin.grantAccess.validate'
                        )}
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.grantAccessModal.validateButtonKey
                        }
                      >
                        {t(
                          'routes.config.microsoft.configureLogin.grantAccess.validate'
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </Dialog>

              {/* VALIDATION FAILED MODAL */}
              {microsoftAuthStore.validationFailureModalOpen && (
                <Dialog
                  className="w-[560px] p-6 border-none"
                  isOpen={microsoftAuthStore.validationFailureModalOpen}
                  isDismissable={false}
                  closeButton={false}
                  modal={true}
                  testIdKey={
                    TestSelectors.pages.MicrosoftRouteSelectors.configureLogin
                      .validationFailureModal.containerKey
                  }
                >
                  <div className="text-sm">
                    <div
                      className="font-[600] text-[20px] -mt-4 mb-5"
                      data-testid={
                        TestSelectors.pages.MicrosoftRouteSelectors
                          .configureLogin.validationFailureModal.title
                      }
                    >
                      {t(
                        'routes.config.microsoft.configureLogin.grantAccess.validationFailure.title'
                      )}
                    </div>
                    <div
                      data-testid={
                        TestSelectors.pages.MicrosoftRouteSelectors
                          .configureLogin.validationFailureModal.description
                      }
                    >
                      {t(
                        'routes.config.microsoft.configureLogin.grantAccess.validationFailure.description'
                      )}
                    </div>

                    <div className="pt-4">
                      <Accordion
                        type="single"
                        collapsible
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.validationFailureModal
                            .errorDetailsAccordionKey
                        }
                      >
                        <AccordionItem
                          value="item-1"
                          className="bg-neutral-100 dark:bg-neutral-800 border-0"
                          testIdKey={
                            TestSelectors.pages.MicrosoftRouteSelectors
                              .configureLogin.validationFailureModal
                              .errorDetailsItemKey
                          }
                        >
                          <AccordionTrigger
                            className="text-sm font-semibold hover:no-underline"
                            testIdKey={
                              TestSelectors.pages.MicrosoftRouteSelectors
                                .configureLogin.validationFailureModal
                                .errorDetailsTriggerKey
                            }
                          >
                            {t(
                              'routes.config.microsoft.configureLogin.grantAccess.validationFailure.viewErrorDetails'
                            )}
                          </AccordionTrigger>
                          <AccordionContent
                            testIdKey={
                              TestSelectors.pages.MicrosoftRouteSelectors
                                .configureLogin.validationFailureModal
                                .errorDetailsContentKey
                            }
                          >
                            <div className="opacity-80 pt-2">
                              {/* Ilya: for now I want to show the actual error, but we need to create translations for each case later */}
                              {microsoftAuthStore.validationErrorMessage}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    </div>

                    <div className="flex justify-end gap-2 pt-10">
                      <Button
                        variant="outline"
                        onClick={() =>
                          microsoftAuthStore.handleValidationFailureCancel(
                            navigate
                          )
                        }
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.validationFailureModal
                            .cancelButtonKey
                        }
                      >
                        {t(
                          'routes.config.microsoft.configureLogin.grantAccess.validationFailure.cancel'
                        )}
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={() =>
                          microsoftAuthStore.handleValidationFailureRetry(
                            navigate
                          )
                        }
                        testIdKey={
                          TestSelectors.pages.MicrosoftRouteSelectors
                            .configureLogin.validationFailureModal
                            .tryAgainButtonKey
                        }
                      >
                        {t(
                          'routes.config.microsoft.configureLogin.grantAccess.validationFailure.tryAgain'
                        )}
                      </Button>
                    </div>
                  </div>
                </Dialog>
              )}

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
                    {t(
                      'routes.config.microsoft.roles.removeConfirmation.title'
                    )}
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
            </div>
          </PageSection>

          {/* GROUP-BASED ROLE ASSIGNMENTS */}
          <PageSection
            testIdKey={
              TestSelectors.pages.MicrosoftRouteSelectors.roles.sectionKey
            }
          >
            <PageContentRowHeader>
              <Heading
                level={2}
                variant="h5"
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.roles.titleKey
                }
              >
                {t('routes.config.microsoft.roles.title')}
              </Heading>
              <SectionSubtitle
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .descriptionKey
                }
              >
                {t('routes.config.microsoft.roles.description')}
              </SectionSubtitle>
            </PageContentRowHeader>
            <Table
              aria-label={t(
                'routes.config.microsoft.roles.rolesTable.ariaLabel'
              )}
              isStriped
              isHeaderEmphasized
              testIdKey={
                TestSelectors.pages.MicrosoftRouteSelectors.roles.tableKey
              }
            >
              <TableHeader>
                <Row>
                  <Column
                    isRowHeader
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.roles
                        .groupNameColumnHeaderKey
                    }
                  >
                    {t('routes.config.microsoft.roles.groupName')}
                  </Column>
                  <Column
                    testIdKey={
                      TestSelectors.pages.MicrosoftRouteSelectors.roles
                        .roleColumnHeaderKey
                    }
                  >
                    {t('routes.config.microsoft.roles.role')}
                  </Column>
                </Row>
              </TableHeader>
              <TableBody>
                {microsoftAuthStore.profiles.map((profile, index) => (
                  <Row key={profile.id}>
                    <Cell className="align-top">
                      <TextField
                        data-field-id={`profile-${index}-groupName`}
                        testIdKey={TestSelectors.helpers.formatTestIdKey(
                          TestSelectors.pages.MicrosoftRouteSelectors.roles
                            .groupNameInputKeyFormat,
                          { profileId: profile.id }
                        )}
                        aria-label={t(
                          'routes.config.microsoft.roles.groupName'
                        )}
                        value={profile.groupName}
                        onChange={groupName => {
                          microsoftAuthStore.updateProfile(index, {
                            groupName
                          })
                          microsoftAuthStore.clearGroupNameValidation(index)
                        }}
                        placeholder={t(
                          'routes.config.microsoft.roles.groupNamePlaceholder'
                        )}
                        isInvalid={Boolean(profile.isGroupNameInvalid)}
                        errorMessage={profile.groupNameErrorMessage}
                        autoFocus={
                          index === microsoftAuthStore.profiles.length - 1 &&
                          !profile.groupName &&
                          !profile.roleId
                        }
                      />
                    </Cell>
                    <Cell className="align-top">
                      <div className="flex items-start gap-4">
                        <div className="flex-1 space-y-1">
                          <SelectRole
                            roleId={profile.roleId}
                            placeholder={t(
                              'routes.config.microsoft.roles.rolePlaceholder'
                            )}
                            onSelectionChange={roleId => {
                              microsoftAuthStore.updateProfile(index, {
                                roleId
                              })
                              microsoftAuthStore.clearProfileValidation(index)
                            }}
                            isInvalid={Boolean(profile.isRoleInvalid)}
                            errorMessage={profile.roleErrorMessage}
                            className="w-[200px]"
                            aria-label={t(
                              'routes.config.microsoft.roles.rolePlaceholder'
                            )}
                            isDisabled={isSaving}
                            testIdKey={TestSelectors.helpers.formatTestIdKey(
                              TestSelectors.pages.MicrosoftRouteSelectors.roles
                                .roleSelectKeyFormat,
                              { profileId: profile.id }
                            )}
                          />
                        </div>

                        <RemoveButton
                          onClick={() => handleDeleteProfile(index)}
                          isDisabled={
                            microsoftAuthStore.profiles.length === 1 &&
                            !profile.groupName &&
                            !profile.roleId
                          }
                          testIdKey={TestSelectors.helpers.formatTestIdKey(
                            TestSelectors.pages.MicrosoftRouteSelectors.roles
                              .removeButtonKeyFormat,
                            { profileId: profile.id }
                          )}
                          ariaLabel={t(
                            'routes.config.microsoft.roles.removeRole'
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
                onClick={() => microsoftAuthStore.addProfile()}
                isDisabled={microsoftAuthStore.profiles.some(
                  p => !p.groupName || !p.roleId
                )}
                testIdKey={
                  TestSelectors.pages.MicrosoftRouteSelectors.roles
                    .addRoleButtonKey
                }
              >
                {t('routes.config.microsoft.roles.button')}
              </Button>
            </div>
          </PageSection>

          {/* DEFAULT ROLE */}
          <PageSection
            testIdKey={
              TestSelectors.pages.MicrosoftRouteSelectors.defaultRole.sectionKey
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
              isDisabled={isSaving}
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
    </Page>
  )
})
