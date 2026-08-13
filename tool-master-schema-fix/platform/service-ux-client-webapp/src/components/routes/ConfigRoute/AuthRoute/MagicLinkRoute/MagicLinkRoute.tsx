import { Clock } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import {
  BoxLabel,
  Heading,
  Link,
  Slider,
  Switch,
  TextField
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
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
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { MagicLinkLoading } from './MagicLinkLoading'

export default observer(function MagicLinkRoute() {
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const emailSubjectWrapperRef = useRef<HTMLDivElement>(null)
  const { magicLinkSettingsStore } = useStores()

  // load settings from server on mount
  useEffect(() => {
    magicLinkSettingsStore.init()
  }, [magicLinkSettingsStore])

  const getSliderLabel = (seconds: number) => {
    const { value, label } = magicLinkSettingsStore.formatSliderLabel(seconds)

    return (
      <div>
        {value} {label}
      </div>
    )
  }

  // save settings to middleware
  const handleSave = () => {
    magicLinkSettingsStore.handleSave({
      focusEmailInput: () =>
        emailSubjectWrapperRef.current?.querySelector('input')?.focus(),
      toast
    })
  }

  const handleLeave = () => {
    magicLinkSettingsStore.discardUnsavedChanges()
  }

  const isSaving = magicLinkSettingsStore.saveLoader.isLoading
  const isBusy = magicLinkSettingsStore.isBusy

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.magiclink.title'),
        navigation: '/config/magiclink'
      }}
    >
      <Loader
        stores={magicLinkSettingsStore.loader}
        throwOnError
        forceLoading={!magicLinkSettingsStore.isInitialized}
        loadingComponent={
          <PageContentLoading>
            <MagicLinkLoading />
          </PageContentLoading>
        }
      >
        <PageContent
          testIdKey={TestSelectors.pages.MagicLinkRouteSelectors.containerKey}
        >
          <LoginSettingsHeader
            title={t('routes.config.magiclink.title')}
            instructions={t('routes.config.magiclink.subtitle')}
            isStatusEnabled={magicLinkSettingsStore.active}
            showStatus={true}
            isSaving={isSaving}
            isInitialized={magicLinkSettingsStore.isInitialized}
            protocol={t('routes.config.magiclink.protocol.label')}
            hideSaveButton={false}
            handleSave={handleSave}
            testIdKey={
              TestSelectors.pages.MagicLinkRouteSelectors.loginSettingsHeaderKey
            }
          />
          <PageContentBody>
            {/* GENERAL SETTINGS PANEL */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MagicLinkRouteSelectors.general.sectionKey
              }
            >
              <Heading
                level={2}
                variant="h5"
                testIdKey={
                  TestSelectors.pages.MagicLinkRouteSelectors.general.titleKey
                }
              >
                {t('routes.config.magiclink.general.title')}
              </Heading>

              {/* SIGN-UP */}
              <PageContentRow
                testIdKey={
                  TestSelectors.pages.MagicLinkRouteSelectors.general.signUp
                    .containerKey
                }
              >
                <PageContentRowHeader>
                  <PageContentRowTitle
                    className="text-base"
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.general.signUp
                        .titleKey
                    }
                  >
                    {t('routes.config.magiclink.general.signUp.title')}
                  </PageContentRowTitle>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.general.signUp
                        .descriptionKey
                    }
                  >
                    {t('routes.config.magiclink.general.signUp.subtitle')}
                  </SectionSubtitle>
                </PageContentRowHeader>
                <Switch
                  isSelected={magicLinkSettingsStore.signupEnabled}
                  onChange={(value: boolean) =>
                    magicLinkSettingsStore.setSignupEnabled(value)
                  }
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.general.signUp
                      .toggleKey
                  }
                />
              </PageContentRow>

              {/* ACTIVE NEW ACCOUNT */}
              <PageContentRow
                testIdKey={
                  TestSelectors.pages.MagicLinkRouteSelectors.general
                    .activateNewAccount.containerKey
                }
              >
                <PageContentRowHeader>
                  <PageContentRowTitle
                    className="text-base"
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.general
                        .activateNewAccount.titleKey
                    }
                  >
                    {t(
                      'routes.config.magiclink.general.activateNewAccount.title'
                    )}
                  </PageContentRowTitle>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.general
                        .activateNewAccount.descriptionKey
                    }
                  >
                    <TypedTrans
                      i18nKey="routes.config.magiclink.general.activateNewAccount.subtitle"
                      components={{
                        trustedDomainsLink: (
                          <Link
                            testIdKey={
                              TestSelectors.pages.MagicLinkRouteSelectors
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
                              TestSelectors.pages.MagicLinkRouteSelectors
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
                  isSelected={magicLinkSettingsStore.activateNewAccount}
                  onChange={(value: boolean) =>
                    magicLinkSettingsStore.setActivateNewAccount(value)
                  }
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.general
                      .activateNewAccount.toggleKey
                  }
                />
              </PageContentRow>
            </PageSection>

            {/* EXPIRY TIME SETTINGS PANEL */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MagicLinkRouteSelectors.expiryTime
                  .sectionKey
              }
            >
              <div className="flex flex-wrap">
                <PageContentRowHeader>
                  <Heading
                    level={2}
                    variant="h5"
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.expiryTime
                        .titleKey
                    }
                  >
                    {t('routes.config.magiclink.expiryTime.title')}
                  </Heading>
                  <SectionSubtitle
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.expiryTime
                        .descriptionKey
                    }
                  >
                    {t('routes.config.magiclink.expiryTime.subtitle')}
                  </SectionSubtitle>
                </PageContentRowHeader>
                <div>
                  <BoxLabel
                    iconBefore={<Clock />}
                    label={getSliderLabel(
                      magicLinkSettingsStore.getSecondsFromSliderTickValue()
                    )}
                    className="flex-1 gap-[10px] w-[160px] bg-token-neutral-bg dark:border-token-neutral-bg"
                    testIdKey={
                      TestSelectors.pages.MagicLinkRouteSelectors.expiryTime
                        .boxLabelKey
                    }
                  />
                </div>
              </div>
              <Slider
                className="w-full"
                value={magicLinkSettingsStore.sliderTickValue}
                step={1}
                onChange={(value: number | number[]) =>
                  magicLinkSettingsStore.setSliderTickValue(
                    typeof value === 'number' ? value : value[0]
                  )
                }
                minValue={magicLinkSettingsStore.minExpiryTime}
                maxValue={magicLinkSettingsStore.maxExpiryTime}
                leftLabel={getSliderLabel(
                  magicLinkSettingsStore.getMinExpiryTime()
                )}
                rightLabel={getSliderLabel(
                  magicLinkSettingsStore.getMaxExpiryTime()
                )}
                isDisabled={isBusy}
                testIdKey={
                  TestSelectors.pages.MagicLinkRouteSelectors.expiryTime
                    .sliderKey
                }
              />
            </PageSection>

            {/* EMAIL SUBJECT SETTINGS PANEL */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MagicLinkRouteSelectors.email.sectionKey
              }
            >
              <PageContentRowHeader>
                <Heading
                  level={2}
                  variant="h5"
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.email.titleKey
                  }
                >
                  {t('routes.config.magiclink.email.title')}
                </Heading>
                <SectionSubtitle
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.email
                      .descriptionKey
                  }
                >
                  {t('routes.config.magiclink.email.subtitle')}
                </SectionSubtitle>
              </PageContentRowHeader>
              <div ref={emailSubjectWrapperRef}>
                <TextField
                  autoComplete="off"
                  aria-label={t('routes.config.magiclink.email.title')}
                  value={magicLinkSettingsStore.emailSubject}
                  onChange={(value: string) => {
                    magicLinkSettingsStore.setEmailSubjectWithValidation(value)
                  }}
                  placeholder={t('routes.config.magiclink.email.placeholder')}
                  isInvalid={
                    magicLinkSettingsStore.shouldShowEmailValidationError
                  }
                  errorMessage={t('routes.config.magiclink.email.required')}
                  isDisabled={isBusy}
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.email
                      .textFieldKey
                  }
                />
              </div>
            </PageSection>

            {/* DEFAULT ROLE SETTINGS PANEL */}
            <PageSection
              testIdKey={
                TestSelectors.pages.MagicLinkRouteSelectors.defaultRole
                  .sectionKey
              }
            >
              <PageContentRowHeader>
                <Heading
                  level={2}
                  variant="h5"
                  id="default-role-heading"
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.defaultRole
                      .titleKey
                  }
                >
                  {t('routes.config.magiclink.roles.title')}
                </Heading>
                <SectionSubtitle
                  testIdKey={
                    TestSelectors.pages.MagicLinkRouteSelectors.defaultRole
                      .descriptionKey
                  }
                >
                  {t('routes.config.magiclink.roles.subtitle')}
                </SectionSubtitle>
              </PageContentRowHeader>
              <SelectRole
                roleId={magicLinkSettingsStore.defaultRoleId ?? ''}
                onSelectionChange={roleId =>
                  magicLinkSettingsStore.setDefaultRoleId(roleId)
                }
                aria-labelledby="default-role-heading"
                isDisabled={isBusy}
                testIdKey={
                  TestSelectors.pages.MagicLinkRouteSelectors.defaultRole
                    .roleSelectKey
                }
              />
            </PageSection>
          </PageContentBody>

          <UnsavedChangesPrompt
            hasUnsavedChanges={magicLinkSettingsStore.unsavedChanges}
            onLeave={handleLeave}
          />
        </PageContent>
      </Loader>
    </Page>
  )
})
