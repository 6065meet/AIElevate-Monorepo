import { Clock } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { LoginSettingsSelectors } from '@/library-common-resources/testing/selectors/webapp'
import {
  BoxLabel,
  Heading,
  Link,
  Slider,
  Switch,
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
import SectionSubtitle from '@/src/components/ui/SectionSubtitle'
import SelectRole from '@/src/components/ui/SelectRole'
import UnsavedChangesPrompt from '@/src/components/ui/unsavedChangesPrompt'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetMagicLinkSettingsQuery } from '@/src/queries/useGetMagicLinkSettingsQuery'
import { usePutMagicLinkSettingsQuery } from '@/src/queries/usePutMagicLinkSettingsQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import type {
  OnboardingStepProps,
  OnboardingStepValidationResult
} from '@/src/types/OnboardingStepRef'
import OnboardingStepPager from '../../../OnboardingRoute/OnboardingStepPager'
import { MagicLinkLoading } from './MagicLinkLoading'

export default observer(function MagicLinkRoute(props: OnboardingStepProps) {
  const { isOnboarding = false, currentStep } = props
  const { t } = useTypedI18n()
  const { toast } = useToast()
  const {
    data: magicLinkSettings,
    isLoading,
    error
  } = useGetMagicLinkSettingsQuery()
  const { mutate: updateSettings, isPending: isSaving } =
    usePutMagicLinkSettingsQuery()
  const emailSubjectWrapperRef = useRef<HTMLDivElement>(null)
  const { magicLinkSettingsStore } = useStores()

  // load settings from middleware
  useEffect(() => {
    if (magicLinkSettings) {
      magicLinkSettingsStore.loadFromServerSettings(magicLinkSettings)
    }
  }, [magicLinkSettings, magicLinkSettingsStore])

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
      updateSettings,
      toast
    })
  }

  const handleLeave = () => {
    magicLinkSettingsStore.discardUnsavedChanges()
  }

  // Onboarding step validation function
  const validateStep = async (): Promise<OnboardingStepValidationResult> => {
    return magicLinkSettingsStore.validateOnboardingStep(() =>
      emailSubjectWrapperRef.current?.querySelector('input')?.focus()
    )
  }

  // Onboarding step save function
  const saveStep = async (): Promise<boolean> => {
    return await magicLinkSettingsStore.saveOnboardingStep(
      updateSettings,
      toast
    )
  }

  // Onboarding step unsaved changes check function
  const hasUnsavedChangesStep = (): boolean => {
    return magicLinkSettingsStore.hasUnsavedChangesForStep()
  }

  if (error) {
    throw error
  }
  if (isLoading || !magicLinkSettings) {
    return (
      <PageContentLoading>
        <MagicLinkLoading />
      </PageContentLoading>
    )
  }

  return (
    <Page
      breadcrumb={
        isOnboarding
          ? undefined
          : {
              label: t('routes.config.magiclink.title'),
              navigation: ROUTES.MAGICLINK
            }
      }
    >
      <PageContent>
        {isOnboarding && (
          <title>
            {t('routes.onboarding.documentTitleFormat', {
              stepTitle: t('routes.config.magiclink.title')
            })}
          </title>
        )}
        <LoginSettingsHeader
          title={t('routes.config.magiclink.title')}
          instructions={t('routes.config.magiclink.subtitle')}
          isStatusEnabled={magicLinkSettingsStore.active}
          showStatus={!isOnboarding}
          isSaveButtonDisabled={!magicLinkSettingsStore.unsavedChanges}
          isSaving={isSaving}
          protocol={
            isOnboarding
              ? undefined
              : t('routes.config.magiclink.protocol.label')
          }
          hideSaveButton={isOnboarding}
          handleSave={handleSave}
        />
        <PageContentBody>
          {/* GENERAL SETTINGS PANEL */}
          <PageSection>
            <Heading level={2} variant="h5">
              {t('routes.config.magiclink.general.title')}
            </Heading>

            {/* SIGN-UP */}
            {!isOnboarding && (
              <PageContentRow>
                <PageContentRowHeader>
                  <PageContentRowTitle className="text-base">
                    {t('routes.config.magiclink.general.signUp.title')}
                  </PageContentRowTitle>
                  <SectionSubtitle>
                    {t('routes.config.magiclink.general.signUp.subtitle')}
                  </SectionSubtitle>
                </PageContentRowHeader>
                <Switch
                  isSelected={magicLinkSettingsStore.signupEnabled}
                  onChange={(value: boolean) =>
                    magicLinkSettingsStore.setSignupEnabled(value)
                  }
                  data-testid={LoginSettingsSelectors.signUpSwitch}
                />
              </PageContentRow>
            )}

            {/* ACTIVE NEW ACCOUNT */}
            <PageContentRow>
              <PageContentRowHeader>
                <PageContentRowTitle className="text-base">
                  {t(
                    'routes.config.magiclink.general.activateNewAccount.title'
                  )}
                </PageContentRowTitle>
                <SectionSubtitle>
                  <TypedTrans
                    i18nKey="routes.config.magiclink.general.activateNewAccount.subtitle"
                    components={{
                      trustedDomainsLink: isOnboarding ? (
                        <span />
                      ) : (
                        <Link
                          href={ROUTES.SECURITY_SETTINGS}
                          variant="inline-link"
                        />
                      ),
                      userManagementLink: isOnboarding ? (
                        <span />
                      ) : (
                        <Link
                          testIdKey="user-management-link"
                          href={ROUTES.ACCOUNTS}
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
                data-testid={LoginSettingsSelectors.activateNewAccountSwitch}
              />
            </PageContentRow>
          </PageSection>

          {/* EXPIRY TIME SETTINGS PANEL */}
          <PageSection>
            <div className="flex flex-wrap">
              <PageContentRowHeader>
                <Heading level={2} variant="h5">
                  {t('routes.config.magiclink.expiryTime.title')}
                </Heading>
                <SectionSubtitle>
                  {t('routes.config.magiclink.expiryTime.subtitle')}
                </SectionSubtitle>
              </PageContentRowHeader>
              <div>
                <BoxLabel
                  iconBefore={<Clock />}
                  label={getSliderLabel(
                    magicLinkSettingsStore.getSecondsFromSliderTickValue()
                  )}
                  className="flex-1 gap-[10px] w-[160px] bg-[#E4E4E4] dark:bg-[#3A3A3A] dark:border-[#3A3A3A]"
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
            />
          </PageSection>

          {/* EMAIL SUBJECT SETTINGS PANEL */}
          <PageSection>
            <PageContentRowHeader>
              <Heading level={2} variant="h5">
                {t('routes.config.magiclink.email.title')}
              </Heading>
              <SectionSubtitle>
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
              />
            </div>
          </PageSection>

          {/* DEFAULT ROLE SETTINGS PANEL */}
          <PageSection>
            <PageContentRowHeader>
              <Heading level={2} variant="h5" id="default-role-heading">
                {t('routes.config.magiclink.roles.title')}
              </Heading>
              <SectionSubtitle>
                {t('routes.config.magiclink.roles.subtitle')}
              </SectionSubtitle>
            </PageContentRowHeader>
            <SelectRole
              roleId={magicLinkSettingsStore.defaultRoleId ?? ''}
              onSelectionChange={roleId =>
                magicLinkSettingsStore.setDefaultRoleId(roleId)
              }
              aria-labelledby="default-role-heading"
              isDisabled={isSaving}
            />
          </PageSection>
        </PageContentBody>

        <UnsavedChangesPrompt
          hasUnsavedChanges={magicLinkSettingsStore.unsavedChanges}
          onLeave={handleLeave}
        />
        {isOnboarding && currentStep && (
          <OnboardingStepPager
            currentStep={currentStep}
            validateStep={validateStep}
            saveStep={saveStep}
            hasUnsavedChanges={hasUnsavedChangesStep}
          />
        )}
      </PageContent>
    </Page>
  )
})
