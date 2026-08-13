import { Outlet, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect, useState } from 'react'
import { TestSelectors } from '@/library-common-resources/testing'
import type { UserDomain } from '@/library-common-resources/validators/domains/User'
import {
  AnimatedMorphingGradients,
  BasicFooter,
  Button,
  Dialog,
  ExternalLink,
  IconaGoogle,
  IconaMicrosoft,
  Link,
  LoadingAnimation,
  Skeleton
} from '@/service-design-system'
import { TypedTrans } from '@/src/components/common/TypedTrans'
import { USER_ROLES } from '@/src/constants/UserRoles'
import { useAuth } from '@/src/hooks/useAuth'
import { useDebugLog } from '@/src/hooks/useDebugLog'
import { useEnvironment, useStores } from '@/src/hooks/useStores'
import { useToast } from '@/src/hooks/useToast'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { convertErrorToTranslationKey } from '@/src/libs/helpers/strings'
import { useGetLoginMethodsQuery } from '@/src/queries/useGetLoginMethodsQuery'
import { ROUTES } from '@/src/routes/config/routeConstants'
import LoginHeader from '@/theme/LoginHeader'
import { isConnectionLostError } from '../../ui/ErrorPage'
import MagicLinkCheckEmail from './MagicLinkCheckEmail'
import MagicLinkCodeExpired from './MagicLinkCodeExpired'
import EmailInputForm from './MagicLinkEmailInputForm'
import { ensureLoginError } from './types'

// Using centralized role constant instead of hardcoded string
const USER_ROLE_ADMIN: UserDomain.UserRoleEnum = USER_ROLES.ADMIN

interface LoginRouteAlertProps {
  title?: React.ReactNode
  message?: React.ReactNode
  footer?: React.ReactNode
}

const LoginRouteAlert = observer(
  ({ title, message, footer }: LoginRouteAlertProps) => {
    return (
      <div
        data-testid={TestSelectors.pages.LoginRouteSelectors.alert.container}
      >
        <div
          className="flex flex-col gap-2 bg-[#F5F5F5] text-[#DC2626] p-4 mb-[2.5rem]"
          role="alert"
        >
          {title && (
            <p
              className="font-bold leading-[150%]"
              data-testid={TestSelectors.pages.LoginRouteSelectors.alert.title}
            >
              {title}
            </p>
          )}
          {message && (
            <p
              className="font-medium leading-[150%]"
              data-testid={
                TestSelectors.pages.LoginRouteSelectors.alert.message
              }
            >
              {message}
            </p>
          )}
        </div>
        {footer && (
          <div
            data-testid={TestSelectors.pages.LoginRouteSelectors.alert.footer}
          >
            {footer}
          </div>
        )}
      </div>
    )
  }
)

