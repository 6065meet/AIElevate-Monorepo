import { Outlet, useMatches } from '@tanstack/react-router'
import { observer } from 'mobx-react-lite'
import { useTranslation } from 'react-i18next'
import DashboardRouteRenderer from '@/src/components/ui/Dashboard/DashboardRouteRenderer'
import Page from '@/src/components/ui/Page'
import { useStores } from '@/src/hooks/useStores'
import { ROUTES } from '@/src/routes/config/routeConstants'
import DebugPanel from './DebugPanel'

export default observer(() => {
  const { dashboardStore, rootStore } = useStores()
  const matches = useMatches()
  const lastMatch = matches[matches.length - 1]
  const route = dashboardStore.getRouteConfig()
  const { t } = useTranslation()

  // Check if debug mode is enabled
  const isDebugMode = rootStore.environment.config.DEBUG

  // Check if we're currently on the debug drawer test route
  const isDrawerTestRoute = lastMatch.pathname === ROUTES.DASHBOARD_DRAWER_TEST

  return (
    <Page
      breadcrumb={{
        label: t('routes.dashboard.breadcrumb'),
        navigation: '/'
      }}
    >
      <DashboardRouteRenderer route={route} />
      {isDebugMode && <DebugPanel />}
      {/* Only render outlet outside drawer when NOT on drawer test route */}
      {!isDrawerTestRoute && <Outlet />}
    </Page>
  )
})
