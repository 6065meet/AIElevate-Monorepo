import { BasicHeader, Link } from '@ailevate/design-system'
import { useRouterState } from '@tanstack/react-router'
import { HelpCircleIcon } from 'lucide-react'
import { OrganizationPicker } from '@/src/components/organization-picker/OrganizationPicker'
import { Ability, usePermissions } from '@/src/hooks/usePermissions'
import { useTypedI18n } from '@/src/hooks/useTypedI18n'
import { useEnvironment, useStores } from '../../hooks/useStores'
import ConnectionErrorBanner from './ConnectionErrorBanner'
import MainBreadcrumbs from './MainBreadcrumbs'
import UserMenu from './UserMenu'

export default function MainNavigation() {
  const { t } = useTypedI18n()
  const router = useRouterState()
  const { currentUserCan } = usePermissions()
  const user = useStores().userStore?.user
  const currentRouteIsLogin = router.location.pathname === '/login'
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
            {currentUserCan(Ability.VIEW_HELP_LINK) &&
              environment.config.HELP_URL && (
                <Link
                  className="flex items-center justify-center w-8 h-8 rounded-full"
                  href={environment.config.HELP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <HelpCircleIcon />
                </Link>
              )}{' '}
            {user ? (
              <UserMenu user={user} />
            ) : currentRouteIsLogin ? null : (
              <Link href="/login">{t('usermenu.login')}</Link>
            )}
          </>
        }
      />
      <ConnectionErrorBanner />
    </>
  )
}
