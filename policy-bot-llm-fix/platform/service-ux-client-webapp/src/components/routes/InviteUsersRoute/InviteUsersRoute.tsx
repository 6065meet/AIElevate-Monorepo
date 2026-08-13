import { MailIcon } from 'lucide-react'
import { observer } from 'mobx-react-lite'
import { useEffect, useRef } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import { Button, TextField } from '@/service-design-system'
import { FieldCounter } from '@/src/components/ui/FieldCounter'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageContentHeader from '@/src/components/ui/PageContentHeader'
import PageHeader from '@/src/components/ui/PageHeader'
import PageSection from '@/src/components/ui/PageSection'
import { useOnboardingConfirmation } from '@/src/hooks/useOnboardingConfirmation'
import { useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import type {
  OnboardingStepProps,
  OnboardingStepValidationResult
} from '@/src/types/OnboardingStepRef'
import { TextAndInfoTooltip } from '../../common/TextAndInfoTooltip'
import PageContent from '../../ui/PageContent'
import OnboardingStepPager from '../OnboardingRoute/OnboardingStepPager'

export default observer(function InviteUsersRoute(props: OnboardingStepProps) {
  const { isOnboarding = false, currentStep } = props
  const { t } = useTypedI18n()
  const { inviteUsersStore: store } = useStores()
  const { toast } = useToast()
  const { createShowConfirm } = useOnboardingConfirmation()

  // Refs for input field wrappers to enable focusing on validation errors
  const emailSubjectWrapperRef = useRef<HTMLDivElement>(null)
  const messageContentWrapperRef = useRef<HTMLDivElement>(null)
  const recipientEmailsWrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Initialize the store when component mounts
    store.load()

    // Cleanup function to clear validation errors when component unmounts
    return () => {
      store.clearValidationErrors()
    }
  }, [store])

  // Focus callback functions for the store
  const focusCallbacks = {
    focusEmailSubject: () => {
      if (emailSubjectWrapperRef.current) {
        const input = emailSubjectWrapperRef.current.querySelector('input')
        if (input) {
          input.focus()
          input.select()
        }
      }
    },
    focusMessageContent: () => {
      if (messageContentWrapperRef.current) {
        const textarea =
          messageContentWrapperRef.current.querySelector('textarea')
        if (textarea) {
          textarea.focus()
          textarea.select()
        }
      }
    },
    focusRecipientEmails: (firstInvalidEmail?: string | null) => {
      if (recipientEmailsWrapperRef.current) {
        const textarea =
          recipientEmailsWrapperRef.current.querySelector('textarea')
        if (textarea) {
          textarea.focus()

          // Find the first invalid email and select it
          const recipientText = store.recipientEmails

          if (firstInvalidEmail) {
            const startIndex = recipientText.indexOf(firstInvalidEmail)
            const endIndex = startIndex + firstInvalidEmail.length
            textarea.setSelectionRange(startIndex, endIndex)
          } else {
            // Fallback to selecting all text if we can't find the specific invalid email
            textarea.select()
          }
        }
      }
    }
  }

  const handleInviteClick = async () => {
    await store.handleInviteWithUI({
      toast,
      focusCallbacks
    })
  }

  // Onboarding step validation function
  const validateStep = async (): Promise<OnboardingStepValidationResult> => {
    return store.validateOnboardingStep({
      showConfirm: createShowConfirm()
    })
  }

  // Onboarding step save function
  const saveStep = async (): Promise<boolean> => {
    return store.saveOnboardingStep()
  }

  return (
    <PageContent
      testIdKey={TestSelectors.pages.InviteUsersRouteSelectors.containerKey}
    >
      {isOnboarding && (
        <title>
          {t('routes.onboarding.documentTitleFormat', {
            stepTitle: t('routes.inviteUsers.title')
          })}
        </title>
      )}
      <PageContentHeader>
        <PageHeader
          testIdKey={
            TestSelectors.pages.InviteUsersRouteSelectors.pageHeaderKey
          }
          title={t('routes.inviteUsers.pageTitle')}
          instructions={t('routes.inviteUsers.description')}
        />
      </PageContentHeader>

      <PageContentBody>
        <PageSection
          testIdKey={
            TestSelectors.pages.InviteUsersRouteSelectors.email.sectionKey
          }
        >
          <PageHeader
            subHeader
            testIdKey={
              TestSelectors.pages.InviteUsersRouteSelectors.email.titleKey
            }
            title={t('routes.inviteUsers.email.title')}
            instructions={t('routes.inviteUsers.email.description')}
          />

          {/* Email subject line */}
          <div ref={emailSubjectWrapperRef}>
            <TextField
              autoFocus
              id="email-subject"
              testIdKey={
                TestSelectors.pages.InviteUsersRouteSelectors.email
                  .subjectInputKey
              }
              label={t('routes.inviteUsers.email.subjectLabel')}
              value={store.emailSubject}
              onChange={value => {
                store.handleEmailSubjectChange(String(value), {
                  clearValidationOnChange: true
                })
              }}
              placeholder={t('routes.inviteUsers.email.subjectPlaceholder')}
              autoComplete="off"
              isInvalid={store.emailSubjectErrors.length > 0}
              errorMessage={store.emailSubjectErrors.join(', ')}
            />
          </div>

          {/* Message content */}
          <div ref={messageContentWrapperRef}>
            <TextField
              id="message-content"
              testIdKey={
                TestSelectors.pages.InviteUsersRouteSelectors.email
                  .messageContentInputKey
              }
              label={t('routes.inviteUsers.email.contentLabel')}
              value={store.messageContent}
              onChange={value => {
                store.handleMessageContentChange(String(value), {
                  clearValidationOnChange: true
                })
              }}
              placeholder={t('routes.inviteUsers.email.contentPlaceholder')}
              autoComplete="off"
              textArea
              isInvalid={store.messageContentErrors.length > 0}
              errorMessage={store.messageContentErrors.join(', ')}
            />
          </div>
          <FieldCounter
            testIdKey={
              TestSelectors.pages.InviteUsersRouteSelectors.email
                .messageContentCounterKey
            }
            current={store.messageContentCharacterCount}
            max={store.messageContentMaxCharacters}
            unit="Characters"
            show={!store.messageContentErrors.length}
          />

          {/* Recipient Email(s) */}
          <div className="relative">
            <div ref={recipientEmailsWrapperRef}>
              <TextField
                id="recipient-emails"
                testIdKey={
                  TestSelectors.pages.InviteUsersRouteSelectors.email
                    .recipientEmailsInputKey
                }
                label={
                  <TextAndInfoTooltip
                    testIdKey={
                      TestSelectors.pages.InviteUsersRouteSelectors.email
                        .recipientEmailInfoButtonKey
                    }
                    label={t('routes.inviteUsers.email.emailsLabel')}
                    tooltip={t('routes.inviteUsers.email.emailsTooltip')}
                  />
                }
                value={store.recipientEmails}
                onChange={value => {
                  store.handleRecipientEmailsChange(String(value), {
                    clearValidationOnChange: true
                  })
                }}
                placeholder={t('routes.inviteUsers.email.emailsPlaceholder')}
                autoComplete="off"
                textArea
                isInvalid={store.recipientEmailsErrors.length > 0}
                errorMessage={store.recipientEmailsErrors.join(', ')}
              />
            </div>
          </div>
          <FieldCounter
            testIdKey={
              TestSelectors.pages.InviteUsersRouteSelectors.email
                .recipientEmailsCounterKey
            }
            current={store.recipientCount}
            max={store.recipientMaxEmails}
            unit="Emails"
            show={!store.recipientEmailsErrors.length}
          />
        </PageSection>

        <div>
          <Button
            testIdKey={
              TestSelectors.pages.InviteUsersRouteSelectors.email
                .inviteButtonKey
            }
            variant="default"
            iconBefore={<MailIcon size={20} />}
            onClick={handleInviteClick}
            aria-label={t('routes.inviteUsers.email.inviteButton')}
          >
            {t('routes.inviteUsers.email.inviteButton')}
          </Button>
        </div>
      </PageContentBody>

      {isOnboarding && currentStep && (
        <OnboardingStepPager
          currentStep={currentStep}
          validateStep={validateStep}
          saveStep={saveStep}
        />
      )}
    </PageContent>
  )
})