export default observer(function LoginRoute() {
  const stores = useStores()

  const debugLog = useDebugLog()

  const { t, i18n, tUnsafe } = useTypedI18n()
  const { login } = useAuth()
  const { toast } = useToast()
  const routeMatches = useMatches()
  const [showEmailForm, setShowEmailForm] = useState(false)
  const [showCheckEmail, setShowCheckEmail] = useState(false)
  const [showCodeExpired, setShowCodeExpired] = useState(false)
  const [submittedEmail, setSubmittedEmail] = useState('')
  const [loginRouteAlert, setLoginRouteAlert] = useState<
    LoginRouteAlertProps | undefined
  >()
  const [loading, setLoading] = useState(false)
  const rawErrorParam = new URLSearchParams(window.location.search).get('error')
  const adminEmailParam = new URLSearchParams(window.location.search).get(
    'admin_email'
  )
  // First try to match the raw error directly, then try converting it to a translation key
  const errorParam =
    ensureLoginError(rawErrorParam) ||
    ensureLoginError(
      rawErrorParam ? convertErrorToTranslationKey(rawErrorParam) : null
    ) ||
    // If we have a raw error but no matching enum value, use 'unknown' to trigger toast
    (rawErrorParam ? 'unknown' : null)
  const { userStore } = useStores()
  const environment = useEnvironment()
  const config = environment.config

  useEffect(() => {
    userStore.setIsLoginRoute(true)
    // when unmounting the component, reset the isLoginRoute state
    return () => {
      userStore.setIsLoginRoute(false)
    }
  }, [userStore])

  // handle middleware login error
  useEffect(() => {
    if (errorParam) {
      // disable auto login if we get any error, to prevent infinite redirect loops
      localStorage.setItem('disableAutoLogin', 'true')
      const loginEmail = sessionStorage.getItem('loginEmail') || ''
      switch (errorParam) {
        case 'email_invalid_code':
          setShowEmailForm(true)
          setShowCheckEmail(true)
          setSubmittedEmail(loginEmail)
          break
        case 'email_expired_code':
        case 'email_invalid_token':
          handleExpiredToken()
          break
        default: {
          //check if we have a translation for the error
          const sanitizedErrorOrMessage =
            convertErrorToTranslationKey(errorParam)

          // Special handling for connection_lost error - check if user is admin
          let finalErrorKey = sanitizedErrorOrMessage
          if (sanitizedErrorOrMessage === 'connection_lost') {
            // Check if user is admin (might be from previous session stored in userStore)
            const isAdmin =
              userStore.user?.roles?.some(role => role === USER_ROLE_ADMIN) ||
              false
            if (isAdmin) {
              finalErrorKey = 'connection_lost_admin'
            }
          }

          const knownErrorPrefixKey =
            `routes.login.errors.${finalErrorKey}` as const
          const isKnownError = i18n.exists(knownErrorPrefixKey)
          if (isKnownError) {
            // Prepare interpolation data (e.g., admin_email for onboarding_in_progress)
            const interpolationData: Record<string, string> = {}
            if (finalErrorKey === 'onboarding_in_progress' && adminEmailParam) {
              interpolationData.admin_email = adminEmailParam
            }

            const routeAlert: LoginRouteAlertProps = {
              title: t(`${knownErrorPrefixKey}.title`),
              message: tUnsafe(
                `${knownErrorPrefixKey}.message`,
                interpolationData
              ),
              footer: (
                <div className="flex flex-col gap-6">
                  <ExternalLink
                    testIdKey={
                      TestSelectors.pages.LoginRouteSelectors.alert
                        .supportLinkKey
                    }
                    href={config.SUPPORT_URL}
                    iconAfter={null}
                  >
                    {t('routes.login.form.errors.buttons.contactSupport')}
                  </ExternalLink>
                  <Link
                    testIdKey={
                      TestSelectors.pages.LoginRouteSelectors.alert.loginLinkKey
                    }
                    variant="link"
                    href={ROUTES.LOGIN}
                    onClick={() => setLoginRouteAlert(undefined)}
                  >
                    {t('routes.login.form.errors.buttons.backToLogin')}
                  </Link>
                </div>
              )
            } as LoginRouteAlertProps
            debugLog.log(
              'Setting login route alert for known error:',
              errorParam,
              routeAlert
            )
            setLoginRouteAlert(routeAlert)
          } else {
            // Show a toast error notification for unhandled error types
            toast({
              title: t('routes.login.errors.unknown.title'),
              description: t('routes.login.errors.unknown.message'),
              variant: 'destructive'
            })
          }
        }
      }
    }
  }, [errorParam]) // in case the URL changes and we get a new error param, re-run this effect

  /**
   * For now, a random string is given. In the future, need to define how
   * the tenant ID (different from user id? assuming login methods are tied to organizations?)
   * are set and then passed in this query
   */
  const {
    data: supportedLoginMethods,
    isLoading: isLoadingLoginMethods,
    error: loadingLoginMethodsError
  } = useGetLoginMethodsQuery()

  /* detect if the error is a connection lost error (a 503), if so we should re-throw it so it is caught by the error boundary */
  useEffect(() => {
    if (isConnectionLostError(loadingLoginMethodsError)) {
      throw loadingLoginMethodsError
    }
  }, [loadingLoginMethodsError])

  const handleLogin = async (methodName: string) => {
    if (methodName === 'Email') {
      setShowEmailForm(true)
    } else {
      setLoading(true)
      try {
        await login()
      } finally {
        setLoading(false)
      }
    }
  }

  const handleEmailSubmit = (email: string) => {
    setSubmittedEmail(email)
    setShowEmailForm(false)
    setShowCheckEmail(true)
  }
  const handleBackToMethods = () => {
    setShowCodeExpired(false)
    setShowCheckEmail(false)
    setShowEmailForm(false)
    setSubmittedEmail('')
    // clear error parameter from URL
    const url = new URL(window.location.href)
    url.searchParams.delete('error')
    window.history.replaceState({}, '', url)
    // remove email from browser storage
    sessionStorage.removeItem('loginEmail')
  }
  const handleExpiredToken = () => {
    setShowCodeExpired(true)
    setShowCheckEmail(false)
    setShowEmailForm(false)
    setSubmittedEmail('')
  }
  const ContinueWithEmailTitleOverride = () => (
    <title>
      {t('document.title', {
        pageTitle: t('routes.login.form.magicLinkEmail.title')
      })}
    </title>
  )

  const getFooterLinks = () => {
    //get the footer links as an array from the translation file
    const footerLinks = []
    const supportLabel = t('routes.login.footer.links.support')

    if (config.SUPPORT_URL && supportLabel) {
      footerLinks.push({
        label: supportLabel,
        url: config.SUPPORT_URL,
        testidKey: TestSelectors.pages.LoginRouteSelectors.footer.supportLinkKey
      })
    }

    const documentationLabel = t('routes.login.footer.links.documentation')
    if (
      config.FOOTER_DOCUMENTATION_URL &&
      documentationLabel &&
      stores.userStore.anonymousUserCan('VIEW_LOGIN_DOCUMENTATION')
    ) {
      footerLinks.push({
        label: documentationLabel,
        url: config.FOOTER_DOCUMENTATION_URL,
        testidKey:
          TestSelectors.pages.LoginRouteSelectors.footer.documentationLinkKey
      })
    }

    const companyWebsiteLabel = t('routes.login.footer.links.companyWebsite')
    if (config.FOOTER_COMPANY_WEBSITE_URL && companyWebsiteLabel) {
      footerLinks.push({
        label: companyWebsiteLabel,
        url: config.FOOTER_COMPANY_WEBSITE_URL,
        testidKey:
          TestSelectors.pages.LoginRouteSelectors.footer.companyWebsiteLinkKey
      })
    }

    return footerLinks
  }

  const enabledMethods = supportedLoginMethods
    ? supportedLoginMethods.filter(method => method.active)
    : []

  const noEnabledLoginMethodsWereReturned =
    supportedLoginMethods && enabledMethods?.length === 0
  const showLoginMethodsError =
    noEnabledLoginMethodsWereReturned || loadingLoginMethodsError
  const calculatedLoginRouteAlert: LoginRouteAlertProps | undefined =
    showLoginMethodsError
      ? {
          title: t('routes.login.form.errors.failedToLoadLoginMethods'),
          footer: (
            <div className="flex flex-col gap-6">
              <Button
                variant="link"
                onClick={() => window.location.reload()}
                testIdKey={
                  TestSelectors.pages.LoginRouteSelectors.alert
                    .reloadPageButtonKey
                }
              >
                {t('routes.login.form.errors.buttons.reloadPage')}
              </Button>
              <ExternalLink
                href={config.SUPPORT_URL}
                iconAfter={null}
                testIdKey={
                  TestSelectors.pages.LoginRouteSelectors.alert.supportLinkKey
                }
              >
                {t('routes.login.form.errors.buttons.contactSupport')}
              </ExternalLink>
            </div>
          )
        }
      : loginRouteAlert
  const showLoginRouteAlert = !!calculatedLoginRouteAlert

  const lastMatch = routeMatches[routeMatches.length - 1]
  const isSubRoute =
    lastMatch.routeId.indexOf(ROUTES.LOGIN) !== -1 &&
    lastMatch.routeId !== ROUTES.LOGIN
  const footerLinks = getFooterLinks()
  const isLoadingSomething = isLoadingLoginMethods || loading

  // auto login for Microsoft
  useEffect(() => {
    const disableAutoLogin = localStorage.getItem('disableAutoLogin') === 'true'
    const authMethod = 'Microsoft EntraID'
    const microsoftAutoLogin = supportedLoginMethods?.find(
      method => method.name === authMethod && method.auto_login && method.active
    )
    if (
      microsoftAutoLogin &&
      !errorParam &&
      !disableAutoLogin &&
      !isSubRoute &&
      !isLoadingLoginMethods &&
      !showLoginRouteAlert &&
      enabledMethods
    ) {
      debugLog.log(`Auto logging in with ${authMethod}...`)
      handleLogin(authMethod)
      return
    }
  }, [
    supportedLoginMethods,
    isLoadingLoginMethods,
    showLoginRouteAlert,
    enabledMethods,
    isSubRoute,
    errorParam
  ])

  if (isSubRoute) {
    return (
      <div data-testid={TestSelectors.pages.LoginRouteSelectors.subRoute}>
        <Outlet />
      </div>
    )
  }
  const showEnabledMethods =
    !showLoginRouteAlert && !isLoadingLoginMethods && enabledMethods?.length > 0

  return (
    <div
      data-testid={TestSelectors.pages.LoginRouteSelectors.container}
      className="w-screen h-screen"
    >
      <AnimatedMorphingGradients applyTextStyles={false}>
        <Dialog
          className="w-[440px] text-sm p-10 border-none"
          isOpen={true}
          isDismissable={false}
          closeButton={false}
          modal={false}
          aria-label={t('routes.login.dialog.ariaLabel')}
          testIdKey={TestSelectors.pages.LoginRouteSelectors.dialog}
        >
          <div className="flex flex-col gap-10">
            {isLoadingSomething && (
              <LoadingAnimation
                block="parent"
                data-testid={
                  TestSelectors.pages.LoginRouteSelectors.loadingAnimation
                }
              />
            )}
            {showCodeExpired ? (
              <>
                <ContinueWithEmailTitleOverride />
                <MagicLinkCodeExpired
                  onBack={handleBackToMethods}
                  onExpiredToken={handleExpiredToken}
                />
              </>
            ) : showCheckEmail ? (
              <>
                <ContinueWithEmailTitleOverride />
                <MagicLinkCheckEmail
                  onBack={handleBackToMethods}
                  email={submittedEmail}
                  onLoadingChange={setLoading}
                  onExpiredToken={handleExpiredToken}
                  isDisabled={isLoadingSomething}
                />
              </>
            ) : showEmailForm ? (
              <>
                <ContinueWithEmailTitleOverride />
                <LoginHeader />
                <EmailInputForm
                  onBack={() => setShowEmailForm(false)}
                  onSubmit={handleEmailSubmit}
                  onLoadingChange={setLoading}
                  isDisabled={isLoadingSomething}
                />
              </>
            ) : (
              <>
                <LoginHeader />
                {showLoginRouteAlert && calculatedLoginRouteAlert && (
                  <LoginRouteAlert {...calculatedLoginRouteAlert} />
                )}
                {!showLoginRouteAlert && isLoadingLoginMethods && (
                  <Skeleton
                    className="h-24 w-full"
                    data-testid={
                      TestSelectors.pages.LoginRouteSelectors.loginMethods
                        .skeleton
                    }
                  />
                )}
                {showEnabledMethods && (
                  <ul
                    className="flex flex-col gap-4"
                    data-testid={
                      TestSelectors.pages.LoginRouteSelectors.loginMethods.list
                    }
                  >
                    {enabledMethods.map(method => (
                      <li key={method.name}>
                        <Button
                          onClick={() => handleLogin(method.name)}
                          className="w-full"
                          isDisabled={isLoadingSomething}
                          aria-label={t(
                            `routes.login.form.submit.${method.id}.ariaLabel`
                          )}
                          testIdKey={`${TestSelectors.pages.LoginRouteSelectors.loginMethods.buttonKey}-${method.id}`}
                        >
                          <span
                            className="flex items-center justify-center gap-2"
                            role="presentation"
                            aria-hidden="true"
                          >
                            <TypedTrans
                              i18nKey={`routes.login.form.submit.${method.id}.label`} // optional -> fallbacks to defaults if not provided
                              defaults="Login" // optional defaultValue, probably shouldn't be used but good to have a default
                              components={{
                                microsoft: <IconaMicrosoft height="1.25rem" />,
                                google: <IconaGoogle height="1.5rem" />
                              }}
                            />
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </Dialog>
        {/* use 'dark' class to force dark on footer because of the gradient animation  */}
        <BasicFooter
          className="fixed bottom-0 left-0 right-0 dark"
          isBackgroundTransparent
          left={t('common.copyright', {
            year: new Date().getFullYear().toString()
          })}
          right={
            footerLinks &&
            Array.isArray(footerLinks) &&
            footerLinks.map(link => (
              <ExternalLink
                variant="link"
                className="p-0 text-white"
                href={link.url}
                key={link.url}
                iconAfter={null}
                testIdKey={link.testidKey}
              >
                {link.label}
              </ExternalLink>
            ))
          }
        />
      </AnimatedMorphingGradients>
    </div>
  )
})
