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
    // ↓ Not implemented yet
    case 'saml':
      return { route: '/config/saml', authType: 'SAMLv3' }
    case 'google':
      return { route: '/config/google', authType: 'OAuth' }
    default:
      throw new Error(`Unsupported login method: ${loginMethodId}`)
  }
}

const SKELETON_CARDS = [
  'saml-loading',
  'microsoft-loading',
  'google-loading',
  'email-loading'
] as const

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

  // Move mapping logic here and add default empty array
  const mappedLoginMethods = (supportedLoginMethods ?? []).map(method => ({
    ...method,
    ...mapLoginMethod(method.id)
  }))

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
            // biome-ignore lint/a11y/useSemanticElements: changing it to an output causes visual bugs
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
