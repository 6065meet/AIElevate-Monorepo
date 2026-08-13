import { TestSelectors } from '@/library-common-resources/testing'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import {
  Button,
  IconaGoogle,
  IconaMicrosoft,
  Skeleton
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import LoginHeader from '@/theme/LoginHeader'
import MagicLinkCheckEmail from './MagicLinkCheckEmail'
import MagicLinkCodeExpired from './MagicLinkCodeExpired'
import EmailInputForm from './MagicLinkEmailInputForm'

interface LoginRouteDialogContentProps {
  showCodeExpired: boolean
  showCheckEmail: boolean
  showEmailForm: boolean
  submittedEmail: string
  isLoadingSomething: boolean
  isLoadingLoginMethods: boolean
  showLoginRouteAlert: boolean
  enabledMethods: LoginDomain.LoginMethod[]
  alertContent: React.ReactNode
  onBackToMethods: () => void
  onExpiredToken: () => void
  onEmailSubmit: (email: string) => void
  onShowEmailFormChange: (show: boolean) => void
  onLoadingChange: (loading: boolean) => void
  onLoginMethodClick: (
    methodId: LoginDomain.AuthenticationMethodId
  ) => Promise<void>
}

/**
 * Updates the document title when the magic-link email flow is active.
 */
function ContinueWithEmailTitleOverride() {
  const { t } = useTypedI18n()

  return (
    <title>
      {t('document.title', {
        pageTitle: t('routes.login.form.magicLinkEmail.title')
      })}
    </title>
  )
}

/**
 * Renders available login method buttons (Microsoft, Google, Email, etc.).
 */
function LoginMethodsList({
  enabledMethods,
  isDisabled,
  onLoginMethodClick
}: {
  enabledMethods: LoginDomain.LoginMethod[]
  isDisabled: boolean
  onLoginMethodClick: (
    methodId: LoginDomain.AuthenticationMethodId
  ) => Promise<void>
}) {
  const { rbacStore } = useStores()
  const { t } = useTypedI18n()

  return (
    <ul
      className="flex flex-col gap-4"
      data-testid={TestSelectors.pages.LoginRouteSelectors.loginMethods.list}
    >
      {enabledMethods.map(method => (
        <li key={method.name}>
          <Button
            type="button"
            onClick={() => onLoginMethodClick(method.id)}
            className="w-full"
            isDisabled={isDisabled}
            aria-label={t(`routes.login.form.submit.${method.id}.ariaLabel`)}
            testIdKey={TestSelectors.helpers.formatTestIdKey(
              TestSelectors.pages.LoginRouteSelectors.loginMethods
                .buttonKeyFormat,
              { methodId: method.id }
            )}
          >
            <span
              className="flex items-center justify-center gap-2"
              role="presentation"
              aria-hidden="true"
            >
              <TypedTrans
                i18nKey={`routes.login.form.submit.${method.id}.label`}
                defaults="Login"
                components={{
                  microsoft: <IconaMicrosoft height="1.25rem" />,
                  google: <IconaGoogle height="1.5rem" />
                }}
              />
            </span>
          </Button>
        </li>
      ))}

      {rbacStore.isFeatureFlagEnabled(
        'permanent-ux-ai-12497-enable-internal-endpoints'
      ) && (
        <li key="internal-user-login-button">
          <Button
            type="button"
            onClick={() => {
              localStorage.setItem('urlBeforeLogin', window.location.href)
              window.location.href = '/internal-login'
            }}
            className="w-full"
            aria-label={t(`routes.login.form.submit.internal.ariaLabel`)}
            testIdKey={TestSelectors.helpers.formatTestIdKey(
              TestSelectors.pages.LoginRouteSelectors.loginMethods
                .buttonKeyFormat,
              { methodId: 'internal' }
            )}
          >
            <span
              className="flex items-center justify-center gap-2"
              role="presentation"
              aria-hidden="true"
            >
              <TypedTrans
                i18nKey={`routes.login.form.submit.internal.label`}
                defaults="Login"
                components={{
                  microsoft: <IconaMicrosoft height="1.25rem" />,
                  google: <IconaGoogle height="1.5rem" />
                }}
              />
            </span>
          </Button>
        </li>
      )}
    </ul>
  )
}

/**
 * Dialog body for login that switches between magic-link states,
 * route alerts, and default login methods.
 */
export default function LoginRouteDialogContent({
  showCodeExpired,
  showCheckEmail,
  showEmailForm,
  submittedEmail,
  isLoadingSomething,
  isLoadingLoginMethods,
  showLoginRouteAlert,
  enabledMethods,
  alertContent,
  onBackToMethods,
  onExpiredToken,
  onEmailSubmit,
  onShowEmailFormChange,
  onLoadingChange,
  onLoginMethodClick
}: LoginRouteDialogContentProps) {
  if (showCodeExpired) {
    return (
      <>
        <ContinueWithEmailTitleOverride />
        <MagicLinkCodeExpired
          onBack={onBackToMethods}
          onExpiredToken={onExpiredToken}
        />
      </>
    )
  }

  if (showCheckEmail) {
    return (
      <>
        <ContinueWithEmailTitleOverride />
        <MagicLinkCheckEmail
          onBack={onBackToMethods}
          email={submittedEmail}
          onLoadingChange={onLoadingChange}
          onExpiredToken={onExpiredToken}
          isDisabled={isLoadingSomething}
        />
      </>
    )
  }

  if (showEmailForm) {
    return (
      <>
        <ContinueWithEmailTitleOverride />
        <LoginHeader />
        <EmailInputForm
          onBack={() => onShowEmailFormChange(false)}
          onSubmit={onEmailSubmit}
          onLoadingChange={onLoadingChange}
          isDisabled={isLoadingSomething}
        />
      </>
    )
  }

  const showEnabledMethods =
    !showLoginRouteAlert && !isLoadingLoginMethods && enabledMethods.length > 0

  return (
    <>
      <LoginHeader />
      {alertContent}
      {!showLoginRouteAlert && isLoadingLoginMethods && (
        <Skeleton
          className="h-24 w-full"
          data-testid={
            TestSelectors.pages.LoginRouteSelectors.loginMethods.skeleton
          }
        />
      )}
      {showEnabledMethods && (
        <LoginMethodsList
          enabledMethods={enabledMethods}
          isDisabled={isLoadingSomething}
          onLoginMethodClick={onLoginMethodClick}
        />
      )}
    </>
  )
}
