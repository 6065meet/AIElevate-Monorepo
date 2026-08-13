import { Outlet, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useEffect } from 'react'
import { AuthStatusRouteSelectors } from '@/library-common-resources/testing/selectors/pages'
import type { LoginDomain } from '@/library-common-resources/validators/domains/Login'
import { Skeleton } from '@/service-design-system'
import Page from '@/src/components/ui/Page'
import PageContent from '@/src/components/ui/PageContent'
import PageContentBody from '@/src/components/ui/PageContentBody'
import PageHeader from '@/src/components/ui/PageHeader'
import { useStores } from '@/src/hooks/useStores'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useGetLoginMethodsQuery } from '@/src/queries/useGetLoginMethodsQuery'
import AuthCard from './AuthCard'

const mapLoginMethod = (loginMethodId: LoginDomain.AuthenticationMethodId) => {
  switch (loginMethodId) {
    case 'microsoft':
      return { route: '/config/microsoft', authType: 'OAuth' }
    case 'email':
      return { route: '/config/magiclink', authType: 'Ailevate' }
    case 'saml':
      return { route: '/config/saml', authType: 'SAML 2.0' }
    default:
      throw new Error(`Unsupported login method: ${loginMethodId}`)
  }
}

const SKELETON_CARDS = ['microsoft-loading', 'email-loading'] as const

export default observer(function AuthRoute() {
  const { t } = useTypedI18n()
  const { authMethodStatusStore } = useStores()
  const { data: supportedLoginMethods, isLoading } = useGetLoginMethodsQuery()
  const matches = useMatches()
  const isAuthStatusRoute =
    matches?.[matches.length - 1]?.routeId === '/config/status'

  // Initialize auth method status store when login methods are available
  useEffect(() => {
    if (supportedLoginMethods && !authMethodStatusStore.isInitializing) {
      authMethodStatusStore.initialize(supportedLoginMethods)
    }
  }, [supportedLoginMethods, authMethodStatusStore])

  // Early return for child routes
  if (!isAuthStatusRoute) {
    return (
      <PageContent className="p-0">
        <Outlet />
      </PageContent>
    )
  }

  // Translate known auth method names and protocols for display.
  const translateAuthMethod = (
    id: LoginDomain.AuthenticationMethodId,
    apiName: string
  ) => {
    switch (id) {
      case 'email':
        return t('routes.config.status.authMethods.email')
      case 'microsoft':
        return t('routes.config.status.authMethods.microsoft')
      case 'saml':
        return t('routes.config.status.authMethods.saml')
      default:
        return apiName
    }
  }

  const translateAuthProtocol = (
    id: LoginDomain.AuthenticationMethodId,
    mappedProtocol: string
  ) => {
    switch (id) {
      case 'email':
        return t('routes.config.status.authMethods.emailProtocol')
      case 'microsoft':
        return t('routes.config.status.authMethods.microsoftProtocol')
      case 'saml':
        return t('routes.config.status.authMethods.samlProtocol')
      default:
        return mappedProtocol
    }
  }

  // Map login methods to include route/authType, then override display
  // name and protocol via translations so the seed data stays untouched.
  const mappedLoginMethods = (supportedLoginMethods ?? []).map(method => {
    const mapped = mapLoginMethod(method.id)

    return {
      ...method,
      ...mapped,
      name: translateAuthMethod(method.id, method.name),
      authType: translateAuthProtocol(method.id, mapped.authType)
    }
  })

  return (
    <Page
      breadcrumb={{
        label: t('routes.config.status.title'),
        navigation: '/config/status'
      }}
    >
      <PageContent data-testid={AuthStatusRouteSelectors.container}>
        <PageHeader
          title={t('routes.config.status.title')}
          instructions={t('routes.config.status.description')}
          testIdKey="auth-status-page"
        />
        <PageContentBody className="-ml-1">
          {isLoading ? (
            <div
              data-testid={AuthStatusRouteSelectors.skeleton}
              role="status"
              aria-label={t('routes.config.status.loading')}
              aria-busy="true"
              className="flex flex-col space-y-4 mt-4"
            >
              {SKELETON_CARDS.map(id => (
                <Skeleton key={id} className="h-[64px] w-[560px] rounded-xl" />
              ))}
            </div>
          ) : (
            <div
              data-testid={AuthStatusRouteSelectors.authCards.container}
              className="flex flex-col gap-4 max-w-2xl pt-4 pl-1"
            >
              {mappedLoginMethods?.map(card => (
                <AuthCard key={card.name} card={card} testIdKey={card.id} />
              ))}
            </div>
          )}
        </PageContentBody>
      </PageContent>
    </Page>
  )
})
