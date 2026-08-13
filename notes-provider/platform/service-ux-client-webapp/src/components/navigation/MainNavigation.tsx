import { useRouterState } from '@tanstack/react-router'
import { HelpCircleIcon } from 'lucide-react'
import { BasicHeader, ExternalLink, Link } from '@/service-design-system'
import { OrganizationPicker } from '@/src/components/organization-picker/OrganizationPicker'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { ROUTES } from '@/src/routes/config/routeConstants'
import { useEnvironment, useStores } from '../../hooks/useStores'
import ConnectionErrorBanner from './ConnectionErrorBanner'
import MainBreadcrumbs from './MainBreadcrumbs'
import UserMenu from './UserMenu'

export default function MainNavigation() {
  const { t } = useTypedI18n()
  const router = useRouterState()
  const stores = useStores()
  const user = stores.userStore?.user
  const currentRouteIsLogin = router.location.pathname === ROUTES.LOGIN
  const environment = useEnvironment()

  if (currentRouteIsLogin) return null

  return (
    <>
      <BasicHeader
        className="print:hidden"
        isBackgroundTransparent
        left={<MainBreadcrumbs />}
        right={
          <>
            <OrganizationPicker />
            {environment.config.HELP_URL && (
              <ExternalLink
                testIdKey="help-link"
                variant="ghost"
                size="icon"
                className="w-8 h-8 rounded-full"
                href={environment.config.HELP_URL}
                iconBefore={<HelpCircleIcon />}
                iconAfter={null}
              />
            )}{' '}
            {user ? (
              <UserMenu user={user} />
            ) : currentRouteIsLogin ? null : (
              <Link testIdKey="login-link" href="/login">
                {t('usermenu.login')}
              </Link>
            )}
          </>
        }
      />
      <ConnectionErrorBanner />
    </>
  )
}
